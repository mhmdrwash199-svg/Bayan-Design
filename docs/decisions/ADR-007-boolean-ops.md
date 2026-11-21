# ADR-007 — Boolean path operations: deferred to Phase 3 with candidates shortlisted

**Status:** Needs Validation (spike deferred — feature is Phase 3 SHOULD) · **Date:** 2026-11-21

## Question
Which boolean ops library (union/subtract/intersect/exclude) for `BooleanGroupEntity`
(entity.md §10.10): `paper.js`, `polybooljs`, clipper WASM ports, or Rust `geo`/`i_overlay`.

## Phase 1 finding
The feature itself is scheduled Phase 3-S (project.md §10 #4), after Milestone 2.
A correctness spike on curves is only meaningful against the real PathEntity
geometry model (bezier handles, PathPoint with corner modes) which lands in
Phase 2. Spending the spike now would validate against throwaway shapes.

## Shortlist carried forward (license pre-checked)
- `paper.js` (MIT) — full curve-correct boolean ops; heavy but complete.
- `polybooljs` (MIT) — polygon-only (would need flattening with documented tolerance,
  project.md §16 fallback).
- Rust `i_overlay` (Apache-2.0/MIT) — if export-time flattening in Rust is preferred.

## Decision rule for Phase 3
Property tests on curves (union(subset) == superset etc.) + license check; if no
candidate passes, fall back to polygon approximation with documented tolerance
(project.md §16) and record the tolerance.
