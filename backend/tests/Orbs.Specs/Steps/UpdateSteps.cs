using System.Net;
using Orbs.Application.Updates;
using Orbs.Specs.Support;
using Orbs.Testing;
using Reqnroll;

namespace Orbs.Specs.Steps;

[Binding]
public sealed class UpdateSteps(SpecContext context)
{
    private UpdateStatusDto? _status;

    [Given("a server with update checks turned off")]
    public void GivenChecksOff() => context.UseServer(new OrbsApiFactory { UpdateChecks = false });

    [Given("Orbs version {string} has been released")]
    public void GivenReleased(string version) => context.Factory.Releases.Publish($"v{version}");

    [Given("the running version is the latest release")]
    public void GivenLatest() => context.Factory.Releases.Publish($"v{Orbs.Infrastructure.DependencyInjection.OrbsVersion}");

    [Given("I am signed in as {string}, who is not an admin")]
    public async Task GivenNotAdmin(string email) =>
        context.UseApi(new ApiClient(await context.Factory.CreateClientForNewUserAsync(email)));

    [When("I look for updates")]
    public async Task WhenILook()
    {
        context.LastResponse = await context.Api.Http.GetAsync(new Uri("/api/updates?refresh=true", UriKind.Relative));
        _status = context.LastResponse.IsSuccessStatusCode ? await ApiClient.ReadAsync<UpdateStatusDto>(context.LastResponse) : null;
    }

    [Then("I see that version {string} is available")]
    public void ThenAvailable(string version)
    {
        _status.ShouldNotBeNull();
        _status.UpdateAvailable.ShouldBeTrue();
        _status.LatestVersion.ShouldBe(version);
    }

    [Then("I can open its release page")]
    public void ThenReleasePage() => _status!.ReleaseUrl.ShouldStartWith("https://github.com/");

    [Then("I see that Orbs is up to date")]
    public void ThenUpToDate()
    {
        _status.ShouldNotBeNull();
        _status.UpdateAvailable.ShouldBeFalse();
        _status.LatestVersion.ShouldBe(_status.CurrentVersion);
    }

    [Then("I am not allowed to")]
    public void ThenForbidden() => context.LastResponse!.StatusCode.ShouldBe(HttpStatusCode.Forbidden);

    [Then("I see that update checks are off")]
    public void ThenOff()
    {
        _status.ShouldNotBeNull();
        _status.Enabled.ShouldBeFalse();
        _status.UpdateAvailable.ShouldBeFalse();
    }

    [Then("Orbs did not ask for the latest release")]
    public void ThenNotAsked() => context.Factory.Releases.Calls.ShouldBe(0);
}
