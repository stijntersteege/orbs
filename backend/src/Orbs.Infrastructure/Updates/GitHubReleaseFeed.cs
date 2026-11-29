using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json.Serialization;
using Orbs.Application.Common;
using Orbs.Application.Updates;

namespace Orbs.Infrastructure.Updates;

/// <summary>
/// The newest release from GitHub's public releases API (<c>Orbs:Updates:Repository</c>, default the Orbs project).
/// The request carries no account, cookie or personal data, just a generic user agent, as GitHub requires one.
/// Only https addresses are passed on, because the app shows them as links.
/// </summary>
public sealed class GitHubReleaseFeed(IHttpClientFactory http, string repository) : IReleaseFeed
{
    public const string HttpClientName = "github-releases";
    public const string DefaultRepository = "stijntersteege/orbs";

    public async Task<ReleaseInfo?> LatestAsync(CancellationToken cancellationToken = default)
    {
        using var client = http.CreateClient(HttpClientName);
        using var request = new HttpRequestMessage(HttpMethod.Get, new Uri($"https://api.github.com/repos/{repository}/releases/latest"));
        request.Headers.UserAgent.Add(new ProductInfoHeaderValue("Orbs-update-check", "1"));
        request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/vnd.github+json"));
        request.Headers.Add("X-GitHub-Api-Version", "2022-11-28");

        using var response = await client.SendAsync(request, cancellationToken);
        if (response.StatusCode == HttpStatusCode.NotFound)
        {
            return null; // no release published yet
        }

        if (!response.IsSuccessStatusCode)
        {
            throw new ExternalServiceException($"GitHub answered {(int)response.StatusCode} when asked for the latest release.");
        }

        var release = await response.Content.ReadFromJsonAsync<GitHubRelease>(cancellationToken)
            ?? throw new ExternalServiceException("GitHub sent an empty release.");
        if (release.Draft || release.Prerelease || string.IsNullOrWhiteSpace(release.TagName) || SafeLink(release.HtmlUrl) is not { } page)
        {
            return null;
        }

        var assets = (release.Assets ?? [])
            .Where(a => !string.IsNullOrWhiteSpace(a.Name) && SafeLink(a.BrowserDownloadUrl) is not null)
            .Select(a => new ReleaseAsset(a.Name!, SafeLink(a.BrowserDownloadUrl)!))
            .ToList();
        return new ReleaseInfo(release.TagName.Trim(), page, release.PublishedAt, assets);
    }

    private static Uri? SafeLink(string? url) =>
        Uri.TryCreate(url, UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttps ? uri : null;

    private sealed record GitHubRelease(
        [property: JsonPropertyName("tag_name")] string? TagName,
        [property: JsonPropertyName("html_url")] string? HtmlUrl,
        [property: JsonPropertyName("published_at")] DateTimeOffset? PublishedAt,
        [property: JsonPropertyName("draft")] bool Draft,
        [property: JsonPropertyName("prerelease")] bool Prerelease,
        [property: JsonPropertyName("assets")] IReadOnlyList<GitHubAsset>? Assets);

    private sealed record GitHubAsset(
        [property: JsonPropertyName("name")] string? Name,
        [property: JsonPropertyName("browser_download_url")] string? BrowserDownloadUrl);
}
