using Orbs.Application.Tests.Fakes;
using Orbs.Application.Updates;

namespace Orbs.Application.Tests;

public class UpdateTests
{
    private sealed class CountingFeed(Func<ReleaseInfo?> next) : IReleaseFeed
    {
        public int Calls { get; private set; }

        public Task<ReleaseInfo?> LatestAsync(CancellationToken cancellationToken = default)
        {
            Calls++;
            return Task.FromResult(next());
        }
    }

    private static ReleaseInfo Release(string version, params string[] assets) =>
        new(version, new Uri($"https://github.com/stijntersteege/orbs/releases/tag/{version}"), DateTimeOffset.UnixEpoch,
            [.. assets.Select(a => new ReleaseAsset(a, new Uri($"https://github.com/download/{a}")))]);

    private static UpdateSettings Settings(bool enabled = true, string? asset = null) =>
        new("1.2.0", enabled, InstallKind.Desktop, asset);

    [Theory]
    [InlineData("v1.3.0", "1.2.0", true)]
    [InlineData("1.2.1", "1.2.0", true)]
    [InlineData("1.10.0", "1.9.0", true)]
    [InlineData("v1.2.0", "1.2.0", false)]
    [InlineData("1.2", "1.2.0", false)]
    [InlineData("1.1.9", "1.2.0", false)]
    [InlineData("v2.0.0-beta.1", "1.2.0", true)]
    [InlineData("nightly", "1.2.0", false)]
    [InlineData("1.3.0", "dev", false)]
    public void Compares_release_versions(string latest, string current, bool newer) =>
        ReleaseVersion.IsNewer(latest, current).ShouldBe(newer);

    [Fact]
    public async Task Finds_a_newer_release_and_the_download_for_this_computer()
    {
        var feed = new CountingFeed(() => Release("v1.3.0", "Orbs-Windows-x64-setup.exe", "Orbs-macOS-Intel.dmg"));
        using var checker = new UpdateChecker(feed, Settings(asset: "Orbs-macOS-Intel.dmg"), FakeClock.Default);

        var status = await checker.StatusAsync();

        status.UpdateAvailable.ShouldBeTrue();
        status.LatestVersion.ShouldBe("1.3.0");
        status.CurrentVersion.ShouldBe("1.2.0");
        status.DownloadUrl.ShouldBe("https://github.com/download/Orbs-macOS-Intel.dmg");
        status.ReleaseUrl.ShouldNotBeNull();
    }

    [Fact]
    public async Task Asks_at_most_twice_a_day()
    {
        var clock = FakeClock.Default;
        var feed = new CountingFeed(() => Release("v1.2.0"));
        using var checker = new UpdateChecker(feed, Settings(), clock);

        await checker.StatusAsync();
        clock.Now += TimeSpan.FromHours(6);
        var status = await checker.StatusAsync();

        feed.Calls.ShouldBe(1);
        status.UpdateAvailable.ShouldBeFalse();
        clock.Now += TimeSpan.FromHours(7);
        await checker.StatusAsync();
        feed.Calls.ShouldBe(2);
    }

    [Fact]
    public async Task Checking_by_hand_works_once_a_minute()
    {
        var clock = FakeClock.Default;
        var feed = new CountingFeed(() => Release("v1.2.0"));
        using var checker = new UpdateChecker(feed, Settings(), clock);

        await checker.StatusAsync();
        await checker.StatusAsync(refresh: true);
        feed.Calls.ShouldBe(1);

        clock.Now += TimeSpan.FromMinutes(2);
        await checker.StatusAsync(refresh: true);
        feed.Calls.ShouldBe(2);
    }

    [Fact]
    public async Task A_failed_check_keeps_the_last_answer_and_retries_sooner()
    {
        var clock = FakeClock.Default;
        var fail = false;
        var feed = new CountingFeed(() => fail ? throw new HttpRequestException("offline") : Release("v1.3.0"));
        using var checker = new UpdateChecker(feed, Settings(), clock);
        await checker.StatusAsync();

        fail = true;
        clock.Now += UpdateChecker.CheckEvery;
        var status = await checker.StatusAsync();

        status.CheckFailed.ShouldBeTrue();
        status.LatestVersion.ShouldBe("1.3.0");
        fail = false;
        clock.Now += UpdateChecker.RetryAfter;
        (await checker.StatusAsync()).CheckFailed.ShouldBeFalse();
        feed.Calls.ShouldBe(3);
    }

    [Fact]
    public async Task Never_asks_when_update_checks_are_off()
    {
        var feed = new CountingFeed(() => Release("v9.0.0"));
        using var checker = new UpdateChecker(feed, Settings(enabled: false), FakeClock.Default);

        var status = await checker.StatusAsync(refresh: true);

        feed.Calls.ShouldBe(0);
        status.Enabled.ShouldBeFalse();
        status.UpdateAvailable.ShouldBeFalse();
        status.CheckedAt.ShouldBeNull();
    }
}
