/**
 * @bayan/shared-types — Branded IDs, AppResult/AppError, and common geometry/math types.
 * Single source of truth for cross-package primitives (agent.md §4.5).
 * What it must NOT contain: domain entities (those live in document-model),
 * rendering types, UI types. Pure types + pure helpers only, no DOM/Tauri imports.
 */

/** Time-ordered, collision-free local entity identifier (ADR-013: ULID-format string). */
declare const EntityIdBrand: unique symbol;
export type EntityId = string & { readonly [EntityIdBrand]: true };

/** Page-level identifier (branded EntityId). */
export type PageId = EntityId;
/** Layer-level identifier (branded EntityId). */
export type LayerId = EntityId;
/** Asset identifier (branded EntityId). */
export type AssetId = EntityId;

/** Screen-space pixel coordinate (never persisted — see entity.md §2). */
declare const ScreenBrand: unique symbol;
export type ScreenPoint = { readonly [ScreenBrand]: true; readonly x: number; readonly y: number };

/** World-space canvas coordinate (float64, persisted — see entity.md §2). */
declare const WorldBrand: unique symbol;
export type WorldPoint = { readonly [WorldBrand]: true; readonly x: number; readonly y: number };

/** Structured IPC error codes shared between Rust and TypeScript (ADR-014). */
export type AppErrorCode =
  | 'FileLoadError'
  | 'FileSaveError'
  | 'ValidationError'
  | 'AssetError'
  | 'DatabaseError'
  | 'ZipError'
  | 'ParseError'
  | 'InternalError';

/** Mirror of the Rust `AppError` enum (ADR-014): discriminated by `code`, optional `cause`/`context`. */
export interface AppError {
  readonly code: AppErrorCode;
  readonly message: string;
  readonly cause?: string;
  readonly context?: Record<string, string | number | boolean | null>;
}

/** Result type used at module/IPC boundaries instead of throwing (agent.md §11). */
export type AppResult<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: AppError };

/** Construction helper for AppResult success. */
export function ok<T>(value: T): AppResult<T> {
  return { ok: true, value };
}

/** Construction helper for AppResult failure. */
export function err<T = never>(error: AppError): AppResult<T> {
  return { ok: false, error };
}

/** Camera state mapping world <-> screen (entity.md §3.3 CanvasConfig.camera). */
export interface Camera {
  x: number;
  y: number;
  zoom: number;
}

export const MIN_ZOOM = 0.02;
export const MAX_ZOOM = 64.0;

/** Epsilon for float comparisons — never use `===` on floats (ERR-019). */
export const EPSILON = 1e-9;

/** Approximate float equality helper (ERR-019). */
export function approxEqual(a: number, b: number, epsilon = EPSILON): boolean {
  return Math.abs(a - b) <= epsilon;
}

/** Approximate point equality helper. */
export function approxPointEqual(a: WorldPoint | ScreenPoint, b: WorldPoint | ScreenPoint, epsilon = EPSILON): boolean {
  return approxEqual(a.x, b.x, epsilon) && approxEqual(a.y, b.y, epsilon);
}

export { createId, resetUlidState } from './ulid';
export type { UlidDeps } from './ulid';
