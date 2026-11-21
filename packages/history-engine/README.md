# @bayan/history-engine

Command-pattern undo/redo stack + coalescing (entity.md §7).

## Public API
(Phase 3) `HistoryEngine` with `execute/undo/redo`, `HistoryCommand`
(`mergeKey` coalescing for drags/sliders), command factories for the core
command types (`AddEntitiesCommand`, `UpdateTransformCommand`, …).

## Must NOT import
Rendering libs, React, Tauri. Depends on `document-model` + `shared-types` only.

## How to test
`pnpm exec vitest run packages/history-engine`. Required property tests
(project.md §11.5): execute→undo restores deep-equal document (ERR-010);
coalescing collapses a drag into one entry (ERR-011).

## Gotchas
- Every undoable mutation in the app goes through here — UI never mutates the
  document directly.
- Commands capture the full inverse, not partial before-state.
