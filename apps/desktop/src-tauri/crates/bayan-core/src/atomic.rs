//! Atomic file writes (ERR-012): never write directly over the target.
//! Sequence: temp file in same directory -> write -> fsync -> rename over target.
//! A crash at any point leaves either the old file or the new file intact.

use std::fs::File;
use std::io::Write;
use std::path::Path;

use crate::error::AppError;

/// Write `bytes` to `target` atomically. Returns bytes written.
///
/// Errors when the target directory does not exist (callers create it explicitly).
pub fn atomic_write(target: &Path, bytes: &[u8]) -> Result<usize, AppError> {
    let dir = target.parent().ok_or_else(|| AppError::FileSaveError {
        message: "target path has no parent directory".to_string(),
        cause: None,
    })?;

    let temp = dir.join(format!(
        ".{}.tmp-{}",
        target
            .file_name()
            .map(|n| n.to_string_lossy().to_string())
            .unwrap_or_else(|| "bayan".to_string()),
        std::process::id()
    ));

    let write_result = write_and_sync(&temp, bytes);
    match write_result {
        Ok(n) => {
            if let Err(rename_err) = std::fs::rename(&temp, target) {
                let _ = std::fs::remove_file(&temp); // best-effort cleanup; failure does not mask rename_err
                return Err(AppError::FileSaveError {
                    message: format!("atomic rename failed for {}", target.display()),
                    cause: Some(rename_err.to_string()),
                });
            }
            Ok(n)
        }
        Err(e) => {
            let _ = std::fs::remove_file(&temp);
            Err(e)
        }
    }
}

fn write_and_sync(path: &Path, bytes: &[u8]) -> Result<usize, AppError> {
    let mut file = File::create(path).map_err(|e| AppError::FileSaveError {
        message: format!("cannot create temp file {}", path.display()),
        cause: Some(e.to_string()),
    })?;
    file.write_all(bytes).map_err(|e| AppError::FileSaveError {
        message: format!("write failed for {}", path.display()),
        cause: Some(e.to_string()),
    })?;
    file.sync_all().map_err(|e| AppError::FileSaveError {
        message: format!("fsync failed for {}", path.display()),
        cause: Some(e.to_string()),
    })?;
    Ok(bytes.len())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    #[test]
    fn writes_content_atomically() {
        let dir = tempfile::tempdir().unwrap();
        let target = dir.path().join("out.json");
        let n = atomic_write(&target, br#"{"a":1}"#).unwrap();
        assert_eq!(n, 7);
        assert_eq!(fs::read(&target).unwrap(), br#"{"a":1}"#);
    }

    #[test]
    fn overwrite_replaces_content() {
        let dir = tempfile::tempdir().unwrap();
        let target = dir.path().join("out.bin");
        atomic_write(&target, b"first").unwrap();
        atomic_write(&target, b"second").unwrap();
        assert_eq!(fs::read(&target).unwrap(), b"second");
    }

    #[test]
    fn no_temp_files_remain_after_success() {
        let dir = tempfile::tempdir().unwrap();
        let target = dir.path().join("out.txt");
        atomic_write(&target, b"x").unwrap();
        let leftovers: Vec<_> = fs::read_dir(dir.path())
            .unwrap()
            .filter_map(|e| e.ok())
            .filter(|e| e.file_name().to_string_lossy().contains(".tmp-"))
            .collect();
        assert!(leftovers.is_empty(), "temp files leaked: {leftovers:?}");
    }

    #[test]
    fn missing_directory_is_an_error() {
        let dir = tempfile::tempdir().unwrap();
        let target = dir.path().join("nope/out.txt");
        let result = atomic_write(&target, b"x");
        assert!(matches!(result, Err(AppError::FileSaveError { .. })));
    }
}
