using System.Net;
using System.Text.RegularExpressions;
using Orbs.Application.Conversations;
using Orbs.Specs.Support;
using Orbs.Testing;
using Reqnroll;

namespace Orbs.Specs.Steps;

[Binding]
public sealed partial class BrowsingSteps(SpecContext context)
{
    [Then("the browser opened {string}")]
    public void ThenTheBrowserOpened(string address) =>
        context.Factory.Browser.Captured.Select(u => u.ToString()).ShouldContain(address);

    [Then("the reply shows a screenshot I can open")]
    public async Task ThenTheReplyShowsAScreenshot()
    {
        var response = await context.Api.Http.GetAsync(new Uri($"/api/media/{ScreenshotId()}", UriKind.Relative));
        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        response.Content.Headers.ContentType!.MediaType.ShouldBe("image/png");
        (await response.Content.ReadAsByteArrayAsync()).ShouldBe(FakePageCapture.Png);
    }

    [Then("the last saved reply keeps the screenshot")]
    public async Task ThenTheSavedReplyKeepsIt()
    {
        var conversation = await context.Api.GetAsync<ConversationDto>($"/api/conversations/{context.Conversation!.Id}");
        conversation.Messages[^1].ToolCalls!.ShouldContain(t => t.Tool == "screenshot_page" && t.Result.Contains($"media:{ScreenshotId()}"));
    }

    [Then("another account cannot open the screenshot")]
    public async Task ThenAnotherAccountCannotOpenIt()
    {
        var other = await context.Factory.CreateClientForNewUserAsync("guest@orbs.test");
        (await other.GetAsync(new Uri($"/api/media/{ScreenshotId()}", UriKind.Relative))).StatusCode.ShouldBe(HttpStatusCode.NotFound);
    }

    private Guid ScreenshotId()
    {
        var result = context.LastReply!.Events.Single(e => e.Type == ChatEvent.ToolResultType && e.Tool == "screenshot_page").Text!;
        return Guid.Parse(MediaLink().Match(result).Groups[1].Value);
    }

    [GeneratedRegex(@"\(media:([0-9a-f-]{36})\)")]
    private static partial Regex MediaLink();
}
