//! `.bayan` save/open + binary export/import + Excel I/O + autosave (P4).
//! Thin delegates to bayan-core (agent.md §11).

use base64::engine::general_purpose::STANDARD;
use base64::Engine as _;
use bayan_core::BayanContainer;
use std::path::Path;

use crate::PrefsDb;

/// Exports can be large (4K PNGs, PDFs). Keep a hard ceiling so a malformed
/// payload can never exhaust memory (ERR-013: treat IPC input as untrusted).
const MAX_BINARY_BYTES: usize = 512 * 1024 * 1024;

/// Write arbitrary bytes (PNG/JPG/WebP/SVG/PDF) to a user-chosen path.
/// Base64 avoids JSON number-array overhead for multi-megabyte exports.
#[tauri::command]
pub fn write_file_base64(path: String, data_base64: String) -> Result<usize, bayan_core::AppError> {
    let bytes =
        STANDARD
            .decode(data_base64.as_bytes())
            .map_err(|e| bayan_core::AppError::ParseError {
                message: "invalid base64 export payload".to_string(),
                cause: Some(e.to_string()),
            })?;
    if bytes.len() > MAX_BINARY_BYTES {
        return Err(bayan_core::AppError::ValidationError {
            message: format!("file exceeds the {} byte limit", MAX_BINARY_BYTES),
            context: None,
        });
    }
    bayan_core::atomic_write(Path::new(&path), &bytes)
}

/// Read a user-chosen import file and return base64 bytes.
#[tauri::command]
pub fn read_file_base64(path: String) -> Result<String, bayan_core::AppError> {
    let meta = std::fs::metadata(&path).map_err(|e| bayan_core::AppError::FileLoadError {
        message: format!("cannot inspect file {path}"),
        cause: Some(e.to_string()),
    })?;
    if meta.len() > MAX_BINARY_BYTES as u64 {
        return Err(bayan_core::AppError::ValidationError {
            message: format!("file exceeds the {} byte limit", MAX_BINARY_BYTES),
            context: None,
        });
    }
    let bytes = std::fs::read(&path).map_err(|e| bayan_core::AppError::FileLoadError {
        message: format!("cannot read file {path}"),
        cause: Some(e.to_string()),
    })?;
    Ok(STANDARD.encode(bytes))
}

/// Save a `.bayan` container: the frontend sends filename -> base64-less bytes
/// via raw JSON payload entries (small files); assets pass as binary arrays.
#[tauri::command]
pub fn save_bayan(path: String, files: Vec<FileEntry>) -> Result<(), bayan_core::AppError> {
    let mut container = BayanContainer::new();
    for entry in files {
        container.set(entry.name, entry.data);
    }
    container.save(std::path::Path::new(&path))
}

/// Open a `.bayan` container: returns entries as (name, bytes).
#[tauri::command]
pub fn open_bayan(path: String) -> Result<Vec<FileEntry>, bayan_core::AppError> {
    let container = BayanContainer::load(std::path::Path::new(&path))?;
    Ok(container
        .files
        .into_iter()
        .map(|(name, data)| FileEntry { name, data })
        .collect())
}

/// Import the first sheet of an xlsx file as JSON (headers + rows).
#[tauri::command]
pub fn import_excel(path: String) -> Result<bayan_core::excel::SheetData, bayan_core::AppError> {
    bayan_core::read_first_sheet(std::path::Path::new(&path))
}

/// Export headers+rows to an xlsx file.
#[tauri::command]
pub fn export_xlsx(
    path: String,
    headers: Vec<String>,
    rows: Vec<Vec<String>>,
) -> Result<(), bayan_core::AppError> {
    bayan_core::write_sheet(std::path::Path::new(&path), &headers, &rows)
}

/// Autosave snapshot: store the current page JSON in SQLite (crash recovery, P4.2).
#[tauri::command]
pub fn autosave_snapshot(
    db: tauri::State<'_, PrefsDb>,
    project_name: String,
    payload: String,
) -> Result<i64, bayan_core::AppError> {
    let conn =
        db.0.lock()
            .map_err(|_| bayan_core::AppError::internal("prefs DB mutex poisoned"))?;
    conn.execute(
        "CREATE TABLE IF NOT EXISTS autosave_snapshots (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            project_name TEXT NOT NULL,
            payload TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
        );",
        [],
    )?;
    conn.execute(
        "INSERT INTO autosave_snapshots (project_name, payload) VALUES (?1, ?2)",
        [project_name, payload],
    )
    .map_err(bayan_core::AppError::from)?;
    Ok(conn.last_insert_rowid())
}

/// `.bayan` path passed by the OS file association (first existing match).
/// Returns null for normal launches and for shortcut flag arguments.
#[tauri::command]
pub fn startup_project_path() -> Option<String> {
    std::env::args().skip(1).find_map(|arg| {
        let path = std::path::PathBuf::from(&arg);
        let is_bayan = path
            .extension()
            .and_then(|ext| ext.to_str())
            .map(|ext| ext.eq_ignore_ascii_case("bayan"))
            .unwrap_or(false);
        (is_bayan && path.is_file()).then(|| path.to_string_lossy().into_owned())
    })
}

/// Fetch the latest autosave payload for a project (crash recovery).
#[tauri::command]
pub fn restore_autosave(
    db: tauri::State<'_, PrefsDb>,
    project_name: String,
) -> Result<Option<String>, bayan_core::AppError> {
    let conn =
        db.0.lock()
            .map_err(|_| bayan_core::AppError::internal("prefs DB mutex poisoned"))?;
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS autosave_snapshots (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            project_name TEXT NOT NULL,
            payload TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
        );",
    )?;
    let mut stmt = conn.prepare(
        "SELECT payload FROM autosave_snapshots WHERE project_name = ?1 ORDER BY id DESC LIMIT 1",
    )?;
    let mut rows = stmt.query([project_name])?;
    if let Some(row) = rows.next()? {
        let payload: String = row.get(0)?;
        return Ok(Some(payload));
    }
    Ok(None)
}

/// File entry for `.bayan` transfer (name + raw bytes).
/// File entry for `.bayan` transfer (name + raw bytes).
#[derive(serde::Serialize, serde::Deserialize)]
pub struct FileEntry {
    pub name: String,
    pub data: Vec<u8>,
}
