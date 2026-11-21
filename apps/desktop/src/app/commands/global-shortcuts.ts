/**
 * Global keyboard shortcuts, driven entirely by the CommandRegistry (design.md
 * §13 single source). Letter shortcuts are suppressed while a text field or
 * contenteditable has focus (design.md §13 rule).
 */
import { commandRegistry } from './command-registry';

/** Normalize a KeyboardEvent into the registry's shortcut notation. */
export function eventToShortcut(e: KeyboardEvent): string | null {
  const key = e.key;
  if (key === 'Control' || key === 'Shift' || key === 'Alt' || key === 'Meta') return null;
  const ctrl = e.ctrlKey || e.metaKey;
  const shift = e.shiftKey;
  const k = key.length === 1 ? key.toLowerCase() : key;
  if (ctrl) {
    // Letter shortcuts in the registry are uppercase (design.md §13: Ctrl+Z);
    // match case-insensitively by normalizing letters to uppercase in combos.
    const comboKey = /^[a-z]$/i.test(k) ? k.toUpperCase() : k;
    return shift ? `Ctrl+Shift+${comboKey}` : `Ctrl+${comboKey}`;
  }
  return k;
}

export function isTextEntryTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  // The optional-typed read matters: jsdom leaves isContentEditable undefined
  // on some elements where the DOM spec (and TS types) promise a boolean.
  const editable = (target as { isContentEditable?: boolean }).isContentEditable;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || editable === true;
}

/** Install the global keydown listener. Returns a cleanup function. */
export function attachGlobalShortcuts(): () => void {
  const handler = (e: KeyboardEvent): void => {
    const shortcut = eventToShortcut(e);
    if (!shortcut) return;
    const cmd = commandRegistry.all().find((c) => c.shortcut === shortcut && !c.disabled);
    if (!cmd) return;
    // Single-letter shortcuts must not fire while typing (design.md §13).
    if (shortcut.length === 1 && isTextEntryTarget(e.target)) return;
    e.preventDefault();
    cmd.run();
  };
  window.addEventListener('keydown', handler);
  return () => window.removeEventListener('keydown', handler);
}
