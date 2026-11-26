/**
 * Bridge to the mounted Fabric adapter. The canvas hook owns the adapter
 * lifecycle; export services read it here instead of scraping the DOM.
 */
import type { IRendererAdapter } from '@bayan/graphics-engine';

let active: IRendererAdapter | null = null;

export function registerRenderer(adapter: IRendererAdapter): void {
  active = adapter;
}

export function unregisterRenderer(adapter: IRendererAdapter): void {
  if (active === adapter) active = null;
}

/** Null until the canvas mounts (or after a resize remount). */
export function getActiveRenderer(): IRendererAdapter | null {
  return active;
}
