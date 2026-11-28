using System.Net;
using Orbs.Application.Accounts;
using Orbs.Application.Orbs;
using Orbs.Specs.Support;
using Orbs.Testing;
using Reqnroll;

namespace Orbs.Specs.Steps;

[Binding]
public sealed class AccountSteps(SpecContext context)
{
    [Given("a server with the demo data and no accounts")]
    public void GivenAServerWithTheDemoData() => context.UseServer(new OrbsApiFactory { SeedDemoData = true });

    [When("I create the first account")]
    public void WhenICreateTheFirstAccount() => context.SignInAsOwner();

    [Then("I am an admin")]
    public async Task ThenIAmAnAdmin() =>
        (await context.Api.GetAsync<AccountDto>("/api/account")).User.IsAdmin.ShouldBeTrue();

    [Given("another account {string}")]
    public async Task GivenAnotherAccount(string email) =>
        context.Users[email] = new ApiClient(await context.Factory.CreateClientForNewUserAsync(email));

    [Then("{string} has no orbs")]
    public async Task ThenHasNoOrbs(string email) =>
        (await context.Users[email].GetAsync<List<OrbDto>>("/api/orbs")).ShouldBeEmpty();

    [Then("a visitor who is not signed in is refused")]
    public async Task ThenAVisitorIsRefused() =>
        (await context.Factory.CreateAnonymousClient().GetAsync(new Uri("/api/orbs", UriKind.Relative))).StatusCode.ShouldBe(HttpStatusCode.Unauthorized);

    private const string LaunchToken = "launch-token-from-the-desktop-app";

    [Given("Orbs runs as the desktop app with the demo data")]
    public void GivenOrbsRunsAsTheDesktopApp() =>
        context.UseServer(new OrbsApiFactory { SeedDemoData = true, DesktopLaunchToken = LaunchToken });

    [When("the desktop app opens its window")]
    public async Task WhenTheDesktopAppOpensItsWindow()
    {
        // The web client is not bundled in tests, so stop at the redirect to it.
        var window = context.Factory.CreateAnonymousClient(new() { AllowAutoRedirect = false });
        (await window.GetAsync(new Uri($"/api/auth/desktop?token={LaunchToken}", UriKind.Relative))).StatusCode.ShouldBe(HttpStatusCode.Redirect);
        context.UseApi(new ApiClient(window));
    }

    [Then("opening the window without the app's launch token is refused")]
    public async Task ThenOpeningWithoutTheTokenIsRefused()
    {
        var visitor = context.Factory.CreateAnonymousClient();
        (await visitor.GetAsync(new Uri("/api/auth/desktop?token=guess", UriKind.Relative))).StatusCode.ShouldBe(HttpStatusCode.NotFound);
        (await visitor.GetAsync(new Uri("/api/orbs", UriKind.Relative))).StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
    }
}
