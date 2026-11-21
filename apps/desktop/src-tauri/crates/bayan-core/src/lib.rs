//! @bayan Rust core (pure): error contract, atomic writes, hashing, preferences.
//! No Tauri dependency — the tauri app crate delegates here (agent.md §11).

pub mod atomic;
pub mod error;
pub mod hash;
pub mod prefs;

pub use atomic::atomic_write;
pub use error::{app_data_dir, AppError};
pub use hash::{sha256_file, sha256_hex};
pub use prefs::{get as pref_get, get_all, open as open_prefs_db, set as pref_set, PREF_KEYS};

/// Re-export so the tauri app layer can name `Connection` without adding a
/// direct rusqlite dependency (single source for the DB type, ADR-014).
pub use rusqlite;
