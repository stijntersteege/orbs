//! Orbs as a desktop app.
//!
//! The window first shows a small loading page (`desktop/ui`). Meanwhile the bundled Orbs server
//! (`desktop/server`, a self-contained .NET build) starts on 127.0.0.1 with its data in this
//! person's app-data folder. Once it answers, the window signs in with a one-time launch token and
//! shows Orbs. Links to other sites open in the default browser. Quitting the app stops the server.
//! A newer release can be installed in place from inside Orbs (see `updater`).

mod server;
mod updater;

use std::sync::OnceLock;

use tauri::webview::NewWindowResponse;
use tauri::{AppHandle, Manager, RunEvent, Url, WebviewUrl, WebviewWindowBuilder};

/// The address the server listens on, once it runs. Only this origin may load inside the window.
static SERVER_ORIGIN: OnceLock<String> = OnceLock::new();

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        // Opening Orbs a second time brings the open window to the front instead of starting another server.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.show();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![updater::install_update])
        .setup(|app| {
            WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .title("Orbs")
                .inner_size(1280.0, 840.0)
                .min_inner_size(420.0, 560.0)
                .center()
                .on_navigation(|url| stays_in_window(url) || open_in_browser(url))
                .on_new_window(|url, _features| {
                    open_in_browser(&url);
                    NewWindowResponse::Deny
                })
                .build()?;

            let handle = app.handle().clone();
            std::thread::spawn(move || server::start(handle));
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("Orbs could not start its window");

    app.run(|app, event| {
        if let RunEvent::Exit = event {
            server::stop(app);
        }
    });
}

/// The loading page and Orbs itself load in the window; everything else goes to the browser.
fn stays_in_window(url: &Url) -> bool {
    let origin = url.origin().ascii_serialization();
    let loading_page = matches!(url.scheme(), "tauri") || url.host_str() == Some("tauri.localhost");
    loading_page || SERVER_ORIGIN.get().is_some_and(|server| *server == origin)
}

/// Opens web and mail links in the default app. Returns false so the window itself does not navigate.
fn open_in_browser(url: &Url) -> bool {
    if matches!(url.scheme(), "http" | "https" | "mailto") {
        let _ = tauri_plugin_opener::open_url(url.as_str(), None::<&str>);
    }
    false
}

/// Called once the server answers: from now on its address may load in the window and ask for updates.
pub(crate) fn set_server_origin(app: &AppHandle, origin: String) {
    if let Err(problem) = updater::allow_server(app, &origin) {
        eprintln!("In-place updates are unavailable: {problem}");
    }
    let _ = SERVER_ORIGIN.set(origin);
}
