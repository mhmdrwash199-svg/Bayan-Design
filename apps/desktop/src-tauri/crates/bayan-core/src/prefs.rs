//! SQLite-backed app preferences (entity.md §11 — NOT document data).
//!
//! Keys: theme, locale, toolbarDock, shortcutOverrides, recentColors,
//! recentTools, favoriteTools, panelLayout, lastOpenedProjects.
//! Values are JSON strings; the schema is owned here, callers pass the DB path.

use rusqlite::{params, Connection, OptionalExtension};
use serde_json::Value as Json;

use crate::error::AppError;

/// Well-known preference keys (entity.md §11). Enforced so typos fail fast.
pub const PREF_KEYS: &[&str] = &[
    "theme",
    "locale",
    "toolbarDock",
    "shortcutOverrides",
    "recentColors",
    "recentTools",
    "favoriteTools",
    "panelLayout",
    "lastOpenedProjects",
];

/// A validated preference key.
pub fn validate_key(key: &str) -> Result<&'static str, AppError> {
    PREF_KEYS
        .iter()
        .copied()
        .find(|k| *k == key)
        .ok_or_else(|| AppError::ValidationError {
            message: format!("unknown preference key `{key}`"),
            context: Some(serde_json::json!({ "allowed": PREF_KEYS })),
        })
}

/// Open (creating schema if needed) the preferences database at `path`.
pub fn open(path: &std::path::Path) -> Result<Connection, AppError> {
    let conn = Connection::open(path)?;
    conn.execute_batch(
        "PRAGMA journal_mode = WAL;
         CREATE TABLE IF NOT EXISTS preferences (
             key        TEXT PRIMARY KEY,
             value      TEXT NOT NULL,
             updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
         );",
    )?;
    Ok(conn)
}

/// Get one preference as JSON, or `None` when unset.
pub fn get(conn: &Connection, key: &str) -> Result<Option<Json>, AppError> {
    validate_key(key)?;
    let raw: Option<String> = conn
        .query_row(
            "SELECT value FROM preferences WHERE key = ?1",
            params![key],
            |row| row.get(0),
        )
        .optional()?;
    match raw {
        Some(s) => serde_json::from_str(&s)
            .map(Some)
            .map_err(|e| AppError::DatabaseError {
                message: format!("stored preference `{key}` is not valid JSON"),
                cause: Some(e.to_string()),
            }),
        None => Ok(None),
    }
}

/// Get all preferences as a JSON object (unset keys omitted).
pub fn get_all(conn: &Connection) -> Result<Json, AppError> {
    let mut stmt = conn.prepare("SELECT key, value FROM preferences")?;
    let mut map = serde_json::Map::new();
    let rows = stmt.query_map([], |row| {
        let key: String = row.get(0)?;
        let value: String = row.get(1)?;
        Ok((key, value))
    })?;
    for row in rows {
        let (key, value) = row?;
        let parsed: Json = serde_json::from_str(&value).map_err(|e| AppError::DatabaseError {
            message: format!("stored preference `{key}` is not valid JSON"),
            cause: Some(e.to_string()),
        })?;
        map.insert(key, parsed);
    }
    Ok(Json::Object(map))
}

/// Upsert one preference with a JSON value.
pub fn set(conn: &Connection, key: &str, value: &Json) -> Result<(), AppError> {
    validate_key(key)?;
    let raw = serde_json::to_string(value).map_err(|e| AppError::ValidationError {
        message: "preference value is not serializable".to_string(),
        context: Some(serde_json::json!(e.to_string())),
    })?;
    conn.execute(
        "INSERT INTO preferences (key, value) VALUES (?1, ?2)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value,
             updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')",
        params![key, raw],
    )?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn setup() -> (tempfile::TempDir, Connection) {
        let dir = tempfile::tempdir().unwrap();
        let conn = open(&dir.path().join("prefs.db")).unwrap();
        (dir, conn)
    }

    #[test]
    fn set_then_get_roundtrips() {
        let (_d, conn) = setup();
        set(&conn, "theme", &json!("dark")).unwrap();
        assert_eq!(get(&conn, "theme").unwrap(), Some(json!("dark")));
    }

    #[test]
    fn unset_key_is_none() {
        let (_d, conn) = setup();
        assert_eq!(get(&conn, "locale").unwrap(), None);
    }

    #[test]
    fn unknown_key_is_validation_error() {
        let (_d, conn) = setup();
        let err = get(&conn, "notAKey").unwrap_err();
        assert!(matches!(err, AppError::ValidationError { .. }));
        let err = set(&conn, "notAKey", &json!(1)).unwrap_err();
        assert!(matches!(err, AppError::ValidationError { .. }));
    }

    #[test]
    fn get_all_returns_object() {
        let (_d, conn) = setup();
        set(&conn, "theme", &json!("dark")).unwrap();
        set(&conn, "locale", &json!("en")).unwrap();
        let all = get_all(&conn).unwrap();
        assert_eq!(all["theme"], json!("dark"));
        assert_eq!(all["locale"], json!("en"));
    }

    #[test]
    fn persistence_across_connections() {
        let dir = tempfile::tempdir().unwrap();
        {
            let conn = open(&dir.path().join("p.db")).unwrap();
            set(&conn, "toolbarDock", &json!("bottom")).unwrap();
        }
        let conn = open(&dir.path().join("p.db")).unwrap();
        assert_eq!(get(&conn, "toolbarDock").unwrap(), Some(json!("bottom")));
    }
}
