using System.Runtime.CompilerServices;
using Orbs.Application.Abstractions;

namespace Orbs.Testing;

/// <summary>
/// A provider that says its first word, then waits until the test lets it finish. Lets tests leave a chat while
/// the orb is still answering.
/// </summary>
public sealed class GatedModelAdapter : IModelAdapter
{
    public const string KindName = "gated";

    private TaskCompletionSource _gate = new(TaskCreationOptions.RunContinuationsAsynchronously);

    public string Kind => KindName;

    public string DisplayName => "Gated (test)";

    public string Description => "Starts answering, then waits for the test.";

    public bool RequiresBaseUrl => false;

    public bool RequiresApiKey => false;

    public Uri? DefaultBaseUrl => null;

    /// <summary>Lets every waiting reply finish. Later replies wait again.</summary>
    public void Release() => Interlocked.Exchange(ref _gate, new(TaskCreationOptions.RunContinuationsAsynchronously)).TrySetResult();

    public async IAsyncEnumerable<string> StreamChatAsync(
        ProviderConnection connection,
        ChatRequest request,
        [EnumeratorCancellation] CancellationToken cancellationToken = default)
    {
        yield return "Thinking";
        await _gate.Task.WaitAsync(cancellationToken);
        yield return " done.";
    }

    public Task<IReadOnlyList<ModelInfo>> ListModelsAsync(ProviderConnection connection, CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<ModelInfo>>([new ModelInfo("gated")]);
}
