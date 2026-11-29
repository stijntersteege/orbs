//! Installs a newer Orbs in place.
//!
//! The window shows the Orbs web app from the local server, so the web app asks for the install
//! through the `install_update` command. Only the server's own address may call it (see
//! [`allow_server`]); every other page, and every other command, stays out of reach.
//!
//! Updates come from `latest.json` on the newest GitHub release and must be signed with the
//! project's updater key; the public half is in `tauri.conf.json`, so a tampered download is refused.

use tauri::ipc::CapabilityBuilder;
use tauri::{AppHandle, Manager};
use tauri_plugin_updater::UpdaterExt;

/// Lets the Orbs server's page (and only that page, in the main window) ask for an install.
pub fn allow_server(app: &AppHandle, origin: &str) -> tauri::Result<()> {
    app.add_capability(
        CapabilityBuilder::new("orbs-server")
            .local(false)
            .remote(origin.to_string())
            .window("main")
            .permission("allow-install-update"),
    )
}

/// Downloads the newest release, checks its signature, installs it and restarts Orbs.
///
/// Returns an error the web app can show when there is nothing newer or something goes wrong.
/// On success the app restarts, so the call never returns to the page.
#[tauri::command]
pub async fn install_update(app: AppHandle) -> Result<(), String> {
    let update = app
        .updater()
        .map_err(|e| format!("Updates are not set up in this build: {e}"))?
        .check()
        .await
        .map_err(|e| format!("Could not check for updates: {e}"))?
        .ok_or_else(|| "Orbs is up to date.".to_string())?;

    let bytes = update
        .download(|_, _| {}, || {})
        .await
        .map_err(|e| format!("Could not download Orbs {}: {e}", update.version))?;

    // The installer replaces the server's files, and Windows does not let it while the server runs.
    crate::server::stop(&app);

    // On Windows the installer takes over from here and opens Orbs again when it is done.
    // Elsewhere, or when the install fails, restart: the new version, or the current one again
    // rather than a window without its server.
    if let Err(problem) = update.install(bytes) {
        eprintln!("Could not install Orbs {}: {problem}", update.version);
    }
    app.restart();
}
