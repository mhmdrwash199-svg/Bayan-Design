# ADR-011 — PDF export: pdf-lib

**Status:** Confirmed for vector export (Arabic text caveat below) · **Date:** 2026-11-21

## Question
`pdf-lib` (MIT, maintenance stalled at 1.17.x) vs Rust crate (`printpdf`, `lopdf`)
for PDF export (project.md §13).

## Measured results (vitest, Node 24)
- Document creation with vector rect + line + text: valid `%PDF-` output (~945 B).
- **5,000 vector line ops + save: 112 ms** — far inside budgets for canvas export.
- `pdf-lib` installs clean, pure JS (no native build), deterministic output.

## Caveats
- Built-in StandardFonts have **no Arabic shaping**. Arabic PDF text export must
  embed a shaped font (via fontkit integration `pdf-lib@^1.17 + @pdf-lib/fontkit`)
  or fall back to the Rust path. Tracked as a Phase 4 task; the exporter hides
  pdf-lib behind `vector-exporter`'s format boundary so the swap is local.
- Upstream maintenance risk (project.md §16): mitigated by the same boundary.

## Decision
pdf-lib for SVG/vector overlay → PDF in Phase 4; revisit Rust `printpdf` only if
Arabic text embedding proves problematic. Tests: `packages/vector-exporter/src/pdf-export.test.ts`.
