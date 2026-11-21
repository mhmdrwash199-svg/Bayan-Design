# ADR-013 — ID generation: own ULID implementation (no dependency)

**Status:** Confirmed · **Date:** 2026-11-21

## Question
ULID (`ulid` npm) vs UUIDv7 (built-in `crypto.randomUUID` in modern runtimes) vs own implementation.

## Decision
**Own ULID implementation** in `packages/shared-types/src/ulid.ts` (~90 lines,
fully tested). Reasons:
- Zero dependencies (project.md dependency-allow-list pressure).
- Time-ordered + sortable (ULID property) — needed for entity ordering and
  snapshot diffing; UUIDv7 support in JS `crypto.randomUUID` is not universal
  across runtimes we target (Node 20+ has it, WebView2 does not expose it to JS).
- Injectable clock + RNG (`UlidDeps`) satisfies the determinism rule (entity.md
  §11.5: random seeds fixed, time injectable).
- Monotonic increment within one millisecond per ULID spec.

## Verification
`packages/shared-types/src/ulid.test.ts` — 7 tests including the spec's maximum
value vector (`7ZZZZZZZZZZZZZZZZZZZZZZZZZ`), independent-decoder round-trip,
monotonic ordering, and 1000-ids-in-one-ms uniqueness.

**Bug caught by these tests during the spike:** the first implementation emitted
time digits in reverse order (prepended while iterating descending). The
independent decoder round-trip failed immediately — fixed by appending in
descending order. This is exactly the regression class the registry (agent.md
§8) is for; covered by the round-trip test.
