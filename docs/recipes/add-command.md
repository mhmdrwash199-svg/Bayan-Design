# Recipe: Add a new command

Commands are user-facing actions (undo, dock toolbar, run export…). The
CommandRegistry is the single source (ERR-017): menus, palette and shortcuts all
read from it — **never add an inline handler for a user command**.

1. **Define** — `apps/desktop/src/app/commands/command-data.ts`: add a `Command`
   with `id` (dotted, namespaced), `labelKey` (i18n), `icon` (from `@bayan/ui-kit`
   re-exports), optional `shortcut`, `group`, and `run`.
2. **i18n** — add the label to `en.json` + `ar.json`.
3. **Surface it** — pick the surfaces that apply:
   - Menu: `features/menu-bar/menu-bar.tsx` → `<RegistryMenuItem commandId=… />`.
   - Quick actions: `features/menu-bar/menu-bar.tsx` `QuickActions`.
   - Status bar / other UI: call `commandRegistry.run('id')` from the button.
   The palette and shortcuts need no changes.
4. **Not implemented yet?** Set `disabled: true` (rendered disabled, excluded
   from shortcuts/palette) and note the phase in a comment — never a dead
   clickable control.
5. **Tests** (required):
   - `command-source.test.ts` covers: handler exists, metadata complete, unique
     shortcuts, disabled == documented pending set. If your command is
     intentionally disabled, update the pending-set list in that test with a
     phase reference.
   - A behaviour test for `run` (store effect or service call).
6. **Verify**: `pnpm verify` green.

Files touched: `command-data.ts` → `i18n/*.json` → UI surface → tests.
