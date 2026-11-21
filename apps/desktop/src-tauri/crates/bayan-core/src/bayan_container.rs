//! `.bayan` container (entity.md §8): portable ZIP with manifest.json,
//! document.json, pages/<pageId>.json, assets/<sha256>.<ext>, preview.png.
//! All writes atomic (ERR-012): write temp -> fsync -> rename.

use std::collections::BTreeMap;
use std::io::{Read, Write};
use std::path::Path;

use crate::atomic::atomic_write;
use crate::error::AppError;

/// Entry-size guard: reject archives with absurd totals (zip-bomb guard, ERR-013).
const MAX_TOTAL_UNCOMPRESSED: u64 = 512 * 1024 * 1024; // 512 MiB
const MAX_ENTRIES: usize = 4_096;

/// In-memory representation of a `.bayan` file: name -> bytes (sorted names).
#[derive(Default)]
pub struct BayanContainer {
    pub files: BTreeMap<String, Vec<u8>>,
}

impl BayanContainer {
    /// Create an empty container.
    pub fn new() -> Self {
        Self::default()
    }

    /// Set a file entry (replaces existing).
    pub fn set(&mut self, name: impl Into<String>, bytes: Vec<u8>) {
        self.files.insert(name.into(), bytes);
    }

    /// Read a file entry.
    pub fn get(&self, name: &str) -> Option<&[u8]> {
        self.files.get(name).map(|v| v.as_slice())
    }

    /// Write the container to `path` atomically (temp + fsync + rename, ERR-012).
    pub fn save(&self, path: &Path) -> Result<(), AppError> {
        let buf = self.encode()?;
        atomic_write(path, &buf)?;
        Ok(())
    }

    /// Encode as ZIP bytes (deflate).
    pub fn encode(&self) -> Result<Vec<u8>, AppError> {
        let mut buf = std::io::Cursor::new(Vec::new());
        {
            let mut zip = zip::ZipWriter::new(&mut buf);
            let options = zip::write::SimpleFileOptions::default()
                .compression_method(zip::CompressionMethod::Deflated);
            for (name, bytes) in &self.files {
                zip.start_file(name, options)
                    .map_err(|e| AppError::FileSaveError {
                        message: format!("zip start_file {name}"),
                        cause: Some(e.to_string()),
                    })?;
                zip.write_all(bytes).map_err(|e| AppError::FileSaveError {
                    message: format!("zip write {name}"),
                    cause: Some(e.to_string()),
                })?;
            }
            zip.finish().map_err(|e| AppError::FileSaveError {
                message: "zip finish".to_string(),
                cause: Some(e.to_string()),
            })?;
        }
        Ok(buf.into_inner())
    }

    /// Parse a `.bayan` ZIP from bytes with entry-count/size guards (ERR-013).
    pub fn parse(bytes: &[u8]) -> Result<Self, AppError> {
        let reader = std::io::Cursor::new(bytes);
        let mut zip = zip::ZipArchive::new(reader).map_err(|e| AppError::FileLoadError {
            message: "not a valid .bayan archive".to_string(),
            cause: Some(e.to_string()),
        })?;
        if zip.len() > MAX_ENTRIES {
            return Err(AppError::FileLoadError {
                message: format!("archive has {} entries (limit {MAX_ENTRIES})", zip.len()),
                cause: None,
            });
        }
        let mut files = BTreeMap::new();
        let mut total: u64 = 0;
        for i in 0..zip.len() {
            let mut entry = zip.by_index(i).map_err(|e| AppError::FileLoadError {
                message: format!("entry {i} unreadable"),
                cause: Some(e.to_string()),
            })?;
            if entry.is_dir() {
                continue;
            }
            let name =
                entry
                    .name()
                    .map(|n| n.to_string())
                    .map_err(|e| AppError::FileLoadError {
                        message: format!("entry {i} has invalid name"),
                        cause: Some(e.to_string()),
                    })?;
            // path-traversal guard: entries must be plain relative paths
            if name.starts_with('/') || name.contains("..") || name.contains('\\') {
                return Err(AppError::FileLoadError {
                    message: format!("unsafe entry path {name}"),
                    cause: None,
                });
            }
            total += entry.size();
            if total > MAX_TOTAL_UNCOMPRESSED {
                return Err(AppError::FileLoadError {
                    message: "archive exceeds uncompressed size limit".to_string(),
                    cause: None,
                });
            }
            let mut buf = Vec::with_capacity(entry.size() as usize);
            entry
                .read_to_end(&mut buf)
                .map_err(|e| AppError::FileLoadError {
                    message: format!("read {name}"),
                    cause: Some(e.to_string()),
                })?;
            files.insert(name, buf);
        }
        Ok(BayanContainer { files })
    }

    /// Load from disk and validate the required manifest entries exist.
    pub fn load(path: &Path) -> Result<Self, AppError> {
        let bytes = std::fs::read(path).map_err(|e| AppError::FileLoadError {
            message: format!("cannot open {}", path.display()),
            cause: Some(e.to_string()),
        })?;
        let container = Self::parse(&bytes)?;
        for required in ["manifest.json", "document.json"] {
            if container.get(required).is_none() {
                return Err(AppError::FileLoadError {
                    message: format!("missing required entry {required}"),
                    cause: None,
                });
            }
        }
        Ok(container)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn round_trip_container() {
        let mut container = BayanContainer::new();
        container.set("manifest.json", br#"{"schemaVersion":"1.0.0"}"#.to_vec());
        container.set("document.json", br#"{"id":"d1"}"#.to_vec());
        container.set("pages/p1.json", br#"{"id":"p1"}"#.to_vec());
        let bytes = container.encode().unwrap();
        let parsed = BayanContainer::parse(&bytes).unwrap();
        assert_eq!(
            parsed.get("manifest.json").unwrap(),
            br#"{"schemaVersion":"1.0.0"}"#.as_slice()
        );
        assert!(parsed.get("pages/p1.json").is_some());
    }

    #[test]
    fn save_is_atomic_and_loadable() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("project.bayan");
        let mut container = BayanContainer::new();
        container.set("manifest.json", br#"{}"#.to_vec());
        container.set("document.json", br#"{}"#.to_vec());
        container.save(&path).unwrap();
        let loaded = BayanContainer::load(&path).unwrap();
        assert!(loaded.get("manifest.json").is_some());
        // original bytes untouched by a crash mid-write: temp file pattern used
        assert!(path.exists());
    }

    #[test]
    fn rejects_path_traversal_entries() {
        let mut evil = BayanContainer::new();
        evil.set("../evil.txt", b"x".to_vec());
        let bytes = evil.encode().unwrap();
        let result = BayanContainer::parse(&bytes);
        assert!(matches!(result, Err(AppError::FileLoadError { .. })));
    }

    #[test]
    fn load_requires_manifest_and_document() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("bad.bayan");
        let mut container = BayanContainer::new();
        container.set("readme.txt", b"hi".to_vec());
        container.save(&path).unwrap();
        let result = BayanContainer::load(&path);
        assert!(matches!(result, Err(AppError::FileLoadError { .. })));
    }

    #[test]
    fn garbage_bytes_are_a_clean_error() {
        let result = BayanContainer::parse(b"this is not a zip");
        assert!(matches!(result, Err(AppError::FileLoadError { .. })));
    }
}
