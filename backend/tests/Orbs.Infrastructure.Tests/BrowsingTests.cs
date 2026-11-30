using System.Net;
using System.Net.Sockets;
using System.Text;
using Microsoft.Extensions.Configuration;
using Orbs.Application.Tools;
using Orbs.Infrastructure.Browser;
using Orbs.Infrastructure.Security;
using Orbs.Infrastructure.Tools;

namespace Orbs.Infrastructure.Tests;

public class BrowsingTests
{
    [Fact]
    public void A_page_is_read_as_title_text_and_links()
    {
        const string html = """
            <html><head><title>Orbs &amp; friends</title><script>var x = 1;</script></head>
            <body><h1>Hello</h1><p>Small assistants.</p><a href="/docs">Read the docs</a><a href="#top">Top</a>
            <a href="javascript:alert(1)">Bad</a></body></html>
            """;

        var text = FetchPageTool.Describe(new Uri("https://orbs.example/start"), html);

        text.ShouldStartWith("Title: Orbs & friends");
        text.ShouldContain("Small assistants.");
        text.ShouldContain("- Read the docs: https://orbs.example/docs");
        text.ShouldNotContain("var x");
        text.ShouldNotContain("javascript:");
    }

    [Theory]
    [InlineData("example.com", "https://example.com/")]
    [InlineData("http://example.com/a?b=1", "http://example.com/a?b=1")]
    public void Addresses_without_a_scheme_get_https(string given, string expected) =>
        WebAddress.Parse(given).ToString().ShouldBe(expected);

    [Theory]
    [InlineData("file:///etc/passwd")]
    [InlineData("")]
    public void Only_web_addresses_are_accepted(string given) =>
        Should.Throw<ArgumentException>(() => WebAddress.Parse(given));

    [Theory]
    [InlineData("CONNECT 127.0.0.1:80 HTTP/1.1\r\nHost: 127.0.0.1:80\r\n\r\n")]
    [InlineData("CONNECT 169.254.169.254:443 HTTP/1.1\r\n\r\n")]
    [InlineData("GET http://127.0.0.1:9/secret HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n")]
    public async Task The_browser_proxy_refuses_private_addresses(string request)
    {
        await using var proxy = new SafeProxy(NetworkPolicy.Default);
        using var client = new TcpClient();
        await client.ConnectAsync(IPAddress.Loopback, proxy.Port);
        var stream = client.GetStream();
        await stream.WriteAsync(Encoding.ASCII.GetBytes(request));

        var buffer = new byte[256];
        var read = await stream.ReadAsync(buffer);

        Encoding.ASCII.GetString(buffer, 0, read).ShouldStartWith("HTTP/1.1 403");
    }

    [Theory]
    [InlineData("example.com:8443", "example.com", 8443)]
    [InlineData("example.com", "example.com", 443)]
    [InlineData("[::1]:443", "::1", 443)]
    public void Proxy_targets_are_split_into_host_and_port(string target, string host, int port)
    {
        SafeProxy.TrySplitHostPort(target, 443, out var h, out var p).ShouldBeTrue();
        (h, p).ShouldBe((host, port));
    }

    [Fact]
    public void A_failed_browser_is_explained_by_its_error_lines_not_its_noise()
    {
        const string output = "DevTools listening on ws://x\n[123:FATAL:zygote_host_impl_linux.cc] No usable sandbox!\nsome other line\n";

        ChromePageCapture.Explain(output).ShouldBe("[123:FATAL:zygote_host_impl_linux.cc] No usable sandbox!");
        ChromePageCapture.Explain("just one line").ShouldBe("just one line");
    }

    [Fact]
    public void A_wrapper_script_that_starts_a_snap_is_skipped()
    {
        var folder = Directory.CreateTempSubdirectory("orbs-snap-");
        try
        {
            var wrapper = Path.Combine(folder.FullName, "chromium-browser");
            File.WriteAllText(wrapper, "#!/bin/sh\nexec /snap/bin/chromium \"$@\"\n");
            var binary = Path.Combine(folder.FullName, "chrome");
            File.WriteAllBytes(binary, [0x7F, 0x45, 0x4C, 0x46, 0, 0, 0]);

            BrowserOptions.IsSnap(wrapper).ShouldBeTrue();
            BrowserOptions.IsSnap(binary).ShouldBeFalse();
        }
        finally
        {
            folder.Delete(recursive: true);
        }
    }

    /// <summary>Takes a real screenshot of a page served here, when this machine has Chrome, Edge or Chromium.</summary>
    [Fact]
    public async Task A_browser_on_this_machine_takes_a_screenshot()
    {
        var options = BrowserOptions.From(new ConfigurationBuilder().Build());
        if (options.Executable is null)
        {
            return; // No browser here (as on most build servers).
        }

        using var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        var port = ((IPEndPoint)listener.LocalEndpoint).Port;
        using var serving = new CancellationTokenSource();
        var server = ServeAsync(listener, "<html><body style='background:#7c5cff'><h1>Hello from Orbs</h1></body></html>", serving.Token);

        // The test page is on this machine, so this policy allows private addresses.
        var capture = new ChromePageCapture(options, new NetworkPolicy(true, [], []));
        var shot = await capture.CaptureAsync(new Uri($"http://127.0.0.1:{port}/"), CaptureViewport.Desktop);
        await serving.CancelAsync();
        await server;

        shot.Png.Length.ShouldBeGreaterThan(1000);
        shot.Png[..4].ShouldBe(new byte[] { 0x89, 0x50, 0x4E, 0x47 });
    }

    private static async Task ServeAsync(TcpListener listener, string html, CancellationToken token)
    {
        var body = Encoding.UTF8.GetBytes(html);
        try
        {
            while (!token.IsCancellationRequested)
            {
                using var client = await listener.AcceptTcpClientAsync(token);
                var stream = client.GetStream();
                var buffer = new byte[4096];
                _ = await stream.ReadAsync(buffer, token);
                var head = $"HTTP/1.1 200 OK\r\nContent-Type: text/html\r\nContent-Length: {body.Length}\r\nConnection: close\r\n\r\n";
                await stream.WriteAsync(Encoding.ASCII.GetBytes(head), token);
                await stream.WriteAsync(body, token);
            }
        }
        catch (OperationCanceledException)
        {
            // Done serving.
        }
    }
}
