import { beforeEach, describe, expect, it, vi } from 'vitest';
import { commandRegistry } from './command-registry';
import type { Command } from './command-registry';

function makeCommand(overrides: Partial<Command> = {}): Command {
  return {
    id: 'test.cmd',
    labelKey: 'app.settings.title',
    icon: vi.fn() as unknown as Command['icon'],
    group: 'actions',
    run: vi.fn(),
    ...overrides,
  };
}

describe('CommandRegistry (ERR-017 single source)', () => {
  beforeEach(() => {
    commandRegistry.clearForTests();
  });

  it('registers, retrieves and runs commands', () => {
    const cmd = makeCommand({ id: 'a.b' });
    commandRegistry.register(cmd);
    expect(commandRegistry.get('a.b')).toBe(cmd);
    expect(commandRegistry.run('a.b')).toBe(true);
    expect(cmd.run).toHaveBeenCalledOnce();
  });

  it('throws on duplicate registration', () => {
    commandRegistry.register(makeCommand({ id: 'dup.x' }));
    expect(() => commandRegistry.register(makeCommand({ id: 'dup.x' }))).toThrow(/registered twice/);
  });

  it('throws on unknown get and returns false on unknown run', () => {
    expect(() => commandRegistry.get('nope.no')).toThrow(/Unknown command/);
    expect(commandRegistry.run('nope.no')).toBe(false);
  });

  it('filters by group and searches by id/label', () => {
    commandRegistry.register(makeCommand({ id: 'g.one', group: 'settings' }));
    commandRegistry.register(makeCommand({ id: 'h.two', group: 'tools', labelKey: 'select' }));
    expect(commandRegistry.byGroup('settings').map((c) => c.id)).toContain('g.one');
    expect(commandRegistry.search('h.tw').map((c) => c.id)).toContain('h.two');
    expect(commandRegistry.search('select').map((c) => c.id)).toContain('h.two');
    expect(commandRegistry.search('').length).toBeGreaterThan(0);
  });

  it('notifies subscribers on registration', () => {
    const listener = vi.fn();
    const unsub = commandRegistry.subscribe(listener);
    commandRegistry.register(makeCommand({ id: 'sub.x' }));
    expect(listener).toHaveBeenCalled();
    unsub();
  });
});
