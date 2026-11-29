using Orbs.Application.Schedules;

namespace Orbs.Testing;

/// <summary>Real time, plus however far a test moved it forward. Keeps ordering natural while letting schedules fall due.</summary>
public sealed class TestClock : TimeProvider
{
    private TimeSpan _offset;

    public override DateTimeOffset GetUtcNow() => base.GetUtcNow() + _offset;

    public void Advance(TimeSpan by) => _offset += by;
}

/// <summary>A feed whose items a test sets. Newest first, like real feeds.</summary>
public sealed class FakeFeedReader : IFeedReader
{
    public List<FeedItem> Items { get; } = [];

    public Task<IReadOnlyList<FeedItem>> ReadAsync(string url, bool restrictNetwork, CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<FeedItem>>([.. Items]);
}

/// <summary>The newest release a test pretends GitHub has published, and how often it was asked.</summary>
public sealed class FakeReleaseFeed : Orbs.Application.Updates.IReleaseFeed
{
    public Orbs.Application.Updates.ReleaseInfo? Latest { get; set; }

    public int Calls { get; private set; }

    public void Publish(string version, params string[] files) =>
        Latest = new(version, new Uri($"https://github.com/stijntersteege/orbs/releases/tag/{version}"), DateTimeOffset.UtcNow,
            [.. files.Select(f => new Orbs.Application.Updates.ReleaseAsset(f, new Uri($"https://github.com/stijntersteege/orbs/releases/download/{version}/{f}")))]);

    public Task<Orbs.Application.Updates.ReleaseInfo?> LatestAsync(CancellationToken cancellationToken = default)
    {
        Calls++;
        return Task.FromResult(Latest);
    }
}
