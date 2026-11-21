//! Structured error contract mirrored in TypeScript as `AppError` (ADR-014).
//!
//! Serialization shape (serde): `{ "code": "<VariantName>", "message": "...",
//! "cause": "...?", "context": {...}? }`. The TS side (`@bayan/shared-types`)
//! mirrors `AppErrorCode` exactly; both sides must change together.

use serde::Serialize;
use std::path::PathBuf;

/// Discriminated error union shared across the Rust/TS boundary (ADR-014).
#[derive(Debug, thiserror::Error, Serialize)]
#[serde(tag = "code", rename_all = "PascalCase")]
pub enum AppError {
    #[error("file load failed: {message}")]
    FileLoadError {
        message: String,
        cause: Option<String>,
    },
    #[error("file save failed: {message}")]
    FileSaveError {
        message: String,
        cause: Option<String>,
    },
    #[error("validation failed: {message}")]
    ValidationError {
        message: String,
        context: Option<serde_json::Value>,
    },
    #[error("asset error: {message}")]
    AssetError {
        message: String,
        cause: Option<String>,
    },
    #[error("database error: {message}")]
    DatabaseError {
        message: String,
        cause: Option<String>,
    },
    #[error("zip error: {message}")]
    ZipError {
        message: String,
        cause: Option<String>,
    },
    #[error("parse error: {message}")]
    ParseError {
        message: String,
        cause: Option<String>,
    },
    #[error("internal error: {message}")]
    InternalError { message: String },
}

impl AppError {
    /// Convenience constructor for an internal error.
    pub fn internal(message: impl Into<String>) -> Self {
        AppError::InternalError {
            message: message.into(),
        }
    }
}

impl From<rusqlite::Error> for AppError {
    fn from(e: rusqlite::Error) -> Self {
        AppError::DatabaseError {
            message: "SQLite operation failed".to_string(),
            cause: Some(e.to_string()),
        }
    }
}

/// No blanket `From<std::io::Error>`: read vs write failures must map to
/// `FileLoadError` vs `FileSaveError` explicitly at the call site so the
/// TS side can show the right user-facing message (ADR-014).
///
/// Resolve the app data directory (`%APPDATA%/BayanDesign`), creating it if missing.
pub fn app_data_dir() -> Result<PathBuf, AppError> {
    let base = std::env::var("APPDATA").map_err(|_| AppError::InternalError {
        message: "APPDATA environment variable is not set".to_string(),
    })?;
    let dir = PathBuf::from(base).join("BayanDesign");
    std::fs::create_dir_all(&dir).map_err(|e| AppError::FileSaveError {
        message: format!("cannot create app data dir {}", dir.display()),
        cause: Some(e.to_string()),
    })?;
    Ok(dir)
}
