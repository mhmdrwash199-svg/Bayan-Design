/**
 * CameraController (entity.md glossary): maps world <-> screen coordinates.
 * Pure functions — viewport size is a parameter, never read from the DOM
 * (project.md §9.6). All conversions use branded points (ERR-009).
 */
import { MAX_ZOOM, MIN_ZOOM, type Camera, type ScreenPoint, type WorldPoint } from '@bayan/shared-types';

export interface Viewport {
  width: number;
  height: number;
}

export const DEFAULT_VIEWPORT: Viewport = { width: 1200, height: 800 };

/** World point currently at the viewport center. */
export function worldCenter(camera: Camera): WorldPoint {
  return { x: camera.x, y: camera.y } as WorldPoint;
}

/** screen = (world - camera) * zoom + viewport/2 */
export function worldToScreen(world: WorldPoint, camera: Camera, viewport: Viewport = DEFAULT_VIEWPORT): ScreenPoint {
  return {
    x: (world.x - camera.x) * camera.zoom + viewport.width / 2,
    y: (world.y - camera.y) * camera.zoom + viewport.height / 2,
  } as ScreenPoint;
}

/** world = (screen - viewport/2) / zoom + camera */
export function screenToWorld(screen: ScreenPoint, camera: Camera, viewport: Viewport = DEFAULT_VIEWPORT): WorldPoint {
  return {
    x: (screen.x - viewport.width / 2) / camera.zoom + camera.x,
    y: (screen.y - viewport.height / 2) / camera.zoom + camera.y,
  } as WorldPoint;
}

/** Clamp zoom into the entity.md §3.3 bounds [0.02, 64]. */
export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1;
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

/**
 * Zoom by a multiplicative factor keeping `anchorScreen` (usually the cursor)
 * fixed in world space — the zoom-to-cursor behaviour (design.md §12).
 */
export function zoomAt(camera: Camera, anchorScreen: ScreenPoint, factor: number, viewport: Viewport = DEFAULT_VIEWPORT): Camera {
  const before = screenToWorld(anchorScreen, camera, viewport);
  const zoom = clampZoom(camera.zoom * factor);
  if (zoom === camera.zoom) return camera; // clamped at a bound: no pan drift
  const moved: Camera = { ...camera, zoom };
  const after = screenToWorld(anchorScreen, moved, viewport);
  // pan so that the anchor's world point stays under the cursor
  return { ...moved, x: camera.x + (before.x - after.x), y: camera.y + (before.y - after.y) };
}

/** Pan the camera by a screen-space delta (drag-to-pan). */
export function panByScreen(camera: Camera, deltaScreen: { x: number; y: number }): Camera {
  return { ...camera, x: camera.x - deltaScreen.x / camera.zoom, y: camera.y - deltaScreen.y / camera.zoom };
}

/**
 * Compute a camera that fits `worldRect` inside the viewport with padding
 * (zoom-to-fit / Ctrl+0, design.md §13).
 */
export function fitToRect(
  worldRect: { x: number; y: number; width: number; height: number },
  viewport: Viewport = DEFAULT_VIEWPORT,
  padding = 40,
): Camera {
  const innerW = Math.max(1, viewport.width - padding * 2);
  const innerH = Math.max(1, viewport.height - padding * 2);
  const zoom = clampZoom(Math.min(innerW / Math.max(worldRect.width, 1e-6), innerH / Math.max(worldRect.height, 1e-6)));
  return {
    x: worldRect.x + worldRect.width / 2,
    y: worldRect.y + worldRect.height / 2,
    zoom,
  };
}

/**
 * Compute a camera centered on the given world rect at 100% zoom
 * (zoom-to-selection companion; caller may re-fit).
 */
export function centerOnRect(worldRect: { x: number; y: number; width: number; height: number }): Camera {
  return { x: worldRect.x + worldRect.width / 2, y: worldRect.y + worldRect.height / 2, zoom: 1 };
}
