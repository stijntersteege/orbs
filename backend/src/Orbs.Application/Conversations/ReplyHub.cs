using System.Collections.Concurrent;
using System.Runtime.CompilerServices;
using Microsoft.Extensions.DependencyInjection;
using Orbs.Application.Accounts;
using Orbs.Application.Common;

namespace Orbs.Application.Conversations;

/// <summary>
/// Runs replies in the background, apart from the request that started them. Closing the page or opening another
/// chat only stops listening: the orb finishes and saves its reply, and anyone can listen in again later.
/// Each reply runs in its own scope, as the person who started it.
/// </summary>
public sealed class ReplyHub(IServiceScopeFactory scopes)
{
    private readonly ConcurrentDictionary<Guid, LiveReply> _live = new();

    /// <summary>True while an orb is answering in this conversation.</summary>
    public bool IsReplying(Guid conversationId) => _live.ContainsKey(conversationId);

    /// <summary>The reply running in this conversation, or null.</summary>
    public LiveReply? Find(Guid conversationId) => _live.GetValueOrDefault(conversationId);

    /// <summary>Stops the reply running in this conversation. Nothing is saved. False when none was running.</summary>
    public bool Stop(Guid conversationId)
    {
        if (!_live.TryGetValue(conversationId, out var reply))
        {
            return false;
        }

        reply.Cancel();
        return true;
    }

    /// <summary>
    /// Starts a reply in its own scope. <paramref name="start"/> runs right away, so validation problems still reach
    /// the caller as exceptions; the events it returns are then read in the background.
    /// </summary>
    public async Task<LiveReply> StartAsync(
        Guid conversationId,
        CurrentUser actingAs,
        Func<ChatService, CancellationToken, Task<IAsyncEnumerable<ChatEvent>>> start)
    {
        ArgumentNullException.ThrowIfNull(actingAs);
        ArgumentNullException.ThrowIfNull(start);
        var reply = new LiveReply(conversationId);
        if (!_live.TryAdd(conversationId, reply))
        {
            reply.Dispose();
            throw new ConflictException("The orb is still answering in this chat. Wait for it, or stop it first.");
        }

        var scope = scopes.CreateAsyncScope();
        IAsyncEnumerable<ChatEvent> events;
        try
        {
            scope.ServiceProvider.GetRequiredService<CurrentUser>().ActAs(actingAs);
            events = await start(scope.ServiceProvider.GetRequiredService<ChatService>(), reply.Token);
        }
        catch
        {
            _live.TryRemove(new KeyValuePair<Guid, LiveReply>(conversationId, reply));
            reply.Dispose();
            await scope.DisposeAsync();
            throw;
        }

        _ = Task.Run(() => PumpAsync(reply, events, scope), CancellationToken.None);
        return reply;
    }

    private async Task PumpAsync(LiveReply reply, IAsyncEnumerable<ChatEvent> events, AsyncServiceScope scope)
    {
        try
        {
            await foreach (var e in events.WithCancellation(reply.Token))
            {
                reply.Add(e);
            }
        }
        catch (OperationCanceledException) when (reply.Token.IsCancellationRequested)
        {
            // Stopped on purpose: the partial reply is not saved.
        }
#pragma warning disable CA1031 // A background reply must always end, and tell its listeners why.
        catch (Exception ex)
#pragma warning restore CA1031
        {
            reply.Add(ChatEvent.Error($"The reply failed: {ex.Message}"));
        }
        finally
        {
            // Leave the list before telling listeners, so a chat they reload no longer says it is replying.
            _live.TryRemove(new KeyValuePair<Guid, LiveReply>(reply.ConversationId, reply));
            reply.Complete();
            await scope.DisposeAsync();
            reply.Dispose();
        }
    }
}

/// <summary>
/// One reply that is running: every event so far, and a way to follow the rest. Listeners that join late get the
/// whole reply from its start, so they can show it as if they had been there.
/// </summary>
public sealed class LiveReply : IDisposable
{
    private readonly Lock _gate = new();
    private readonly List<ChatEvent> _events = [];
    private readonly CancellationTokenSource _stop = new();
    private TaskCompletionSource _changed = new(TaskCreationOptions.RunContinuationsAsynchronously);
    private bool _complete;

    internal LiveReply(Guid conversationId) => ConversationId = conversationId;

    public Guid ConversationId { get; }

    internal CancellationToken Token => _stop.Token;

    internal void Add(ChatEvent e)
    {
        TaskCompletionSource changed;
        lock (_gate)
        {
            _events.Add(e);
            changed = _changed;
            _changed = new(TaskCreationOptions.RunContinuationsAsynchronously);
        }

        changed.TrySetResult();
    }

    internal void Complete()
    {
        TaskCompletionSource changed;
        lock (_gate)
        {
            _complete = true;
            changed = _changed;
        }

        changed.TrySetResult();
    }

    internal void Cancel()
    {
        try
        {
            _stop.Cancel();
        }
        catch (ObjectDisposedException)
        {
            // Already finished.
        }
    }

    /// <summary>Every event from the start of the reply, then new ones as they come, until it ends.</summary>
    public async IAsyncEnumerable<ChatEvent> ReadAsync([EnumeratorCancellation] CancellationToken cancellationToken = default)
    {
        var next = 0;
        while (true)
        {
            ChatEvent[] batch;
            bool complete;
            Task changed;
            lock (_gate)
            {
                batch = [.. _events.Skip(next)];
                next = _events.Count;
                complete = _complete;
                changed = _changed.Task;
            }

            foreach (var e in batch)
            {
                yield return e;
            }

            if (complete)
            {
                yield break;
            }

            await changed.WaitAsync(cancellationToken);
        }
    }

    public void Dispose() => _stop.Dispose();
}
