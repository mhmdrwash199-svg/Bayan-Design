# @bayan/vector-exporter

Export pipelines: SVG, PNG/JPG/WebP (high-DPI), PDF (pdf-lib, ADR-011), XLSX
(via Rust IPC).

## Public API
(Phase 4) `exportSvg(doc, options)`, `exportRaster(...)`, `exportPdf(...)`,
`exportXlsx(...)` — each returns bytes + suggested filename; export presets
(entity.md §10.6) select target/format/scale.

## Must NOT import
graphics-engine. Rendering for raster/PDF export goes through the graphics
adapter's serialization output handed in by the caller (apps/desktop wires it).

## How to test
`pnpm exec vitest run packages/vector-exporter`. Golden fixtures
(`tests/fixtures/`) + snapshot tests for serialized output
(project.md §11.2); PDF spike tests already in `pdf-export.test.ts`.

## Gotchas
- SVG export sanitizes text (no `<script>`, no event handlers — ERR-013).
- pdf-lib StandardFonts have no Arabic shaping — Arabic PDF text needs an
  embedded font (ADR-011 caveat, Phase 4).
