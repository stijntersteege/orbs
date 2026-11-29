//! Starts, watches and stops the bundled Orbs server.

use std::fs::{self, File};
use std::io::{Read, Write};
use std::net::{Ipv4Addr, SocketAddr, TcpListener, TcpStream};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use std::time::{Duration, Instant};

use tauri::{AppHandle, Manager, Url};

/// Tried first, so the window keeps the same address (and its saved settings) between launches.
const PREFERRED_PORT: u16 = 47800;
/// The first launch creates the database; a slow disk or a virus scan of the new files can take a while.
const START_TIMEOUT: Duration = Duration::from_secs(120);

/// The running server, so it can be stopped when the app quits.
struct Running(Mutex<Option<Child>>);

/// Starts the server and points the window at it, or shows what went wrong on the loading page.
pub fn start(app: AppHandle) {
    let result = launch(&app);
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    match result {
        Ok(url) => {
            let _ = window.navigate(url);
        }
        Err(problem) => {
            let message = serde_json::to_string(&problem).unwrap_or_default();
            let _ = window.eval(format!(
                "window.showProblem && window.showProblem({message})"
            ));
        }
    }
}

/// Stops the server when the app quits or before an update is installed. (If the app crashes instead, the server notices and stops by itself.)
pub fn stop(app: &AppHandle) {
    let Some(state) = app.try_state::<Running>() else {
        return;
    };
    let Some(mut child) = state.0.lock().ok().and_then(|mut c| c.take()) else {
        return;
    };

    // Ask nicely first where that is possible, so the server can finish what it is writing.
    #[cfg(unix)]
    {
        let _ = Command::new("kill")
            .arg("-TERM")
            .arg(child.id().to_string())
            .status();
        let deadline = Instant::now() + Duration::from_secs(5);
        while Instant::now() < deadline {
            if matches!(child.try_wait(), Ok(Some(_))) {
                return;
            }
            std::thread::sleep(Duration::from_millis(100));
        }
    }

    let _ = child.kill();
    let _ = child.wait();
}

fn launch(app: &AppHandle) -> Result<Url, String> {
    let paths = app.path();
    let data_dir = plain(
        paths
            .app_data_dir()
            .map_err(|e| format!("Could not find a folder for your data: {e}"))?,
    );
    let log_dir = plain(
        paths
            .app_log_dir()
            .map_err(|e| format!("Could not find a folder for logs: {e}"))?,
    );
    fs::create_dir_all(&data_dir)
        .map_err(|e| format!("Could not create {}: {e}", data_dir.display()))?;
    fs::create_dir_all(&log_dir)
        .map_err(|e| format!("Could not create {}: {e}", log_dir.display()))?;

    let server_dir = plain(server_dir(app)?);
    let executable = server_dir.join(if cfg!(windows) {
        "Orbs.Api.exe"
    } else {
        "Orbs.Api"
    });
    if !executable.exists() {
        return Err(format!(
            "The Orbs server is missing from {}. Reinstall Orbs to fix this.",
            server_dir.display()
        ));
    }
    make_executable(&executable);

    let log_path = log_dir.join("server.log");
    if log_path.exists() {
        let _ = fs::rename(&log_path, log_dir.join("server.previous.log"));
    }
    let log = File::create(&log_path)
        .map_err(|e| format!("Could not write {}: {e}", log_path.display()))?;
    let log_err = log.try_clone().map_err(|e| e.to_string())?;

    let port = free_port();
    let origin = format!("http://127.0.0.1:{port}");
    let token = launch_token()?;
    let database = data_dir.join("orbs.db");

    let mut command = Command::new(&executable);
    command
        // Anything the server writes next to itself ends up with the rest of the data, not inside the app.
        .current_dir(&data_dir)
        .env("ASPNETCORE_CONTENTROOT", &server_dir)
        .env("ASPNETCORE_ENVIRONMENT", "Production")
        // Only this computer can reach the server.
        .env("ASPNETCORE_URLS", &origin)
        .env("AllowedHosts", "127.0.0.1;localhost")
        .env("Database__Provider", "Sqlite")
        .env(
            "ConnectionStrings__Orbs",
            format!("Data Source={}", database.display()),
        )
        .env("Orbs__PublicUrl", &origin)
        .env("Orbs__ApiToken", "")
        .env("Orbs__Desktop__LaunchToken", &token)
        .env(
            "Orbs__Desktop__ParentProcessId",
            std::process::id().to_string(),
        )
        // One person on their own computer: local models (Ollama, LM Studio) and local MCP servers should just work.
        .env("Orbs__Network__AllowPrivateNetworks", "true")
        .env("Orbs__Mcp__AllowStdio", "true")
        .env("DOTNET_CLI_TELEMETRY_OPTOUT", "1")
        .stdin(Stdio::null())
        .stdout(log)
        .stderr(log_err);

    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        command.creation_flags(CREATE_NO_WINDOW);
    }

    let child = command
        .spawn()
        .map_err(|e| format!("Could not start the Orbs server: {e}"))?;
    app.manage(Running(Mutex::new(Some(child))));

    wait_until_ready(app, port, &log_path)?;
    crate::set_server_origin(app, origin.clone());
    Url::parse(&format!("{origin}/api/auth/desktop?token={token}")).map_err(|e| e.to_string())
}

