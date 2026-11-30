using System.Net;
using System.Net.Sockets;
using System.Text;
using Orbs.Infrastructure.Security;

namespace Orbs.Infrastructure.Browser;

/// <summary>
/// A tiny HTTP proxy on the loopback address that dials every connection through <see cref="SafeHttp.ConnectAsync"/>.
/// The headless browser sends all its traffic here, so a page (and its redirects, images and scripts) can only
/// reach what the network policy allows. Lives for one screenshot.
/// </summary>
internal sealed class SafeProxy : IAsyncDisposable
{
    private const int MaxHeadBytes = 32 * 1024;

    private readonly NetworkPolicy _policy;
    private readonly TcpListener _listener = new(IPAddress.Loopback, 0);
    private readonly CancellationTokenSource _stop = new();
    private readonly Task _accepting;

    public SafeProxy(NetworkPolicy policy)
    {
        _policy = policy;
        _listener.Start();
        _accepting = AcceptAsync();
    }

    public int Port => ((IPEndPoint)_listener.LocalEndpoint).Port;

    private async Task AcceptAsync()
    {
        while (!_stop.IsCancellationRequested)
        {
            TcpClient client;
            try
            {
                client = await _listener.AcceptTcpClientAsync(_stop.Token);
            }
            catch (Exception ex) when (ex is OperationCanceledException or ObjectDisposedException or SocketException)
            {
                return;
            }

            _ = Task.Run(() => HandleAsync(client), CancellationToken.None);
        }
    }

    private async Task HandleAsync(TcpClient client)
    {
        using var _ = client;
        var token = _stop.Token;
        try
        {
            var browser = client.GetStream();
            var (head, extra) = await ReadHeadAsync(browser, token);
            if (head is null)
            {
                return;
            }

            var lines = head.Split("\r\n");
            var parts = lines[0].Split(' ');
            if (parts.Length != 3)
            {
                await ReplyAsync(browser, "400 Bad Request", token);
                return;
            }

            var (method, target) = (parts[0], parts[1]);
            if (method.Equals("CONNECT", StringComparison.OrdinalIgnoreCase))
            {
                // HTTPS: open a tunnel; the browser does TLS end to end.
                if (!TrySplitHostPort(target, 443, out var host, out var port))
                {
                    await ReplyAsync(browser, "400 Bad Request", token);
                    return;
                }

                var tunnel = await DialAsync(browser, host, port, token);
                if (tunnel is null)
                {
                    return;
                }

                await using (tunnel)
                {
                    await WriteAsync(browser, "HTTP/1.1 200 Connection Established\r\n\r\n", token);
                    await PipeAsync(browser, tunnel, extra, token);
                }

                return;
            }

            // Plain HTTP: the request line holds the full address; pass the request on in origin form.
            if (!Uri.TryCreate(target, UriKind.Absolute, out var uri) || uri.Scheme != Uri.UriSchemeHttp)
            {
                await ReplyAsync(browser, "400 Bad Request", token);
                return;
            }

            var server = await DialAsync(browser, uri.IdnHost, uri.Port, token);
            if (server is null)
            {
                return;
            }

            await using (server)
            {
                var request = new StringBuilder().Append(method).Append(' ').Append(uri.PathAndQuery).Append(' ').Append(parts[2]).Append("\r\n");
                foreach (var line in lines.Skip(1))
                {
                    if (!line.StartsWith("Proxy-", StringComparison.OrdinalIgnoreCase))
                    {
                        request.Append(line).Append("\r\n");
                    }
                }

                request.Append("\r\n");
                await WriteAsync(server, request.ToString(), token);
                await PipeAsync(browser, server, extra, token);
            }
        }
        catch (Exception ex) when (ex is IOException or SocketException or OperationCanceledException or ObjectDisposedException)
        {
            // The browser or the site hung up.
        }
    }

    /// <summary>Connects through the network policy, or tells the browser why not.</summary>
    private async Task<Stream?> DialAsync(Stream browser, string host, int port, CancellationToken token)
    {
        try
        {
            return await SafeHttp.ConnectAsync(_policy, new DnsEndPoint(host, port), token);
        }
        catch (BlockedAddressException)
        {
            await ReplyAsync(browser, "403 Forbidden", token);
        }
        catch (SocketException)
        {
            await ReplyAsync(browser, "502 Bad Gateway", token);
        }

        return null;
    }

    private static async Task<(string? Head, byte[] Extra)> ReadHeadAsync(Stream stream, CancellationToken token)
    {
        var buffer = new byte[MaxHeadBytes];
        var length = 0;
        while (length < buffer.Length)
        {
            var read = await stream.ReadAsync(buffer.AsMemory(length), token);
            if (read == 0)
            {
                return (null, []);
            }

            length += read;
            var end = buffer.AsSpan(0, length).IndexOf("\r\n\r\n"u8);
            if (end >= 0)
            {
                return (Encoding.Latin1.GetString(buffer, 0, end), buffer[(end + 4)..length]);
            }
        }

        return (null, []);
    }

    internal static bool TrySplitHostPort(string target, int defaultPort, out string host, out int port)
    {
        port = defaultPort;
        var colon = target.LastIndexOf(':');
        var hasPort = colon > 0 && !target.EndsWith(']');
        host = hasPort ? target[..colon] : target;
        if (hasPort && !int.TryParse(target.AsSpan(colon + 1), out port))
        {
            return false;
        }

        host = host.Trim('[', ']');
        return host.Length > 0 && port is > 0 and < 65536;
    }

    private static async Task PipeAsync(Stream browser, Stream upstream, byte[] extra, CancellationToken token)
    {
        if (extra.Length > 0)
        {
            await upstream.WriteAsync(extra, token);
        }

        using var done = CancellationTokenSource.CreateLinkedTokenSource(token);
        var up = CopyAsync(browser, upstream, done.Token);
        var down = CopyAsync(upstream, browser, done.Token);
        await Task.WhenAny(up, down);
        await done.CancelAsync();
    }

    private static async Task CopyAsync(Stream from, Stream to, CancellationToken token)
    {
        try
        {
            await from.CopyToAsync(to, token);
        }
        catch (Exception ex) when (ex is IOException or SocketException or OperationCanceledException or ObjectDisposedException)
        {
            // One side closed.
        }
    }

    private static Task ReplyAsync(Stream stream, string status, CancellationToken token) =>
        WriteAsync(stream, $"HTTP/1.1 {status}\r\nContent-Length: 0\r\nConnection: close\r\n\r\n", token);

    private static async Task WriteAsync(Stream stream, string text, CancellationToken token) =>
        await stream.WriteAsync(Encoding.Latin1.GetBytes(text), token);

    public async ValueTask DisposeAsync()
    {
        await _stop.CancelAsync();
        _listener.Stop();
        try
        {
            await _accepting;
        }
        catch (OperationCanceledException)
        {
            // Stopping.
        }

        _listener.Dispose();
        _stop.Dispose();
    }
}
