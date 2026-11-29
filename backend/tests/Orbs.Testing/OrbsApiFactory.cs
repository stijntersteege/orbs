using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Data.Sqlite;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Orbs.Application.Abstractions;
using Orbs.Application.Accounts;
using Orbs.Application.Channels;
using Orbs.Application.Jobs;
using Orbs.Application.Notifications;
using Orbs.Application.Schedules;
using Orbs.Application.Tools;
using Orbs.Infrastructure.Models;
using Orbs.Infrastructure.Security;

namespace Orbs.Testing;

/// <summary>
/// Hosts the real API in memory on a private SQLite database.
/// Each factory gets its own database, so tests never share state.
/// </summary>
public class OrbsApiFactory : WebApplicationFactory<Program>
{
    private readonly SqliteConnection _keepAlive;
    private readonly string _connectionString;

    public OrbsApiFactory()
    {
        _connectionString = $"Data Source=file:orbs-{Guid.NewGuid():N}?mode=memory&cache=shared";
        _keepAlive = new SqliteConnection(_connectionString);
        _keepAlive.Open();
    }

    /// <summary>Optional shared secret for <c>/api</c>; empty means no token is required.</summary>
    public string ApiToken { get; init; } = string.Empty;

    public bool SeedDemoData { get; init; }

    /// <summary>Runs the server as the desktop app would start it, with this launch token. Empty means a normal server.</summary>
    public string DesktopLaunchToken { get; init; } = string.Empty;

    /// <summary>Sign-in attempts allowed per minute. High by default so tests that sign in a lot are not slowed down.</summary>
    public int SignInPerMinute { get; init; } = 10_000;

    /// <summary>The server's clock: real time, but tests can move it forward.</summary>
    public TestClock Clock { get; } = new();

    /// <summary>The in-memory messaging app every test channel uses.</summary>
    public FakeChannel Chat { get; } = new();

    /// <summary>Every push message the server sent.</summary>
    public FakePushSender Push { get; } = new();

    /// <summary>What every RSS schedule sees.</summary>
    public FakeFeedReader Feeds { get; } = new();

    /// <summary>The releases the update check sees, instead of GitHub.</summary>
    public FakeReleaseFeed Releases { get; } = new();

    /// <summary>Whether the server may look for updates (<c>Orbs:Updates:Check</c>).</summary>
    public bool UpdateChecks { get; init; } = true;

    /// <summary>The browser that takes screenshots in tests.</summary>
    public FakePageCapture Browser { get; } = new();

    /// <summary>The model that waits for the test before it finishes a reply.</summary>
    public GatedModelAdapter Gated { get; } = new();

    /// <summary>The in-memory MCP client every MCP server talks to in tests.</summary>
    public FakeMcpClient McpClient { get; } = new();

    public const string OwnerEmail = "owner@orbs.test";
    public const string Password = "correct horse battery";

    private bool _anonymous;

    /// <summary>A client that is not signed in.</summary>
    public HttpClient CreateAnonymousClient(WebApplicationFactoryClientOptions? options = null)
    {
        _anonymous = true;
        try
        {
            return options is null ? CreateClient() : CreateClient(options);
        }
        finally
        {
            _anonymous = false;
        }
    }

    /// <summary>Puts a job in the queue as a user (or as the system when <paramref name="ownerId"/> is null).</summary>
    public async Task<Guid> EnqueueAsync(string kind, object payload, Guid? ownerId)
    {
        await using var scope = Services.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<CurrentUser>().ActAsSystem();
        var job = await scope.ServiceProvider.GetRequiredService<JobScheduler>().EnqueueAsync(kind, payload, ownerId: ownerId);
        return job.Id;
    }

    /// <summary>Runs whatever background work is due, as the worker would.</summary>
    public Task<int> RunJobsAsync() => Services.GetRequiredService<JobRunner>().RunDueAsync();

    /// <summary>Lets the worker poll every channel once, as it does every few seconds.</summary>
    public Task<int> RunChannelsAsync() => Services.GetRequiredService<ChannelRelay>().PollAllAsync();

    /// <summary>Lets the worker look at due schedules and then run the resulting jobs.</summary>
    public async Task RunSchedulesAsync()
    {
        await using (var scope = Services.CreateAsyncScope())
        {
            scope.ServiceProvider.GetRequiredService<CurrentUser>().ActAsSystem();
            await scope.ServiceProvider.GetRequiredService<ScheduleDispatcher>().DispatchDueAsync();
            await scope.ServiceProvider.GetRequiredService<Orbs.Application.Context.ContextSyncDispatcher>().DispatchDueAsync();
        }

        await RunJobsAsync();
    }

