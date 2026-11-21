# Recipe: Add a Tauri command

Example: `get_storage_stats`. Rust owns disk/DB work (project.md §2.1); the
WebView never touches the filesystem directly.

1. **Pure logic in bayan-core** — `apps/desktop/src-tauri/crates/bayan-core/src/`:
   implement the logic as a testable module (no `tauri` dependency). Errors map
   to `AppError` variants explicitly (no blanket io conversion — ADR-014).
2. **Unit tests (Rust)** — co-located `#[cfg(test)] mod tests`; run
   `cargo test --workspace`.
3. **Command in the app crate** — `apps/desktop/src-tauri/src/lib.rs`: thin
   `#[tauri::command]` that locks state/delegates to bayan-core and returns
   `Result<T, AppError>`; register it in `generate_handler![...]`.
4. **TS service wrapper** — `apps/desktop/src/services/<area>.ts` (the ONLY
   place importing `@tauri-apps/api`): wrap `call<T>('cmd_name', args)` and
   return `AppResult<T>` (ERR-006). Add payload types here, matching serde
   field names.
5. **Capabilities** — `core:default` already covers custom commands; add plugin
   permissions only with an ADR.
6. **Tests (TS)** — service behaviour test with the backend unavailable
   (AppResult error path) + integration test in `tests/integration/ipc/` once
   the command has a real effect (ERR-020: prefer real backend).
7. **Verify**: `pnpm rust:check` (fmt + clippy -D warnings + test --workspace)
   and `pnpm verify` green.

Files touched: `bayan-core` module → `bayan-core` tests → `lib.rs` →
`services/<area>.ts` → TS tests.
