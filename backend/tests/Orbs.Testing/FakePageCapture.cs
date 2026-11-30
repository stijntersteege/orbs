using Orbs.Application.Tools;

namespace Orbs.Testing;

/// <summary>Takes "screenshots" without a browser: a tiny PNG for every page.</summary>
public sealed class FakePageCapture : IPageCapture
{
    /// <summary>A 1×1 PNG.</summary>
    public static readonly byte[] Png = Convert.FromBase64String(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==");

    public bool IsAvailable { get; set; } = true;

    public List<Uri> Captured { get; } = [];

    public Task<PageCapture> CaptureAsync(Uri address, CaptureViewport viewport, CancellationToken cancellationToken = default)
    {
        Captured.Add(address);
        return Task.FromResult(new PageCapture(Png, 1280, 800, address));
    }
}
