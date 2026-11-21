//! SHA-256 content hashing for asset integrity and deduplication (entity.md §6).

use sha2::{Digest, Sha256};
use std::path::Path;

use crate::error::AppError;

/// Hex-encoded SHA-256 of a byte slice (lowercase, 64 chars).
pub fn sha256_hex(bytes: &[u8]) -> String {
    let mut hasher = Sha256::new();
    hasher.update(bytes);
    hex(&hasher.finalize())
}

/// Stream-hash a file from disk (used for large PDFs/images without loading all in RAM).
pub fn sha256_file(path: &Path) -> Result<String, AppError> {
    use std::io::Read;
    let mut file = std::fs::File::open(path).map_err(|e| AppError::FileLoadError {
        message: format!("cannot open asset {}", path.display()),
        cause: Some(e.to_string()),
    })?;
    let mut hasher = Sha256::new();
    let mut buf = vec![0u8; 64 * 1024];
    loop {
        let n = file.read(&mut buf).map_err(|e| AppError::FileLoadError {
            message: format!("read failed for {}", path.display()),
            cause: Some(e.to_string()),
        })?;
        if n == 0 {
            break;
        }
        hasher.update(&buf[..n]);
    }
    Ok(hex(&hasher.finalize()))
}

fn hex(digest: &[u8]) -> String {
    digest.iter().map(|b| format!("{b:02x}")).collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use std::io::Write;

    #[test]
    fn known_vector_empty_input() {
        assert_eq!(
            sha256_hex(b""),
            "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
        );
    }

    #[test]
    fn known_vector_abc() {
        assert_eq!(
            sha256_hex(b"abc"),
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
        );
    }

    #[test]
    fn file_hash_matches_bytes_hash() {
        let dir = tempfile::tempdir().unwrap();
        let p = dir.path().join("asset.bin");
        let mut f = fs::File::create(&p).unwrap();
        f.write_all(b"hello bayan").unwrap();
        f.sync_all().unwrap();
        assert_eq!(sha256_file(&p).unwrap(), sha256_hex(b"hello bayan"));
    }

    #[test]
    fn missing_file_is_load_error() {
        let dir = tempfile::tempdir().unwrap();
        let result = sha256_file(&dir.path().join("missing"));
        assert!(matches!(result, Err(AppError::FileLoadError { .. })));
    }
}
