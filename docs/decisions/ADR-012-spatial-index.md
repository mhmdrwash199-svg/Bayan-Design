# ADR-012 — Spatial index: rbush

**Status:** Confirmed (measured) · **Date:** 2026-11-21

## Question
Own R-tree vs `rbush` (MIT) for O(log N) hit-testing and viewport culling
(project.md §13, canvas-controller).

## Measured results (vitest bench, this machine, Node 24)
100,000 uniform boxes in a 10,000×10,000 world:

| Operation | rbush | brute force |
| :--- | :--- | :--- |
| Bulk load 100k | ~105 ms | — |
| Insert one-by-one 100k | ~220 ms | — |
| 1,000 viewport queries (800×600 window) | **~110–135 ms total (≈0.13 ms/query)** | ~2,145 ms total (≈2.1 ms/query) |

**rbush ≈ 19× faster than the naive scan** at the p99 query level, comfortably
inside the "select + move 500 entities ≤ 50 ms" budget.

## Correctness
Property test `packages/canvas-controller/src/spatial-index.test.ts`: rbush
query output deep-equals brute-force result across edge areas (empty, negative,
huge) — required by project.md §11.5.

## Decision
`rbush` in `packages/canvas-controller`, wrapped so the index type stays behind
`createIndex()`; bulk `load()` preferred on document open (ERR-014 GC interplay
documented in file-engine).
