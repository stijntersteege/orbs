using Orbs.Application.Tools;

namespace Orbs.Api.Endpoints;

internal static class MediaEndpoints
{
    /// <summary>Only pictures are served, as pictures; anything else would be a way to put a page on this origin.</summary>
    private static readonly string[] Pictures = ["image/png", "image/jpeg", "image/webp", "image/gif"];

    public static void MapMediaEndpoints(this IEndpointRouteBuilder api) =>
        api.MapGet("/media/{id:guid}", async (Guid id, ToolMediaService media, CancellationToken ct) =>
            {
                var item = await media.GetAsync(id, ct);
                var type = Pictures.Contains(item.ContentType, StringComparer.OrdinalIgnoreCase) ? item.ContentType : "application/octet-stream";
                return TypedResults.File(item.Data, type);
            })
            .WithTags("Media")
            .WithSummary("A picture a tool made, such as a screenshot; tool results point to it as media:{id}");
}
