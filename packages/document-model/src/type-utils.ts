/**
 * Minimal utility types used across the package.
 * (Kept separate to avoid importing type-only helpers from Zod internals.)
 */
export type Omit<T, K extends keyof T> = T extends unknown ? globalThis.Omit<T, K> : never;
