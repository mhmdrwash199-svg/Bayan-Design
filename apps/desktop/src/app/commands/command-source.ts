import { commandRegistry } from './command-registry';
import { APP_COMMANDS, DOCUMENT_COMMANDS, HISTORY_COMMANDS, TOOL_COMMANDS, VIEW_COMMANDS } from './command-data';

/**
 * Registers every app command exactly once at bootstrap (ERR-017). Definitions
 * live in command-data.ts; this module is the single registration entry point.
 */
let registered = false;

/** Idempotent bootstrap registration. */
export function registerAppCommands(): void {
  if (registered) return;
  commandRegistry.registerAll([...TOOL_COMMANDS, ...VIEW_COMMANDS, ...HISTORY_COMMANDS, ...DOCUMENT_COMMANDS, ...APP_COMMANDS]);
  registered = true;
}

/** Test-visible reset (tests re-register with a fresh registry). */
export function resetCommandRegistration(): void {
  registered = false;
}
