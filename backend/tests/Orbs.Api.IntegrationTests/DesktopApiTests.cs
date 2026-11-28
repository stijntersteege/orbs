using System.Net;
using Orbs.Application.Accounts;
using Orbs.Testing;

namespace Orbs.Api.IntegrationTests;

public sealed class DesktopApiTests : IDisposable
{
    private const string Token = "desktop-launch-token";
    private readonly OrbsApiFactory _desktop = new() { DesktopLaunchToken = Token };

    public void Dispose() => _desktop.Dispose();

    [Fact]
    public async Task The_status_says_when_orbs_runs_as_the_desktop_app()
    {
        using var server = new OrbsApiFactory();

        (await StatusAsync(_desktop)).Desktop.ShouldBeTrue();
        (await StatusAsync(server)).Desktop.ShouldBeFalse();
    }

    [Fact]
    public async Task The_launch_token_signs_the_window_in_with_a_cookie_and_goes_to_the_app()
    {
        var window = _desktop.CreateAnonymousClient(new() { AllowAutoRedirect = false });

        var response = await window.GetAsync(new Uri($"/api/auth/desktop?token={Token}", UriKind.Relative));

        response.StatusCode.ShouldBe(HttpStatusCode.Redirect);
        response.Headers.Location!.ToString().ShouldBe("/");
        response.Headers.GetValues("Set-Cookie").ShouldContain(c => c.Contains("orbs_session=") && c.Contains("httponly"));
        var account = await ApiClient.ReadAsync<AccountDto>(await window.GetAsync(new Uri("/api/account", UriKind.Relative)));
        account.User.Email.ShouldBe(AccountService.DesktopEmail);
        account.User.IsAdmin.ShouldBeTrue();
        account.User.HasPassword.ShouldBeFalse();
    }

    [Fact]
    public async Task Every_launch_signs_in_as_the_same_account()
    {
        var first = await SignInAsync();
        var second = await SignInAsync();

        second.ShouldBe(first);
    }

    [Fact]
    public async Task A_normal_server_has_no_desktop_sign_in()
    {
        using var server = new OrbsApiFactory();

        var response = await server.CreateAnonymousClient().GetAsync(new Uri("/api/auth/desktop?token=", UriKind.Relative));

        response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
    }

    private async Task<Guid> SignInAsync()
    {
        var window = _desktop.CreateAnonymousClient(new() { AllowAutoRedirect = false });
        (await window.GetAsync(new Uri($"/api/auth/desktop?token={Token}", UriKind.Relative))).StatusCode.ShouldBe(HttpStatusCode.Redirect);
        return (await ApiClient.ReadAsync<AccountDto>(await window.GetAsync(new Uri("/api/account", UriKind.Relative)))).User.Id;
    }

    private static async Task<AuthStatusDto> StatusAsync(OrbsApiFactory factory) =>
        await ApiClient.ReadAsync<AuthStatusDto>(await factory.CreateAnonymousClient().GetAsync(new Uri("/api/auth/status", UriKind.Relative)));
}
