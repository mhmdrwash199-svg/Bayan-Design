# @bayan/graphics-engine

`IRendererAdapter`, the Fabric.js v6 adapter, and the Rough.js Drawing-Style
renderer (Architect / Artist / Cartoonist — non-destructive).

## Public API
(Phase 2) `createRenderer(canvas, documentModel)` returning an adapter with
`render(diff)`, `dispose()` (ERR-016 leak contract); style renderer keyed by
`drawingStyle.seed` for determinism (ERR-015).

## Must NOT import
React, Tauri, file-engine. This is the ONLY package allowed to import `fabric`
and `roughjs` (ERR-001; ESLint + dependency-cruiser enforce).

## How to test
`pnpm exec vitest run packages/graphics-engine` (jsdom/`node` with canvas stubs).
Required: drawing-style determinism test (same seed+geometry = same paths),
non-destructive style switching (ERR-002), dispose-leak test (ERR-016).

## Gotchas
- Never store Fabric objects in the document model or `.bayan` (ERR-001).
- Never call `Math.random()` in the render path — seed comes from the entity.
- Cache rough paths by `(entityId, geometryHash, drawingStyle)` during drags.
