//! Tauri 2 application layer: thin commands that delegate to bayan-core (agent.md §11).
//! No business logic lives here — geometry/history/file logic stays in TS packages
//! and bayan-core; this layer only bridges WebView2 <-> Rust (project.md §2.1).

use std::sync::Mutex;
use tracing_subscriber::EnvFilter;

pub mod files;

use bayan_core::{app_data_dir, open_prefs_db};

/// Managed state: single SQLite connection guarded by a mutex (rusqlite is !Sync).
pub struct PrefsDb(pub Mutex<bayan_core::rusqlite::Connection>);

/// App metadata returned to the shell for the About/version display.
#[derive(serde::Serialize)]
pub struct AppInfo {
    name: String,
    version: String,
}

#[tauri::command]
fn app_info(state: tauri::State<'_, AppInfo>) -> AppInfo {
    AppInfo {
        name: state.name.clone(),
        version: state.version.clone(),
    }
}

#[tauri::command]
fn preferences_db_path() -> Result<String, bayan_core::AppError> {
    Ok(app_data_dir()?
        .join("preferences.db")
        .to_string_lossy()
        .to_string())
}

#[tauri::command]
fn get_preference(
    key: String,
    db: tauri::State<'_, PrefsDb>,
) -> Result<Option<serde_json::Value>, bayan_core::AppError> {
    let conn =
        db.0.lock()
            .map_err(|_| bayan_core::AppError::internal("preferences DB mutex poisoned"))?;
    bayan_core::pref_get(&conn, &key)
}

#[tauri::command]
fn set_preference(
    key: String,
    value: serde_json::Value,
    db: tauri::State<'_, PrefsDb>,
) -> Result<(), bayan_core::AppError> {
    let conn =
        db.0.lock()
            .map_err(|_| bayan_core::AppError::internal("preferences DB mutex poisoned"))?;
    bayan_core::pref_set(&conn, &key, &value)
}

#[tauri::command]
fn get_all_preferences(
    db: tauri::State<'_, PrefsDb>,
) -> Result<serde_json::Value, bayan_core::AppError> {
    let conn =
        db.0.lock()
            .map_err(|_| bayan_core::AppError::internal("preferences DB mutex poisoned"))?;
    bayan_core::get_all(&conn)
}

/// Initialize structured logging (local file + level from RUST_LOG, default info).
/// Logs never contain user content (agent.md §11 privacy rule).
fn init_tracing() {
    let filter = EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new("info"));
    tracing_subscriber::fmt()
        .with_env_filter(filter)
        .with_target(false)
        .compact()
        .init();
}

pub fn run() {
    init_tracing();

    let db_path = match app_data_dir() {
        Ok(dir) => dir.join("preferences.db"),
        Err(e) => {
            tracing::error!("cannot resolve app data dir: {e:?}");
            panic!("Bayan Design cannot start: app data directory unavailable");
        }
    };
    let conn = match open_prefs_db(&db_path) {
        Ok(c) => c,
        Err(e) => {
            tracing::error!("cannot open preferences DB: {e:?}");
            panic!("Bayan Design cannot start: preferences database unavailable");
        }
    };

    let info = AppInfo {
        name: "Bayan Design".to_string(),
        version: env!("CARGO_PKG_VERSION").to_string(),
    };

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(info)
        .manage(PrefsDb(Mutex::new(conn)))
        .invoke_handler(tauri::generate_handler![
            app_info,
            preferences_db_path,
            get_preference,
            files::save_bayan,
            files::open_bayan,
            files::write_file_base64,
            files::read_file_base64,
            files::import_excel,
            files::export_xlsx,
            files::autosave_snapshot,
            files::restore_autosave,
            files::startup_project_path,
            set_preference,
            get_all_preferences
        ])
        .setup(|app| {
            tracing::info!("Bayan Design window created");
            let _ = app;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Bayan Design");
}
