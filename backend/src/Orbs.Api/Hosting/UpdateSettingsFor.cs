using System.Runtime.InteropServices;
using Orbs.Application.Updates;
using Orbs.Infrastructure;

namespace Orbs.Api.Hosting;

/// <summary>
/// Works out how this copy of Orbs runs, for the update check: the desktop app, the container image or anything else.
/// <c>Orbs:Updates:Check</c> (default <c>true</c>) turns the check off, so the server never contacts GitHub.
/// </summary>
internal static class UpdateSettingsFor
{
    public static UpdateSettings This(IConfiguration configuration, DesktopOptions desktop)
    {
        var install = desktop.Enabled
            ? InstallKind.Desktop
            : string.Equals(Environment.GetEnvironmentVariable("DOTNET_RUNNING_IN_CONTAINER"), "true", StringComparison.OrdinalIgnoreCase)
                ? InstallKind.Container
                : InstallKind.Server;
        return new UpdateSettings(
            DependencyInjection.OrbsVersion,
            configuration.GetValue("Orbs:Updates:Check", defaultValue: true),
            install,
            install == InstallKind.Desktop ? DesktopDownload(RuntimeInformation.OSArchitecture) : null);
    }

    /// <summary>The release file for this computer, as <c>.github/workflows/desktop.yml</c> names them.</summary>
    internal static string? DesktopDownload(Architecture architecture) =>
        OperatingSystem.IsWindows() ? "Orbs-Windows-x64-setup.exe"
        : OperatingSystem.IsMacOS() ? (architecture == Architecture.Arm64 ? "Orbs-macOS-AppleSilicon.dmg" : "Orbs-macOS-Intel.dmg")
        : null;
}
