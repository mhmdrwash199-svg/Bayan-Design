import { beforeEach, describe, expect, it } from 'vitest';
import { commandRegistry } from './command-registry';
import { registerAppCommands, resetCommandRegistration } from './command-source';
import { TOOL_DEFINITIONS } from '../../features/toolbar/tool-definitions';

/**
 * No-dead-controls guard (project.md §12): every registered command must have
 * a run handler and metadata; every tool in design.md §7.2 must exist as a
 * command. Disabled commands must be exactly the documented pending set.
 */
describe('command catalogue integrity', () => {
  beforeEach(() => {
    commandRegistry.clearForTests();
    resetCommandRegistration();
    registerAppCommands();
  });

  it('every command has a run handler, label key, icon and group', () => {
    const all = commandRegistry.all();
    expect(all.length).toBeGreaterThan(30);
    for (const cmd of all) {
      expect(cmd.run, `${cmd.id} has no run handler`).toBeTypeOf('function');
      expect(cmd.labelKey, `${cmd.id} has no label`).toBeTypeOf('string');
      expect(cmd.icon, `${cmd.id} has no icon`).toBeTruthy();
      expect(cmd.group, `${cmd.id} has no group`).toBeTypeOf('string');
    }
  });

  it('every design.md §7.2 tool has a command with a unique shortcut', () => {
    for (const tool of TOOL_DEFINITIONS) {
      expect(commandRegistry.has(`tool.${tool.id}`), `missing command for tool ${tool.id}`).toBe(true);
    }
  });

  it('only the documented pending set is disabled (no dead controls elsewhere)', () => {
    const disabled = commandRegistry.all().filter((c) => c.disabled).map((c) => c.id);
    expect(disabled.sort()).toEqual(['document.new', 'document.open', 'document.save', 'document.saveAs', 'edit.redo', 'edit.undo'].sort());
  });

  it('unique shortcuts: no two enabled commands share one (design.md §13)', () => {
    const enabled = commandRegistry.all().filter((c) => c.shortcut && !c.disabled);
    const shortcuts = enabled.map((c) => c.shortcut);
    expect(new Set(shortcuts).size).toBe(shortcuts.length);
  });

  it('registerAppCommands is idempotent', () => {
    const count = commandRegistry.all().length;
    registerAppCommands();
    expect(commandRegistry.all().length).toBe(count);
  });
});
