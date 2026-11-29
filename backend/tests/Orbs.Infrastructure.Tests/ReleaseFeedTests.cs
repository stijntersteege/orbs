using System.Net;
using System.Text;
using Orbs.Application.Common;
using Orbs.Infrastructure.Updates;

namespace Orbs.Infrastructure.Tests;

public class ReleaseFeedTests
{
    private const string Release = """
        {
          "tag_name": "v1.3.0",
          "html_url": "https://github.com/stijntersteege/orbs/releases/tag/v1.3.0",
          "published_at": "2026-12-01T10:00:00Z",
          "draft": false,
          "prerelease": false,
          "body": "Lots of things",
          "assets": [
            { "name": "Orbs-Windows-x64-setup.exe", "browser_download_url": "https://github.com/stijntersteege/orbs/releases/download/v1.3.0/Orbs-Windows-x64-setup.exe" },
            { "name": "evil", "browser_download_url": "javascript:alert(1)" }
          ]
        }
        """;

    private static (GitHubReleaseFeed Feed, FakeHttp Http) Feed(HttpStatusCode status, string body = "{}", string repository = "stijntersteege/orbs")
    {
        var http = new FakeHttp(_ => new HttpResponseMessage(status) { Content = new StringContent(body, Encoding.UTF8, "application/json") });
        return (new GitHubReleaseFeed(http, repository), http);
    }

    [Fact]
    public async Task Reads_the_latest_release()
    {
        var (feed, http) = Feed(HttpStatusCode.OK, Release);

        var release = await feed.LatestAsync();

        release.ShouldNotBeNull();
        release.Version.ShouldBe("v1.3.0");
        release.Page.ToString().ShouldBe("https://github.com/stijntersteege/orbs/releases/tag/v1.3.0");
        release.PublishedAt.ShouldBe(new DateTimeOffset(2026, 12, 1, 10, 0, 0, TimeSpan.Zero));
        release.Assets.Select(a => a.Name).ShouldBe(["Orbs-Windows-x64-setup.exe"]); // the javascript: link is dropped
        http.Requests.Single().RequestUri!.ToString().ShouldBe("https://api.github.com/repos/stijntersteege/orbs/releases/latest");
    }

    [Fact]
    public async Task Sends_nothing_about_the_person()
    {
        var (feed, http) = Feed(HttpStatusCode.OK, Release);

        await feed.LatestAsync();

        var request = http.Requests.Single();
        request.Method.ShouldBe(HttpMethod.Get);
        request.Headers.UserAgent.ToString().ShouldBe("Orbs-update-check/1");
        request.Headers.Authorization.ShouldBeNull();
        request.Headers.Contains("Cookie").ShouldBeFalse();
    }

    [Fact]
    public async Task No_release_yet_is_not_an_error() =>
        (await Feed(HttpStatusCode.NotFound).Feed.LatestAsync()).ShouldBeNull();

    [Fact]
    public async Task Ignores_prereleases()
    {
        var (feed, _) = Feed(HttpStatusCode.OK, Release.Replace("\"prerelease\": false", "\"prerelease\": true", StringComparison.Ordinal));

        (await feed.LatestAsync()).ShouldBeNull();
    }

    [Fact]
    public async Task A_failing_GitHub_is_reported() =>
        await Should.ThrowAsync<ExternalServiceException>(() => Feed(HttpStatusCode.Forbidden).Feed.LatestAsync());

    private sealed class FakeHttp(Func<HttpRequestMessage, HttpResponseMessage> respond) : HttpMessageHandler, IHttpClientFactory
    {
        public List<HttpRequestMessage> Requests { get; } = [];

        public HttpClient CreateClient(string name) => new(this, disposeHandler: false);

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            Requests.Add(request);
            return Task.FromResult(respond(request));
        }
    }
}
