using Orbs.Application.Conversations;
using Orbs.Application.Providers;
using Orbs.Specs.Support;
using Orbs.Testing;
using Reqnroll;

namespace Orbs.Specs.Steps;

[Binding]
public sealed class BackgroundReplySteps(SpecContext context)
{
    private SendResult? _followed;

    [Given("a model that waits before it finishes is connected")]
    public Task GivenAGatedModel() =>
        context.Api.CreateProviderAsync(new SaveProviderRequest("Gated", GatedModelAdapter.KindName, DefaultModel: "gated"));

    [When("I say {string} to {string} and leave right away")]
    public async Task WhenISayAndLeave(string message, string orbName)
    {
        context.Conversation ??= await context.Api.StartConversationAsync(context.Orbs[orbName].Id);
        await context.Api.SendAndLeaveAsync(context.Conversation.Id, message);
    }

    [Then("the chat says the orb is still replying")]
    public async Task ThenStillReplying() => (await Load()).Replying.ShouldBeTrue();

    [Then("my chats list that chat as replying")]
    public async Task ThenListedAsReplying() => (await Listed()).Replying.ShouldBeTrue();

    [Then("my chats no longer list it as replying")]
    public async Task ThenNoLongerListed()
    {
        await WaitUntilDone();
        (await Listed()).Replying.ShouldBeFalse();
    }

    [Then("my chats list that chat as waiting for my approval")]
    public async Task ThenListedAsWaiting() => (await Listed()).WaitingForApproval.ShouldBeTrue();

    [Then("my chats no longer list it as waiting for my approval")]
    public async Task ThenNoLongerWaiting()
    {
        await WaitUntilDone();
        (await Listed()).WaitingForApproval.ShouldBeFalse();
    }

    [When("the model finishes")]
    public void WhenTheModelFinishes() => context.Factory.Gated.Release();

    [Then("the chat ends with the reply {string}")]
    public async Task ThenTheChatEndsWith(string reply)
    {
        var conversation = await WaitUntilDone();
        conversation.Messages[^1].Role.ShouldBe(Orbs.Domain.Conversations.MessageRole.Assistant);
        conversation.Messages[^1].Content.ShouldBe(reply);
    }

    [Then("the chat no longer says the orb is replying")]
    public async Task ThenNotReplying() => (await WaitUntilDone()).Replying.ShouldBeFalse();

    [When("I come back and follow the reply while the model finishes")]
    public async Task WhenIFollow()
    {
        (await Load()).Replying.ShouldBeTrue();
        _followed = await context.Api.FollowReplyAsync(context.Conversation!.Id, context.Factory.Gated.Release).WaitAsync(TimeSpan.FromSeconds(10));
    }

    [Then("I see the reply from its start: {string}")]
    public void ThenISeeTheReply(string reply)
    {
        _followed!.Events[0].Type.ShouldBe(ChatEvent.StartType);
        _followed.Events[^1].Type.ShouldBe(ChatEvent.DoneType);
        _followed.Reply.ShouldBe(reply);
    }

    [When("I stop the reply")]
    public async Task WhenIStop() =>
        (await context.Api.Http.DeleteAsync(new Uri($"/api/conversations/{context.Conversation!.Id}/reply", UriKind.Relative))).EnsureSuccessStatusCode();

    private async Task<ConversationSummaryDto> Listed() =>
        (await context.Api.GetAsync<List<ConversationSummaryDto>>("/api/conversations")).Single(c => c.Id == context.Conversation!.Id);

    private Task<ConversationDto> Load() => context.Api.GetAsync<ConversationDto>($"/api/conversations/{context.Conversation!.Id}");

    /// <summary>The reply finishes in the background, so give it a moment.</summary>
    private async Task<ConversationDto> WaitUntilDone()
    {
        var until = DateTime.UtcNow.AddSeconds(10);
        while (true)
        {
            var conversation = await Load();
            if (!conversation.Replying || DateTime.UtcNow > until)
            {
                return conversation;
            }

            await Task.Delay(20);
        }
    }
}
