fn main() {
    // Declaring the app's own commands gives each an `allow-...` permission, so they can be granted
    // to exactly one page at run time instead of to everything the window shows.
    tauri_build::try_build(
        tauri_build::Attributes::new()
            .app_manifest(tauri_build::AppManifest::new().commands(&["install_update"])),
    )
    .expect("failed to run the Tauri build script");
}
