# @bayan/shared-types

Cross-package primitives: branded IDs, `AppResult`/`AppError`, camera/geometry
math helpers, and the dependency-free ULID generator (ADR-013).

## Public API
- Types: `EntityId`, `PageId`, `LayerId`, `AssetId`, `ScreenPoint`, `WorldPoint`, `Camera`, `AppError`, `AppResult<T>`
- Helpers: `ok()`, `err()`, `approxEqual()`, `approxPointEqual()`, `createId()`
- Constants: `MIN_ZOOM`, `MAX_ZOOM`, `EPSILON`

## Must NOT import
Anything. This package has zero dependencies and must stay pure (no DOM, no
Tauri, no rendering libs) — it is imported by every other package.

## How to test
`pnpm exec vitest run packages/shared-types` (node project). ULID tests include
the spec maximum-value vector and an independent-decoder round-trip.

## Gotchas
- `ScreenPoint`/`WorldPoint` are branded — raw `number`s do not cross the camera
  boundary (ERR-009). Convert only through the camera (Phase 2).
- Never use `===` on floats; use `approxEqual` (ERR-019).
- ULID state is module-level monotonic; call `resetUlidState()` between tests
  that use fixed clocks.
