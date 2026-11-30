using Orbs.Domain.Common;

namespace Orbs.Domain.Tools;

/// <summary>
/// A picture a tool made while an orb worked, such as a screenshot of a web page. The tool's result points to it
/// with <see cref="Link"/>, so the chat can show it next to the reply.
/// </summary>
public sealed class ToolMedia : OwnedAggregateRoot
{
    public const long MaxBytes = 10 * 1024 * 1024;
    public const int MaxCaptionLength = 500;

    private ToolMedia(Guid id, string contentType, byte[] data, string caption, DateTimeOffset now) : base(id, now)
    {
        ContentType = contentType;
        Data = data;
        Caption = caption;
    }

    // For EF Core materialization.
    private ToolMedia()
    {
        ContentType = string.Empty;
        Data = [];
        Caption = string.Empty;
    }

    public string ContentType { get; private set; }

#pragma warning disable CA1819 // The picture's bytes, stored as-is.
    public byte[] Data { get; private set; }
#pragma warning restore CA1819

    /// <summary>What the picture shows, such as the address of the page in a screenshot.</summary>
    public string Caption { get; private set; }

    /// <summary>How tool results and replies point to this picture: a Markdown image with a <c>media:</c> address.</summary>
    public string Link => $"![{Caption.Replace("]", ")", StringComparison.Ordinal)}](media:{Id})";

    public static ToolMedia Create(string contentType, byte[] data, string caption, DateTimeOffset now)
    {
        ArgumentNullException.ThrowIfNull(data);
        if (data.LongLength == 0)
        {
            throw new DomainException("The picture is empty.");
        }

        if (data.LongLength > MaxBytes)
        {
            throw new DomainException($"The picture is larger than {MaxBytes / 1024 / 1024} MB.");
        }

        var type = Guard.Text(contentType, nameof(ContentType), 100);
        if (!type.StartsWith("image/", StringComparison.OrdinalIgnoreCase))
        {
            throw new DomainException("Only pictures can be kept this way.");
        }

        var text = caption?.Trim() ?? string.Empty;
        return new ToolMedia(Guid.NewGuid(), type, data, text.Length > MaxCaptionLength ? text[..MaxCaptionLength] : text, now);
    }
}
