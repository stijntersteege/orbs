using Orbs.Application.Updates;

namespace Orbs.Api.Endpoints;

internal static class UpdateEndpoints
{
    public static void MapUpdateEndpoints(this IEndpointRouteBuilder api)
    {
        api.MapGet("/updates", (bool? refresh, UpdateService updates, CancellationToken ct) => updates.StatusAsync(refresh ?? false, ct))
            .WithTags("Updates")
            .WithSummary("The running version and whether a newer release is out (admins). refresh=true checks again now");
    }
}
