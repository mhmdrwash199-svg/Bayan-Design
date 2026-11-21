# @bayan/ui-kit

Design tokens CSS (single definition site, design.md §2), Radix-based
primitives, and the Lucide icon wrapper.

## Public API
- `styles.css` export: all theme tokens (`--bg-*`, `--text-*`, `--accent-*`,
  `--radius-*`, `--z-*`, preview swatches).
- Components: `Icon`, `IconButton`, `Tooltip`/`KeyCap`/`TooltipProvider`,
  `Panel`; `applyTheme`/`currentTheme`/`toggleTheme`.
- Re-exports every Lucide icon so no other package imports `lucide-react`
  directly (design.md §16.3).

## Must NOT import
document-model, canvas-controller, graphics-engine, file-engine,
history-engine (dependency-cruiser `ui-kit-stays-generic`). Components stay
presentational and generic.

## How to test
`pnpm exec vitest run --project jsdom packages/ui-kit`. Behaviour tests with
@testing-library/react; a11y via axe in Phase 5.

## Gotchas
- Tokens are the ONLY allowed hex definitions (`scripts/check-tokens.mjs`
  fails on hex elsewhere; ERR-007).
- Icon sizes are restricted to 16/18/20/24 (design.md §4); stroke 1.75.
- WCAG AA is script-verified (`scripts/check-contrast.mjs`): text-muted values
  were adjusted from design.md's draft (recorded in project.md §17).
