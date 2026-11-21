/**
 * Minimal structured logger (agent.md §11: levelled, no user content, errors
 * logged once at the boundary that handles them). In-app file logging with
 * rotation lands with the tracing file sink (project.md §14 Phase 1 additions).
 */
/* eslint-disable no-console, no-restricted-syntax -- this file is the single sanctioned console wrapper (eslint.config.mjs) */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LEVEL_ORDER: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };

function enabled(level: LogLevel): boolean {
  const configured = String(import.meta.env['VITE_LOG_LEVEL'] ?? '');
  const min = (LEVEL_ORDER as Record<string, number | undefined>)[configured] ?? LEVEL_ORDER.info;
  return LEVEL_ORDER[level] >= min;
}

function emit(level: LogLevel, scope: string, message: string, data?: unknown): void {
  if (!enabled(level)) return;
  const line = `[${scope}] ${message}`;
  if (level === 'error') console.error(line, data ?? '');
  else if (level === 'warn') console.warn(line, data ?? '');
  else console.info(line, data ?? '');
}

export function createLogger(scope: string) {
  return {
    debug: (message: string, data?: unknown) => emit('debug', scope, message, data),
    info: (message: string, data?: unknown) => emit('info', scope, message, data),
    warn: (message: string, data?: unknown) => emit('warn', scope, message, data),
    error: (message: string, data?: unknown) => emit('error', scope, message, data),
  };
}

export const logger = createLogger('app');
