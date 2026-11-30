using System.Net.ServerSentEvents;
using System.Runtime.CompilerServices;
using Orbs.Application.Accounts;
using Orbs.Application.Conversations;

namespace Orbs.Api.Endpoints;

internal static class ConversationEndpoints
{
    public static void MapConversationEndpoints(this IEndpointRouteBuilder api)
    {
        var group = api.MapGroup("/conversations").WithTags("Conversations");

        group.MapGet("/", (Guid? orbId, ChatService chat, CancellationToken ct) => chat.ListAsync(orbId, ct))
            .WithSummary("List recent conversations, optionally for one orb");

        group.MapGet("/{id:guid}", (Guid id, int? limit, ChatService chat, CancellationToken ct) => chat.GetAsync(id, limit, ct))
            .WithSummary("Get a conversation with its newest messages (50 by default, at most 200)");

        group.MapGet("/{id:guid}/messages", (Guid id, DateTimeOffset? before, int? limit, ChatService chat, CancellationToken ct) => chat.GetMessagesAsync(id, before, limit, ct))
            .WithSummary("Page back through older messages: those written before 'before', oldest first");

        group.MapPost("/", async (StartConversationRequest request, ChatService chat, CancellationToken ct) =>
            {
                var conversation = await chat.StartAsync(request, ct);
                return TypedResults.Created($"/api/conversations/{conversation.Id}", conversation);
            })
            .WithSummary("Start a conversation with an orb");

        group.MapPut("/{id:guid}", (Guid id, RenameConversationRequest request, ChatService chat, CancellationToken ct) => chat.RenameAsync(id, request, ct))
            .WithSummary("Rename a conversation");

        group.MapPost("/{id:guid}/attachments", (Guid id, AttachRequest request, ChatService chat, CancellationToken ct) => chat.AttachAsync(id, request, ct))
            .WithSummary("Attach a context source (such as an uploaded file) to this chat, or let its orb remember it");

        group.MapDelete("/{id:guid}/attachments/{sourceId:guid}", async (Guid id, Guid sourceId, ChatService chat, CancellationToken ct) =>
            {
                await chat.DetachAsync(id, sourceId, ct);
                return TypedResults.NoContent();
            })
            .WithSummary("Take a file back out of this chat");

        group.MapDelete("/{id:guid}/messages/{messageId:guid}", async (Guid id, Guid messageId, ChatService chat, CancellationToken ct) =>
            {
                await chat.DeleteMessageAsync(id, messageId, ct);
                return TypedResults.NoContent();
            })
            .WithSummary("Delete one message from a conversation");

        group.MapDelete("/{id:guid}", async (Guid id, ChatService chat, CancellationToken ct) =>
            {
                await chat.DeleteAsync(id, ct);
                return TypedResults.NoContent();
            })
            .WithSummary("Delete a conversation");

        group.MapPost("/{id:guid}/messages", async (Guid id, SendMessageRequest request, ReplyHub hub, CurrentUser user, CancellationToken ct) =>
            {
                var reply = await hub.StartAsync(id, user, (chat, token) => chat.SendAsync(id, request, token));
                return TypedResults.ServerSentEvents(ToSse(reply.ReadAsync(ct), ct));
            })
            .WithSummary("Send a message and stream the reply as server-sent events (start, delta, tool_call, tool_result, approval_required, done, error). The reply keeps going when you stop listening.");

        group.MapGet("/{id:guid}/reply", async Task<IResult> (Guid id, ChatService chat, CancellationToken ct) =>
                await chat.WatchAsync(id, ct) is { } events
                    ? TypedResults.ServerSentEvents(ToSse(events, ct))
                    : TypedResults.NoContent())
            .WithSummary("Follow the reply an orb is writing right now, from its start, as server-sent events; 204 when it is not replying");

        group.MapDelete("/{id:guid}/reply", async (Guid id, ChatService chat, CancellationToken ct) =>
            {
                await chat.StopAsync(id, ct);
                return TypedResults.NoContent();
            })
            .WithSummary("Stop the reply an orb is writing; what it wrote so far is not saved");

        MapApprovals(group);
    }

    private static void MapApprovals(RouteGroupBuilder group) =>
        group.MapPost("/{id:guid}/approvals/{approvalId:guid}", async (Guid id, Guid approvalId, DecideRequest request, ReplyHub hub, CurrentUser user, CancellationToken ct) =>
            {
                var reply = await hub.StartAsync(id, user, (chat, token) => chat.DecideAsync(id, approvalId, request, token));
                return TypedResults.ServerSentEvents(ToSse(reply.ReadAsync(ct), ct));
            })
            .WithSummary("Answer a tool call that waits for approval (approve, deny or always) and stream the rest of the reply");

    private static async IAsyncEnumerable<SseItem<ChatEvent>> ToSse(
        IAsyncEnumerable<ChatEvent> events,
        [EnumeratorCancellation] CancellationToken cancellationToken)
    {
        await foreach (var e in events.WithCancellation(cancellationToken))
        {
            yield return new SseItem<ChatEvent>(e, e.Type);
        }
    }
}
