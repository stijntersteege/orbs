using System.Diagnostics;
using System.Security.Cryptography;
using System.Text;

namespace Orbs.Api.Hosting;

/// <summary>
/// Settings for running inside the desktop app (<c>desktop/</c>), which starts this server on 127.0.0.1 for one person.
/// <c>Orbs:Desktop:LaunchToken</c>: a random secret the app passes in and then uses once to sign its window in.
/// <c>Orbs:Desktop:ParentProcessId</c>: the app's process; the server stops when it is gone, so it never outlives the app.
/// </summary>
internal sealed class DesktopOptions(IConfiguration configuration)
{
    private readonly byte[]? _launchToken = string.IsNullOrWhiteSpace(configuration["Orbs:Desktop:LaunchToken"])
        ? null
        : Encoding.UTF8.GetBytes(configuration["Orbs:Desktop:LaunchToken"]!);

    public bool Enabled => _launchToken is not null;

    public int? ParentProcessId => configuration.GetValue<int?>("Orbs:Desktop:ParentProcessId");

    public bool IsLaunchToken(string? token) =>
        _launchToken is not null && token is { Length: > 0 } && CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(token), _launchToken);
}

/// <summary>Stops the server when the desktop app that started it exits, also when the app crashed.</summary>
internal sealed partial class DesktopParentWatcher(DesktopOptions options, IHostApplicationLifetime lifetime, ILogger<DesktopParentWatcher> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (options.ParentProcessId is not { } id)
        {
            return;
        }

        try
        {
            using var parent = Process.GetProcessById(id);
            await parent.WaitForExitAsync(stoppingToken);
        }
        catch (ArgumentException)
        {
            // Already gone.
        }
        catch (OperationCanceledException)
        {
            return;
        }

        LogParentExited(logger, id);
        lifetime.StopApplication();
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "The desktop app (process {ProcessId}) has exited; stopping")]
    private static partial void LogParentExited(ILogger logger, int processId);
}
