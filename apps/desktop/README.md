# apps/desktop

Tauri 2 desktop shell: React entry, workspace layout (9 regions per
design.md §8.2), feature folders, services, stores, i18n.

## Layout (project.md §9.3)
- `src/app/` — providers, `App` shell, error boundary, `commands/` (CommandRegistry — ERR-017).
- `src/features/` — one folder per user-facing feature (toolbar, menu-bar,
  canvas-view, layers, inspector, pages-panel, status-bar, command-palette,
  settings, dev-tools). A feature imports `packages/*` and `services/`, never
  another feature's internals.
- `src/services/` — the ONLY place importing `@tauri-apps/*`.
- `src/stores/` — Zustand UI state (never document truth).
- `src/i18n/` — en/ar resources + locale/dir application.

## src-tauri (Rust)
- `crates/bayan-core` — pure Rust: `AppError` (ADR-014), `atomic_write`
  (ERR-012), sha256, SQLite preferences store. No Tauri dependency; commands
  here are thin delegates (agent.md §11).
- `src/lib.rs` — Tauri builder + commands (`app_info`, `get/set_preference`,
  `get_all_preferences`, `preferences_db_path`, file/Excel/autosave commands,
  `startup_project_path` for `.bayan` file associations).
- `tauri.conf.json` — NSIS per-user bundle, `.bayan` association, updater
  plugin with Tauri minisign signatures (agent.md §3,
  `scripts/guard-release.mjs`).

## Run
- `pnpm dev` (root) → `tauri dev` (debug binary under `target/`).
- `pnpm dev:web` → Vite only (plain browser; native services degrade gracefully).
- `pnpm release:build` → verified NSIS installer + updater artifacts.
- Release procedure and GitHub secrets: [docs/RELEASING.md](../../docs/RELEASING.md).

## How to test
`pnpm exec vitest run --project jsdom apps/desktop`. CommandRegistry integrity
tests (`commands/command-source.test.ts`) are the no-dead-controls guard.

## Gotchas
- Vite watcher ignores `src-tauri/target/**` (EBUSY crash on Windows otherwise).
- Before `tauri dev`, vite must be free on port 5173 (strictPort).
- `max-lines-per-function` (50) is enforced — split components early.
