# @bayan/canvas-controller

Tool state machines, camera math, hit-testing, snapping, connector routing —
pure functions only.

## Public API
- `spatial-index.ts`: rbush-backed index (ADR-012) + brute-force reference helpers.
- (Phase 2) `CameraController` (screen<->world, zoom 2%–6400%), snapping engine
  (`SNAP_THRESHOLD_PX`), selection/transform pipelines, `ConnectorRouter`
  with `AnchorBinding` updates (ERR-005).

## Must NOT import
Rendering libs (`fabric`/`roughjs` live in graphics-engine), React, Tauri.

## How to test
`pnpm exec vitest run packages/canvas-controller`. Required property tests:
screen->world->screen identity (ERR-009), index query == brute force
(spatial-index.test.ts), connector endpoints on anchors. Bench:
`pnpm bench` (spatial-index.bench.ts, ADR-012 numbers).

## Gotchas
- Branded `ScreenPoint`/`WorldPoint` only — never raw numbers across the camera.
- Snap threshold is a screen-px constant (design.md §12), not world units.
