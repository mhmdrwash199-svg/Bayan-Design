/**
 * CommandRegistry — single source for every user-facing command (ERR-017).
 * Menus, palette, toolbar and shortcuts all read from here; no inline handlers
 * for user commands (agent.md §10). Each command carries label/i18n key, icon,
 * optional shortcut and a run handler — the "no dead controls" E2E iterates it.
 */
import type { LucideIcon } from '@bayan/ui-kit';

export type CommandGroupId = 'tools' | 'actions' | 'settings' | 'help';

export interface Command {
  id: string;
  /** i18n key under app.toolbar.tools / a flat label key. */
  labelKey: string;
  icon: LucideIcon;
  shortcut?: string;
  group: CommandGroupId;
  /** Execute the command. Must never be undefined (dead-control guard). */
  run: () => void;
  /**
   * True while the command has no real implementation yet (e.g. undo before the
   * history-engine lands). Disabled commands are excluded from shortcuts and
   * the palette, and render disabled in menus — never as dead clickable controls.
   */
  disabled?: boolean;
}

type Listener = () => void;

/**
 * Registry container. Commands are registered once at app bootstrap and read
 * by consumers; `get` and `all` throw if asked for an unknown id (fail fast).
 */
export class CommandRegistry {
  private readonly commands = new Map<string, Command>();
  private readonly listeners = new Set<Listener>();

  register(command: Command): void {
    if (this.commands.has(command.id)) {
      throw new Error(`Command "${command.id}" registered twice — CommandRegistry must stay single-source (ERR-017).`);
    }
    this.commands.set(command.id, command);
    this.notify();
  }

  registerAll(commands: Command[]): void {
    for (const c of commands) this.register(c);
  }

  get(id: string): Command {
    const cmd = this.commands.get(id);
    if (!cmd) throw new Error(`Unknown command "${id}"`);
    return cmd;
  }

  /** Run by id; returns false when the command does not exist (logged by caller). */
  run(id: string): boolean {
    const cmd = this.commands.get(id);
    if (!cmd) return false;
    cmd.run();
    return true;
  }

  all(): Command[] {
    return [...this.commands.values()];
  }

  byGroup(group: CommandGroupId): Command[] {
    return this.all().filter((c) => c.group === group);
  }

  has(id: string): boolean {
    return this.commands.has(id);
  }

  /** Test-only: empty the registry between test cases (never call in app code). */
  clearForTests(): void {
    this.commands.clear();
  }

  /** Simple prefix/substring search for the palette (fuzzy search comes Phase 3). */
  search(query: string): Command[] {
    const q = query.trim().toLowerCase();
    if (q === '') return this.all();
    return this.all().filter((c) => c.id.toLowerCase().includes(q) || c.labelKey.toLowerCase().includes(q));
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    for (const l of this.listeners) l();
  }
}

/** App-wide singleton (registered in command-source.ts at bootstrap). */
export const commandRegistry = new CommandRegistry();
