//! `.bayan` save/open + Excel import/export + autosave commands (P4).
//! Thin delegates to bayan-core (agent.md §11).

use bayan_core::BayanContainer;

use crate::PrefsDb;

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
