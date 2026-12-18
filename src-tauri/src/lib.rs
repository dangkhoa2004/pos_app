//! Desktop shell. On start it launches the POS REST API (crate `pos-api`) on 127.0.0.1:8080,
//! so the installed app works on its own: only XAMPP's MySQL needs to be running.
//!
//! Database settings: environment variables, or a `pos-api.env` file in the app's config folder
//! (`%APPDATA%\com.posapp.desktop\pos-api.env` on Windows), for example:
//!
//! ```text
//! DATABASE_URL=mysql://root:@127.0.0.1:3306/pos_app
//! ```

use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

/// Copies the bundled sample product images into the uploads folder, without overwriting.
fn seed_uploads(app: &AppHandle, uploads: &Path) {
    let Ok(bundled) = app
        .path()
        .resource_dir()
        .map(|d| d.join("uploads").join("products"))
    else {
        return;
    };
    let target = uploads.join("products");
    if std::fs::create_dir_all(&target).is_err() {
        return;
    }
    let Ok(entries) = std::fs::read_dir(bundled) else {
        return;
    };
    for entry in entries.flatten() {
        let dest = target.join(entry.file_name());
        if !dest.exists() {
            let _ = std::fs::copy(entry.path(), dest);
        }
    }
}

fn api_config(app: &AppHandle) -> pos_api::Config {
    if let Ok(dir) = app.path().app_config_dir() {
        let _ = dotenvy::from_path(dir.join("pos-api.env"));
    }
    let _ = dotenvy::dotenv();
    let mut config = pos_api::Config::from_env();
    if std::env::var_os("UPLOADS_DIR").is_none() {
        let data: PathBuf = app
            .path()
            .app_data_dir()
            .unwrap_or_else(|_| PathBuf::from("."));
        config.uploads_dir = data.join("uploads");
    }
    seed_uploads(app, &config.uploads_dir);
    config
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    pos_api::init_tracing();
    let mut builder = tauri::Builder::default();

    #[cfg(desktop)]
    {
        // A second launch focuses the first window instead of starting a second API server.
        builder = builder
            .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.unminimize();
                    let _ = window.set_focus();
                }
            }))
            .plugin(tauri_plugin_window_state::Builder::default().build());
    }

    builder
        .setup(|app| {
            let config = api_config(app.handle());
            tauri::async_runtime::spawn(async move {
                // If the port is taken (for example `cargo run` in server/ is already serving),
                // the app keeps working against that server.
                if let Err(error) = pos_api::serve(config).await {
                    tracing::warn!("embedded POS API not started: {error}");
                }
            });
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running POS App");
}
