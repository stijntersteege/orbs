using System.Diagnostics;
using Microsoft.Extensions.Configuration;
using Orbs.Application.Tools;
using Orbs.Infrastructure.Security;

namespace Orbs.Infrastructure.Browser;

/// <summary>
/// Takes screenshots with a Chromium browser on this machine (Chrome, Edge or Chromium) in headless mode.
/// Set <c>Orbs:Browser:Path</c> to pick one, or <c>Orbs:Browser:Enabled</c> to false to turn screenshots off.
/// All traffic goes through a <see cref="SafeProxy"/>, so pages cannot reach private networks.
/// </summary>
internal sealed class ChromePageCapture(BrowserOptions options, NetworkPolicy policy) : IPageCapture
{
    private static readonly SemaphoreSlim Slots = new(2);

    public bool IsAvailable => options.Executable is not null;

    public async Task<PageCapture> CaptureAsync(Uri address, CaptureViewport viewport, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(address);
        var executable = options.Executable ?? throw new InvalidOperationException(
            "This server has no browser for screenshots. Install Chrome, Edge or Chromium, or set Orbs:Browser:Path.");
        var (width, height) = viewport == CaptureViewport.Mobile ? (390, 844) : (1280, 800);

        await Slots.WaitAsync(cancellationToken);
        var folder = Directory.CreateTempSubdirectory("orbs-shot-");
        try
        {
            await using var proxy = new SafeProxy(policy);
            var file = Path.Combine(folder.FullName, "page.png");
            var start = new ProcessStartInfo(executable)
            {
                UseShellExecute = false,
                CreateNoWindow = true,
                RedirectStandardError = true,
                RedirectStandardOutput = true,
            };
            foreach (var argument in Arguments(proxy.Port, Path.Combine(folder.FullName, "profile"), file, width, height, address))
            {
                start.ArgumentList.Add(argument);
            }

            using var process = Process.Start(start) ?? throw new InvalidOperationException("The browser did not start.");
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            timeout.CancelAfter(options.Timeout);
            var output = process.StandardOutput.ReadToEndAsync(CancellationToken.None);
            var errors = process.StandardError.ReadToEndAsync(CancellationToken.None);
            try
            {
                await process.WaitForExitAsync(timeout.Token);
            }
            catch (OperationCanceledException)
            {
                process.Kill(entireProcessTree: true);
                cancellationToken.ThrowIfCancellationRequested();
                throw new TimeoutException($"{address} took longer than {options.Timeout.TotalSeconds:0} seconds to load.");
            }

            await output;
            if (!File.Exists(file))
            {
                var detail = (await errors).Trim();
                throw new InvalidOperationException($"The browser could not take a screenshot of {address}." +
                                                    (detail.Length > 0 ? $" {detail.Split('\n')[^1].Trim()}" : string.Empty));
            }

            return new PageCapture(await File.ReadAllBytesAsync(file, cancellationToken), width, height, address);
        }
        finally
        {
            Slots.Release();
            TryDelete(folder);
        }
    }

    private IEnumerable<string> Arguments(int proxyPort, string profile, string file, int width, int height, Uri address)
    {
        yield return "--headless=new";
        yield return "--disable-gpu";
        yield return "--no-first-run";
        yield return "--no-default-browser-check";
        yield return "--disable-extensions";
        yield return "--disable-sync";
        yield return "--disable-background-networking";
        yield return "--disable-component-update";
        yield return "--disable-default-apps";
        yield return "--mute-audio";
        yield return "--hide-scrollbars";
        yield return "--disable-quic";
        yield return "--force-webrtc-ip-handling-policy=disable_non_proxied_udp";
        yield return $"--proxy-server=http://127.0.0.1:{proxyPort}";
        // Without this, Chromium talks to localhost directly, around the proxy.
        yield return "--proxy-bypass-list=<-loopback>";
        yield return $"--user-data-dir={profile}";
        yield return $"--window-size={width},{height}";
        yield return "--virtual-time-budget=8000";
        yield return $"--screenshot={file}";
        if (options.NoSandbox)
        {
            yield return "--no-sandbox";
        }

        yield return address.AbsoluteUri;
    }

    private static void TryDelete(DirectoryInfo folder)
    {
        try
        {
            folder.Delete(recursive: true);
        }
        catch (IOException)
        {
            // The browser may hold a file a moment longer; the system cleans its temp folder eventually.
        }
        catch (UnauthorizedAccessException)
        {
            // Same.
        }
    }
}

/// <summary>Which browser takes screenshots, from configuration or found on this machine.</summary>
internal sealed record BrowserOptions(string? Executable, TimeSpan Timeout, bool NoSandbox)
{
    private static readonly string[] LinuxNames = ["chromium", "chromium-browser", "google-chrome", "google-chrome-stable", "microsoft-edge"];

    public static BrowserOptions From(IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(configuration);
        var section = configuration.GetSection("Orbs:Browser");
        var timeout = TimeSpan.FromSeconds(Math.Clamp(section.GetValue("TimeoutSeconds", 30), 5, 120));
        // Chromium refuses to run as root (as in most containers) unless its sandbox is off.
        var noSandbox = section.GetValue("NoSandbox", OperatingSystem.IsLinux() && Environment.UserName == "root");
        if (!section.GetValue("Enabled", true))
        {
            return new(null, timeout, noSandbox);
        }

        var configured = section["Path"];
        var executable = string.IsNullOrWhiteSpace(configured) ? Find() : (File.Exists(configured) ? configured : null);
        return new(executable, timeout, noSandbox);
    }

    /// <summary>The first Chromium browser in the usual places.</summary>
    private static string? Find()
    {
        IEnumerable<string> candidates;
        if (OperatingSystem.IsWindows())
        {
            var roots = new[]
            {
                Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),
                Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            }.Where(r => r.Length > 0);
            candidates = roots.SelectMany(r => new[]
            {
                Path.Combine(r, "Google", "Chrome", "Application", "chrome.exe"),
                Path.Combine(r, "Microsoft", "Edge", "Application", "msedge.exe"),
                Path.Combine(r, "Chromium", "Application", "chrome.exe"),
            });
        }
        else if (OperatingSystem.IsMacOS())
        {
            candidates =
            [
                "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
                "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
                "/Applications/Chromium.app/Contents/MacOS/Chromium",
            ];
        }
        else
        {
            var path = (Environment.GetEnvironmentVariable("PATH") ?? string.Empty).Split(Path.PathSeparator, StringSplitOptions.RemoveEmptyEntries);
            candidates = LinuxNames.SelectMany(name => path.Select(dir => Path.Combine(dir, name)));
        }

        return candidates.FirstOrDefault(File.Exists);
    }
}
