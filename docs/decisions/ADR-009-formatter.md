# ADR-009 — Formatter: Prettier

**Status:** Confirmed · **Date:** 2026-11-21

## Decision
**Prettier 3.x** is the single formatter (never both — project.md §16 risk
"Tool sprawl"). Biome was rejected for Phase 1 because typescript-eslint
(strictTypeChecked) already provides the lint depth we rely on for the guardrail
rules (project.md §12); running two type-aware engines is wasted cycles.
`rustfmt` handles Rust (separate ecosystem, consistent by construction).

- Config: `.prettierrc.json` (100 cols, single quote, trailing comma all).
- Pre-commit: husky + lint-staged runs eslint --fix + prettier on staged files.
- `pnpm format` / `pnpm format:check` scripts exist; CI-equivalent is `pnpm verify`.
