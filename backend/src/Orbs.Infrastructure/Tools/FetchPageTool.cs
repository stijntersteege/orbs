using System.Net;
using System.Text;
using System.Text.RegularExpressions;
using Orbs.Application.Abstractions;
using Orbs.Application.Tools;
using Orbs.Infrastructure.Context;

namespace Orbs.Infrastructure.Tools;

/// <summary>
/// Gives orbs access to the internet: reads a public web page and returns its readable text. Requests go through
/// the network policy, so private addresses stay out of reach.
/// </summary>
internal sealed partial class FetchPageTool(IHttpClientFactory httpClientFactory) : ITool
{
    /// <summary>The model reads at most this much of a page.</summary>
    public const int MaxCharacters = 20_000;

    public string Kind => "fetch_page";

    public string DisplayName => "Read a web page";

    public string Description =>
        "Open a public web page and read its text, title and links. Use it to look something up on a site, " +
        "follow a link from a search result, or check what a page says now.";

    public string ParametersSchema => """
        {"type":"object","properties":{"url":{"type":"string","description":"The full http(s) address of the page."}},"required":["url"]}
        """;

    public string Summary => "Opens public web pages and reads their text, so orbs can look things up online.";

    public ToolRisk Risk => ToolRisk.Read;

    public async Task<string> InvokeAsync(ToolInvocation invocation, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(invocation);
        var address = WebAddress.Parse(ToolArguments.String(invocation.Arguments, "url"));
        using var client = httpClientFactory.CreateClient(UrlConnector.HttpClientName);
        using var response = await client.GetAsync(address, cancellationToken);
        var final = response.RequestMessage?.RequestUri ?? address;
        if (!response.IsSuccessStatusCode)
        {
            throw new InvalidOperationException($"{final} answered {(int)response.StatusCode} {response.ReasonPhrase}.");
        }

        var mediaType = response.Content.Headers.ContentType?.MediaType ?? string.Empty;
        var isHtml = mediaType.Contains("html", StringComparison.OrdinalIgnoreCase);
        if (!isHtml && !mediaType.StartsWith("text/", StringComparison.OrdinalIgnoreCase)
            && !mediaType.Contains("json", StringComparison.OrdinalIgnoreCase) && !mediaType.Contains("xml", StringComparison.OrdinalIgnoreCase))
        {
            return $"{final} is not a web page ({(mediaType.Length > 0 ? mediaType : "unknown type")}), so there is no text to read.";
        }

        var body = await response.Content.ReadAsStringAsync(cancellationToken);
        return isHtml ? Describe(final, body) : Clip($"Address: {final}\n\n{body.Trim()}");
    }

    /// <summary>The page's title, its text and the first links on it, clipped to what a model can read.</summary>
    internal static string Describe(Uri address, string html)
    {
        var text = new StringBuilder();
        var title = Title().Match(html) is { Success: true } m ? Squash(WebUtility.HtmlDecode(m.Groups[1].Value)) : null;
        if (!string.IsNullOrEmpty(title))
        {
            text.Append("Title: ").AppendLine(title);
        }

        text.Append("Address: ").AppendLine(address.ToString()).AppendLine();
        text.AppendLine(UrlConnector.HtmlToText(html));

        var links = Links().Matches(html)
            .Select(l => (Href: l.Groups[1].Value, Label: Squash(WebUtility.HtmlDecode(Tag().Replace(l.Groups[2].Value, " ")))))
            .Where(l => l.Label.Length > 0 && Uri.TryCreate(address, WebUtility.HtmlDecode(l.Href), out var u) && (u.Scheme == Uri.UriSchemeHttp || u.Scheme == Uri.UriSchemeHttps))
            .Select(l => $"- {l.Label}: {new Uri(address, WebUtility.HtmlDecode(l.Href))}")
            .Distinct()
            .Take(40)
            .ToList();
        if (links.Count > 0)
        {
            text.AppendLine().AppendLine("Links:");
            links.ForEach(l => text.AppendLine(l));
        }

        return Clip(text.ToString().TrimEnd());
    }

    private static string Clip(string text) =>
        text.Length <= MaxCharacters ? text : text[..MaxCharacters] + "\n\n[The page goes on; only the start is shown.]";

    private static string Squash(string text) => Spaces().Replace(text, " ").Trim();

    [GeneratedRegex(@"<title[^>]*>(.*?)</title>", RegexOptions.IgnoreCase | RegexOptions.Singleline)]
    private static partial Regex Title();

    [GeneratedRegex("""<a\s[^>]*?href\s*=\s*["']([^"'#][^"']*)["'][^>]*>(.*?)</a>""", RegexOptions.IgnoreCase | RegexOptions.Singleline)]
    private static partial Regex Links();

    [GeneratedRegex("<[^>]+>")]
    private static partial Regex Tag();

    [GeneratedRegex(@"\s+")]
    private static partial Regex Spaces();
}
