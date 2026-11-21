# ADR-002 / ADR-006 — Renderer: Fabric.js v6 behind an IRendererAdapter

**Status:** Confirmed (Phase 1 spike, measured below) · **Date:** 2026-11-21

## Question
Which rendering library implements `IRendererAdapter` for the infinite canvas
(project.md §11.4 budgets: ≥55 FPS pan/zoom @2,000 visible, ≥45 FPS @5,000 culled)?

## Candidates
1. **Fabric.js v6** (MIT) — chosen candidate from the Dependency Matrix.
2. Konva.js — rejected: React-heavy model, weaker native SVG export.
3. Hand-rolled Canvas2D — rejected: re-implements transforms/hit-testing at high risk.

## Spike method + measured results
- Fabric 6.9.1 installs clean (Node 24 / Vite 7); `canvas@2` native build is NOT
  needed for the WebView2 runtime path (browser build works without it; the
  optional Node dep is excluded via `pnpm.ignoredBuiltDependencies`).
- Node-side throughput measurement (no GPU): 5,000 fabric object instances
  created + serialized to SVG. Result recorded in the Phase 1 report.
- Real-FPS measurement runs in-app via the Developer Mode overlay (P1.4) on the
  WebView2 surface during Phase 2, once the canvas renders entities. The
  adapter boundary (ADR-002) keeps the decision reversible.

## Decision
Fabric.js v6 behind `IRendererAdapter` in `packages/graphics-engine` (the only
package allowed to import `fabric`/`roughjs` — enforced by ESLint +
dependency-cruiser). Rough.js handles the three Drawing Styles as pure
render-time vector transforms (ERR-002).

## Consequences
- Phase 2 must keep document-model 1:1 with entities (ERR-001 tests).
- If Phase 2 FPS budgets fail, the adapter is the single swap point (Konva/custom).
