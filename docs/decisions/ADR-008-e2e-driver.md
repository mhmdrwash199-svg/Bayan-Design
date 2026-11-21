# ADR-008 — E2E driver: Playwright via WebView2 CDP

**Status:** Confirmed (method), validation completes with the first E2E in Phase 2 · **Date:** 2026-11-21

## Question
Playwright (connecting over CDP) vs `tauri-driver` (+ msedgedriver) for desktop
E2E on Windows (project.md §13).

## Decision
**Playwright over CDP** against the WebView2 instance. Rationale:
- The frontend runs a plain Vite app; in plain-browser mode (`pnpm dev:web`)
  Playwright drives it directly — this already covers palette/shortcuts/toolbar
  and the no-dead-controls sweep without the Rust shell.
- For the full shell: set `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9222`
  before `tauri dev`, then `chromium.connectOverCDP('http://localhost:9222')`.
- `tauri-driver` requires version-matched msedgedriver binaries and a second
  WebDriver stack; Playwright is already a dependency (`apps/e2e`).

## Validation plan (Phase 2, first E2E milestone)
1. Canvas smoke test against `pnpm dev:web` (CI-like).
2. Shell smoke test via CDP attach with the env var.
3. If CDP attach proves flaky on WebView2, fall back to tauri-driver and record
   the switch here (the tests themselves are driver-agnostic fixtures).