/// Where the server build is: bundled with the app, or `desktop/server` while developing.
fn server_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let bundled = app.path().resource_dir().map(|dir| dir.join("server"));
    if let Ok(dir) = &bundled {
        if dir.exists() {
            return Ok(dir.clone());
        }
    }
    let development = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("..")
        .join("server");
    if cfg!(debug_assertions) && development.exists() {
        return Ok(development);
    }
    bundled.map_err(|e| format!("Could not find the Orbs server: {e}"))
}

/// Drops the long-path prefix Windows puts before some paths (`\\?\`). ASP.NET cannot serve the web client's subfolders from such a path.
fn plain(path: PathBuf) -> PathBuf {
    dunce::simplified(&path).to_path_buf()
}

/// The preferred port when it is free, otherwise any free port.
fn free_port() -> u16 {
    let bind = |port| TcpListener::bind(SocketAddr::from((Ipv4Addr::LOCALHOST, port)));
    if bind(PREFERRED_PORT).is_ok() {
        return PREFERRED_PORT;
    }
    bind(0)
        .and_then(|l| l.local_addr())
        .map(|a| a.port())
        .unwrap_or(PREFERRED_PORT)
}

/// A random secret only this app knows, so no other program on the computer can sign in as you.
fn launch_token() -> Result<String, String> {
    let mut bytes = [0u8; 32];
    getrandom::fill(&mut bytes).map_err(|e| format!("Could not create a launch token: {e}"))?;
    Ok(bytes.iter().map(|b| format!("{b:02x}")).collect())
}

/// Waits for the server's health check, and gives up when the server exits or takes too long.
fn wait_until_ready(app: &AppHandle, port: u16, log_path: &Path) -> Result<(), String> {
    let started = Instant::now();
    loop {
        if healthy(port) {
            return Ok(());
        }
        let exited = app
            .state::<Running>()
            .0
            .lock()
            .ok()
            .and_then(|mut child| child.as_mut().and_then(|c| c.try_wait().ok().flatten()));
        if let Some(status) = exited {
            return Err(format!(
                "The Orbs server stopped while starting ({status}). Details are in {}.",
                log_path.display()
            ));
        }
        if started.elapsed() > START_TIMEOUT {
            return Err(format!(
                "The Orbs server did not start in time. Details are in {}.",
                log_path.display()
            ));
        }
        std::thread::sleep(Duration::from_millis(250));
    }
}

fn healthy(port: u16) -> bool {
    let address = SocketAddr::from((Ipv4Addr::LOCALHOST, port));
    let Ok(mut stream) = TcpStream::connect_timeout(&address, Duration::from_secs(1)) else {
        return false;
    };
    let _ = stream.set_read_timeout(Some(Duration::from_secs(5)));
    let request =
        format!("GET /health HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nConnection: close\r\n\r\n");
    if stream.write_all(request.as_bytes()).is_err() {
        return false;
    }
    let mut head = [0u8; 16];
    let read = stream.read(&mut head).unwrap_or(0);
    String::from_utf8_lossy(&head[..read]).starts_with("HTTP/1.1 200")
}

#[cfg(unix)]
fn make_executable(path: &Path) {
    use std::os::unix::fs::PermissionsExt;
    if let Ok(meta) = fs::metadata(path) {
        let mut permissions = meta.permissions();
        if permissions.mode() & 0o111 == 0 {
            permissions.set_mode(permissions.mode() | 0o755);
            let _ = fs::set_permissions(path, permissions);
        }
    }
}

#[cfg(not(unix))]
fn make_executable(_path: &Path) {}