    /// <summary>A client signed in as a second, non-admin account, created by the owner.</summary>
    public async Task<HttpClient> CreateClientForNewUserAsync(string email)
    {
        var owner = new ApiClient(CreateClient());
        await ApiClient.ReadAsync<UserDto>(await owner.Http.PostAsJsonAsync("/api/users", new CreateUserRequest(email, null, Password), ApiClient.Json));
        var client = CreateAnonymousClient();
        await SignInAsync(client, email);
        return client;
    }

    /// <summary>Every client is signed in as the owner (the first account), unless asked otherwise.</summary>
    protected override void ConfigureClient(HttpClient client)
    {
        base.ConfigureClient(client);
        ArgumentNullException.ThrowIfNull(client);
        if (!_anonymous)
        {
            // Sign in on a separate client: this one may not send anything before it is fully set up.
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", OwnerTokenAsync().GetAwaiter().GetResult());
        }
    }

    private async Task<string> OwnerTokenAsync()
    {
        using var raw = Server.CreateClient();
        var setup = await raw.PostAsJsonAsync("/api/auth/setup", new SetupRequest(OwnerEmail, "Owner", Password), ApiClient.Json);
        if (setup.StatusCode != HttpStatusCode.Conflict)
        {
            return (await ApiClient.ReadAsync<SignInResult>(setup)).Token;
        }

        var signIn = await raw.PostAsJsonAsync("/api/auth/sign-in", new SignInRequest(OwnerEmail, Password), ApiClient.Json);
        return (await ApiClient.ReadAsync<SignInResult>(signIn)).Token;
    }

    private static async Task SignInAsync(HttpClient client, string email)
    {
        var response = await client.PostAsJsonAsync("/api/auth/sign-in", new SignInRequest(email, Password), ApiClient.Json);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", (await ApiClient.ReadAsync<SignInResult>(response)).Token);
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        ArgumentNullException.ThrowIfNull(builder);
        builder.UseEnvironment("Testing");
        builder.UseSetting("Database:Provider", "Sqlite");
        builder.UseSetting("ConnectionStrings:Orbs", _connectionString);
        builder.UseSetting("Orbs:SeedDemoData", SeedDemoData ? "true" : "false");
        builder.UseSetting("Orbs:ApiToken", ApiToken);
        builder.UseSetting("Orbs:Desktop:LaunchToken", DesktopLaunchToken);
        builder.UseSetting("Orbs:Updates:Check", UpdateChecks ? "true" : "false");
        builder.UseSetting("Orbs:Jobs:Enabled", "false"); // tests run jobs by hand with JobRunner
        builder.UseSetting("Orbs:RateLimits:SignInPerMinute", SignInPerMinute.ToString(System.Globalization.CultureInfo.InvariantCulture));

        builder.ConfigureTestServices(services =>
        {
            // Instant echo replies keep tests fast.
            services.RemoveAll<IModelAdapter>();
            services.AddSingleton<IModelAdapter>(new EchoModelAdapter { WordDelay = TimeSpan.Zero });
            services.AddSingleton<IModelAdapter, OpenAiCompatibleModelAdapter>();
            services.AddSingleton<IModelAdapter, AnthropicModelAdapter>();
            services.AddSingleton<IModelAdapter, GeminiModelAdapter>();
            services.AddSingleton<IModelAdapter>(new FailingModelAdapter());
            services.AddSingleton<IModelAdapter>(Gated);

            services.RemoveAll<TimeProvider>();
            services.AddSingleton<TimeProvider>(Clock);
            services.AddSingleton<IChannelAdapter>(Chat);
            services.RemoveAll<IPushSender>();
            services.AddSingleton<IPushSender>(Push);
            services.RemoveAll<IFeedReader>();
            services.AddSingleton<IFeedReader>(Feeds);
            services.RemoveAll<Orbs.Application.Updates.IReleaseFeed>();
            services.AddSingleton<Orbs.Application.Updates.IReleaseFeed>(Releases);
            services.RemoveAll<IPageCapture>();
            services.AddSingleton<IPageCapture>(Browser);
            services.RemoveAll<IMcpClient>();
            services.AddSingleton<IMcpClient>(McpClient);
            services.AddScoped<IJobHandler, EchoJobHandler>();
            services.AddScoped<IJobHandler, FailingJobHandler>();

            // Fewer hashing rounds keep sign-in fast in tests.
            services.RemoveAll<IPasswordHasher>();
            services.AddSingleton<IPasswordHasher>(new Pbkdf2PasswordHasher(iterations: 1_000));
        });
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        if (disposing)
        {
            _keepAlive.Dispose();
        }
    }
}
