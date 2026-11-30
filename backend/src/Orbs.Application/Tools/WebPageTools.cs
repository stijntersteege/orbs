using Orbs.Application.Abstractions;
using Orbs.Application.Common;
using Orbs.Application.Memories;
using Orbs.Domain.Tools;

namespace Orbs.Application.Tools;

public interface IToolMediaRepository : IRepository<ToolMedia>;

/// <summary>A picture of a web page as a browser showed it.</summary>
public sealed record PageCapture(byte[] Png, int Width, int Height, Uri Address);

/// <summary>How big the browser window is when it takes a picture.</summary>
public enum CaptureViewport { Desktop, Mobile }

/// <summary>
/// Takes pictures of web pages with a headless browser. <see cref="IsAvailable"/> is false when this server has no
/// browser to use; the screenshot tool is then not offered.
/// </summary>
public interface IPageCapture
{
    bool IsAvailable { get; }

    /// <summary>Opens the page, waits for it to settle and returns a picture of what is on screen.</summary>
    Task<PageCapture> CaptureAsync(Uri address, CaptureViewport viewport, CancellationToken cancellationToken = default);
}

/// <summary>Pictures that tools made, such as screenshots, for the chat to show.</summary>
public sealed class ToolMediaService(IToolMediaRepository media, IUnitOfWork unitOfWork, TimeProvider clock)
{
    public async Task<ToolMedia> SaveAsync(string contentType, byte[] data, string caption, CancellationToken cancellationToken = default)
    {
        var item = ToolMedia.Create(contentType, data, caption, clock.GetUtcNow());
        media.Add(item);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return item;
    }

    /// <summary>One of the current user's pictures.</summary>
    public async Task<ToolMedia> GetAsync(Guid id, CancellationToken cancellationToken = default) =>
        await media.FindAsync(id, cancellationToken) ?? throw new NotFoundException("Picture", id);
}

/// <summary>Lets an orb look at a web page: it takes a screenshot, which the person sees in the chat.</summary>
public sealed class ScreenshotPageTool(IPageCapture capture, ToolMediaService media) : ITool
{
    public string Kind => "screenshot_page";

    public string DisplayName => "Screenshot a web page";

    public string Description =>
        "Take a screenshot of a public web page. The person sees the picture in the chat; you only get a short note. " +
        "Use it when the person wants to see what a page looks like. To read what a page says, use fetch_page.";

    public string ParametersSchema => """
        {"type":"object","properties":{"url":{"type":"string","description":"The full http(s) address of the page."},"viewport":{"type":"string","enum":["desktop","mobile"],"description":"Screen size. Default desktop."}},"required":["url"]}
        """;

    public string Summary => "Opens a public web page in a browser on the server and shows you a screenshot in the chat.";

    public ToolRisk Risk => ToolRisk.Read;

    public async Task<string> InvokeAsync(ToolInvocation invocation, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(invocation);
        var address = WebAddress.Parse(ToolJson.String(invocation.Arguments, "url"));
        var viewport = ToolJson.String(invocation.Arguments, "viewport") == "mobile" ? CaptureViewport.Mobile : CaptureViewport.Desktop;
        var shot = await capture.CaptureAsync(address, viewport, cancellationToken);
        var saved = await media.SaveAsync("image/png", shot.Png, $"Screenshot of {shot.Address}", cancellationToken);
        return $"Took a screenshot of {shot.Address} ({shot.Width}×{shot.Height}). The person already sees it in the chat.\n\n{saved.Link}";
    }
}

/// <summary>Offers the screenshot tool when this server has a browser to take screenshots with.</summary>
public sealed class BrowserToolSource(IPageCapture capture, ScreenshotPageTool screenshot) : IToolSource
{
    public Task<IReadOnlyList<ITool>> ListAsync(CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<ITool>>(capture.IsAvailable ? [screenshot] : []);
}

/// <summary>Checks web addresses that people or models give to tools.</summary>
public static class WebAddress
{
    public static Uri Parse(string? text)
    {
        var value = text?.Trim();
        if (string.IsNullOrEmpty(value))
        {
            throw new ArgumentException("Give the address of the page.");
        }

        // Models often leave out the scheme.
        if (!value.Contains("://", StringComparison.Ordinal))
        {
            value = "https://" + value;
        }

        return Uri.TryCreate(value, UriKind.Absolute, out var uri) && (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps)
            ? uri
            : throw new ArgumentException($"'{text}' is not a web address. Give a full http(s) address.");
    }
}
