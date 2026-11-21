# Recipe: Add a new tool

Example: add a `Measure` tool.

1. **design.md check.** Tools live in the 5 groups + navigation (§7.2). Confirm
   the group and keyboard shortcut (§13) — a new shortcut must not conflict
   (test in step 5 guards this).
2. **Tool definition** — `apps/desktop/src/features/toolbar/tool-definitions.ts`:
   add a `ToolDefinition` (id, labelKey, Lucide icon, shortcut, group,
   `groupDefault` if it becomes the flyout face).
3. **i18n labels** — `apps/desktop/src/i18n/en.json` and `ar.json` under
   `app.toolbar.tools.<id>`. No literals in components.
4. **Command registration** — happens automatically: `command-data.ts` maps
   every `TOOL_DEFINITIONS` entry to a `tool.<id>` command (ERR-017 single
   source; menus/palette/shortcuts pick it up with no extra wiring).
5. **Behaviour** — implement the tool state machine in
   `packages/canvas-controller` (pure) and mount interaction in
   `features/canvas-view` (Phase 2). A tool that only sets `activeTool` without
   canvas behaviour is a dead control — do not ship it partially.
6. **Tests** (all required):
   - `command-source.test.ts`: the no-dead-controls sweep now covers your tool
     automatically (unique shortcut, non-empty metadata).
   - Tool state machine unit tests in `canvas-controller`.
7. **Verify**: `pnpm verify` green.

Files touched: `tool-definitions.ts` → `i18n/*.json` → canvas-controller →
canvas-view → tests.
