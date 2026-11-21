/**
 * Renderer contracts (ADR-002): the adapter boundary between document-model
 * and any rendering library. Swapping Fabric for another renderer touches only
 * the adapter implementation (project.md §2.1).
 */
import type { AnyCanvasEntity } from '@bayan/document-model';

/** Render target the app hands to the adapter (a real <canvas> element). */
export interface RenderTarget {
  canvas: HTMLCanvasElement;
  /** CSS size in px; the adapter scales by devicePixelRatio itself. */
  width: number;
  height: number;
}

/** One rendering operation derived from a document change. */
export type RenderOp =
  | { kind: 'add'; entityId: string; entity: AnyCanvasEntity }
  | { kind: 'update'; entityId: string; entity: AnyCanvasEntity; changed: readonly string[] }
  | { kind: 'remove'; entityId: string };

/** A set of ops produced by comparing document snapshots (pure, see render-diff.ts). */
export interface RenderDiff {
  ops: RenderOp[];
}

/** Disposable contract — every adapter/subscription returns a disposer (ERR-016). */
export type Disposer = () => void;

/**
 * IRendererAdapter: mirrors document-model state into a rendering library.
 * Implementations MUST NOT mutate the document and MUST release all resources
 * in dispose() (ERR-016 memory contract).
 */
export interface IRendererAdapter {
  /** Bind to a canvas and render the initial document state. */
  mount(target: RenderTarget): void;
  /** Apply a diff (from render-diff.ts) to the rendered scene. */
  applyDiff(diff: RenderDiff): void;
  /** Camera changed: re-sync viewport transform (world<->screen via canvas-controller). */
  setCamera(camera: { x: number; y: number; zoom: number }): void;
  /** Release everything: objects, listeners, caches (ERR-016). */
  dispose(): void;
}

/** Factory signature — apps/desktop calls this with the Fabric implementation. */
export type RendererAdapterFactory = (options: { background?: string }) => IRendererAdapter;
