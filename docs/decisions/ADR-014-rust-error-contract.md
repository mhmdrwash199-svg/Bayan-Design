# ADR-014 — Rust error/IPC contract: thiserror + serde-tagged AppError mirrored in TS

**Status:** Confirmed (implemented in Phase 1) · **Date:** 2026-11-21

## Decision
`AppError` enum in `bayan-core/src/error.rs` with `#[serde(tag = "code")]`,
mirrored exactly by `AppErrorCode` + `AppError` interface in
`packages/shared-types/src/index.ts`. Both sides change together (review rule).

- Variants: `FileLoadError | FileSaveError | ValidationError | AssetError |
  DatabaseError | ZipError | ParseError | InternalError` (exhaustive on both sides).
- Tauri commands return `Result<T, AppError>`; the TS services layer wraps
  `invoke` in `AppResult<T>` (`apps/desktop/src/services/preferences.ts`) — no
  swallowed errors (ERR-006).
- No blanket `From<std::io::Error>`: read vs write failures map to
  `FileLoadError` / `FileSaveError` explicitly at the call site so the UI shows
  the right message.
- rusqlite is re-exported from `bayan-core` so the tauri crate names `Connection`
  without a duplicate dependency declaration.

## Verification
- Rust unit tests: error construction + SQLite mapping (`bayan-core`, 13 tests).
- TS: services degrade cleanly when the backend is unavailable (plain-browser
  dev), returning `AppResult` errors instead of throwing.
