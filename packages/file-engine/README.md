# @bayan/file-engine

`.bayan` container orchestration (ZIP layout per entity.md §8), autosave/recovery
coordination, PDF/Excel bridges. Heavy I/O lives in Rust (`src-tauri` +
`bayan-core`); this package orchestrates, validates, and defines the contracts.

## Public API
(Phase 4) `.bayan` save/load pipeline (manifest/document/pages JSON + assets),
asset reference table + GC (ERR-014), crash-recovery snapshot protocol,
PDF.js render bridge, calamine/rust_xlsxwriter IPC contracts.

## Must NOT import
graphics-engine (agent.md §4.3; dependency-cruiser enforces both directions),
React. Tauri IPC is invoked by apps/desktop `services/`, which calls into here.

## How to test
`pnpm exec vitest run packages/file-engine` + `tests/integration/file-engine/*`
(round-trip, sha256 integrity, atomic writes ERR-012, malicious inputs ERR-013).
Coverage gate: 90%.

## Gotchas
- All writes are atomic (temp -> fsync -> rename) — never write in place.
- Treat every import as untrusted: zip-bomb guards, path-traversal checks,
  SVG sanitization (ERR-013).
- Orphan assets are GC'd on save based on references only.
