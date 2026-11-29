using Orbs.Application.Accounts;
using Orbs.Application.Common;

namespace Orbs.Application.Updates;

/// <summary>A published release of Orbs: its version, its page and its downloads.</summary>
public sealed record ReleaseInfo(string Version, Uri Page, DateTimeOffset? PublishedAt, IReadOnlyList<ReleaseAsset> Assets);

/// <summary>One downloadable file of a release, such as the Windows installer.</summary>
public sealed record ReleaseAsset(string Name, Uri Download);

/// <summary>Where Orbs learns about new releases (the project's GitHub releases).</summary>
public interface IReleaseFeed
{
    /// <summary>The newest published release, or null when there is none.</summary>
    Task<ReleaseInfo?> LatestAsync(CancellationToken cancellationToken = default);
}

/// <summary>How this copy of Orbs was installed, which decides how it is updated.</summary>
public enum InstallKind
{
    /// <summary>The desktop app: download the new installer and run it.</summary>
    Desktop,

    /// <summary>The container image: pull the new image and restart.</summary>
    Container,

    /// <summary>Anything else, such as running from source.</summary>
    Server,
}

/// <summary>
/// The running version, whether this server may look for updates (<c>Orbs:Updates:Check</c>), how it was installed,
/// and for the desktop app the name of the release file for this computer.
/// </summary>
public sealed record UpdateSettings(string CurrentVersion, bool Enabled, InstallKind Install, string? PreferredAsset = null);

/// <summary>What the app shows about updates.</summary>
public sealed record UpdateStatusDto(
    bool Enabled,
    string CurrentVersion,
    InstallKind Install,
    string? LatestVersion,
    bool UpdateAvailable,
    string? ReleaseUrl,
    string? DownloadUrl,
    DateTimeOffset? PublishedAt,
    DateTimeOffset? CheckedAt,
    bool CheckFailed);

/// <summary>Version numbers as releases use them: "v1.2.0", "1.2.0", "1.2.0-beta.1+abc" (the suffix is ignored).</summary>
public static class ReleaseVersion
{
    public static Version? Parse(string? text)
    {
        if (string.IsNullOrWhiteSpace(text))
        {
            return null;
        }

        var core = text.Trim().TrimStart('v', 'V').Split('-', '+')[0];
        if (!core.Contains('.', StringComparison.Ordinal))
        {
            core += ".0";
        }

        return Version.TryParse(core, out var version) ? version : null;
    }

    /// <summary>Whether <paramref name="latest"/> is newer than <paramref name="current"/>. Unreadable versions never count as newer.</summary>
    public static bool IsNewer(string? latest, string? current) =>
        Parse(latest) is { } l && Parse(current) is { } c && Normalize(l) > Normalize(c);

    private static Version Normalize(Version v) => new(v.Major, v.Minor, Math.Max(v.Build, 0), Math.Max(v.Revision, 0));
}

/// <summary>
/// Asks the release feed for the newest version at most every <see cref="CheckEvery"/>, and remembers the answer for
/// everyone on this server. A failed check is retried after <see cref="RetryAfter"/>; asking again by hand works once a minute.
/// Nothing about the people using Orbs is sent: only a request for the latest release.
/// </summary>
public sealed class UpdateChecker(IReleaseFeed feed, UpdateSettings settings, TimeProvider clock) : IDisposable
{
    public static readonly TimeSpan CheckEvery = TimeSpan.FromHours(12);
    public static readonly TimeSpan RetryAfter = TimeSpan.FromMinutes(30);
    public static readonly TimeSpan ManualCheckEvery = TimeSpan.FromMinutes(1);

    private readonly SemaphoreSlim _gate = new(1, 1);
    private ReleaseInfo? _latest;
    private DateTimeOffset? _checkedAt;
    private bool _failed;

    public async Task<UpdateStatusDto> StatusAsync(bool refresh = false, CancellationToken cancellationToken = default)
    {
        if (!settings.Enabled)
        {
            return Status(null);
        }

        await _gate.WaitAsync(cancellationToken);
        try
        {
            var now = clock.GetUtcNow();
            var age = _checkedAt is { } at ? now - at : TimeSpan.MaxValue;
            var due = age >= (_failed ? RetryAfter : CheckEvery) || (refresh && age >= ManualCheckEvery);
            if (due)
            {
                try
                {
                    _latest = await feed.LatestAsync(cancellationToken);
                    _failed = false;
                }
                catch (Exception e) when (e is HttpRequestException or TaskCanceledException or ExternalServiceException or System.Text.Json.JsonException)
                {
                    // Offline or GitHub unreachable: keep what we knew and try again later.
                    _failed = true;
                }

                _checkedAt = now;
            }

            return Status(_latest);
        }
        finally
        {
            _gate.Release();
        }
    }

    public void Dispose() => _gate.Dispose();

    private UpdateStatusDto Status(ReleaseInfo? latest)
    {
        var available = latest is not null && ReleaseVersion.IsNewer(latest.Version, settings.CurrentVersion);
        var download = latest?.Assets.FirstOrDefault(a => string.Equals(a.Name, settings.PreferredAsset, StringComparison.OrdinalIgnoreCase))?.Download;
        return new UpdateStatusDto(
            settings.Enabled,
            settings.CurrentVersion,
            settings.Install,
            latest?.Version.TrimStart('v', 'V'),
            available,
            latest?.Page.ToString(),
            download?.ToString(),
            latest?.PublishedAt,
            settings.Enabled ? _checkedAt : null,
            settings.Enabled && _failed);
    }
}

/// <summary>Updates are for whoever can install them: admins (the desktop app's account is one).</summary>
public sealed class UpdateService(CurrentUser currentUser, UpdateChecker checker)
{
    public Task<UpdateStatusDto> StatusAsync(bool refresh, CancellationToken cancellationToken = default)
    {
        currentUser.RequireAdmin();
        return checker.StatusAsync(refresh, cancellationToken);
    }
}
