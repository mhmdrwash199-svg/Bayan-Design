# ADR-016 — Windows release: NSIS per-user installer + Tauri updater via GitHub Releases

**Status:** Confirmed · **Date:** 2026-11-26 · Supersedes ADR-005 (no `.exe` build)

## Question
How to ship the approved Windows EXE and keep installed copies updated for
free, without an admin prompt and without a custom update server?

## Candidates
- **NSIS `currentUser` installer + Tauri v2 updater + GitHub Releases** (chosen)
- MSI installer (needs elevation for per-machine install; WiX maintenance)
- Squirrel.Windows (extra runtime, less maintained, no Rust-side verification)
- Custom update server (hosting cost, auth and availability burden)

## Decision
- Bundle with NSIS at `installMode: currentUser` — no admin/UAC; WebView2
  `embedBootstrapper` covers machines without the runtime; `.bayan` file
  association registered by the installer.
- Enable `createUpdaterArtifacts`; sign updater payloads with Tauri minisign
  (`plugins.updater.pubkey` embedded, private key git-ignored under `.tauri-keys/`).
- Host releases and `latest.json` on GitHub Releases. Public repository is
  required because the default endpoint does not authenticate downloads.
- Publish only from the GitHub Actions workflow or a verified local
  `pnpm release:build`; drafts stay invisible to the updater until published.
- Accept unsigned Authenticode; document the SmartScreen "More info > Run
  anyway" step. Minisign still authenticates every update.

## Consequences
- Free and effectively unlimited distribution; no server to operate.
- Losing the private key breaks updates for installed copies — key backup is
  mandatory (docs/RELEASING.md §2.2).
- The endpoint is compiled into the EXE; replacing `OWNER/REPO` requires a
  rebuild, and versions in four manifests must match (`pnpm version:bump`,
  enforced by `scripts/guard-release.mjs`).
- Tauri 2's NSIS updater installs the setup `.exe` itself; the release carries
  the `.exe`, its `.exe.sig`, and `latest.json` (no separate `.nsis.zip`).

## Evidence (2026-11-26)
- `Bayan Design_1.0.0_x64-setup.exe` (8,144,451 B) + `.exe.sig` (444 B) built
  and signed locally; silent per-user install and launch verified, including
  the Arabic-first start screen.
- 228 unit tests, 21 Playwright E2E tests, and PNG/JPEG/WebP/SVG/PDF export
  magic-byte checks passed before packaging.

See [docs/RELEASING.md](../RELEASING.md) for the runbook.
