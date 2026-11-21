/**
 * Snapping engine (project.md P2 additions — feature #6): grid snap, object
 * snap (edges/centers), angle snap at 15°/45°, smart-guide candidates.
 * Pure functions; threshold is screen px converted by the caller's zoom.
 */
import { approxEqual, type Camera, type ScreenPoint, type WorldPoint } from '@bayan/shared-types';
import { screenToWorld } from './camera';
import type { Viewport } from './camera';

/** Screen-px snap threshold (design.md §12 — constant, not world units). */
export const SNAP_THRESHOLD_PX = 6;
export const ANGLE_SNAP_DEGREES = 15;

export interface SnapGuide {
  /** World-space coordinate value on the snapped axis. */
  value: number;
  axis: 'x' | 'y';
  /** Description for smart-guide labels (design.md §12 distance pills). */
  label?: string;
}

export interface SnapResult {
  x: number;
  y: number;
  /** Guides that were applied (for rendering smart-guide lines). */
  appliedX?: SnapGuide;
  appliedY?: SnapGuide;
}

/** Grid snap: nearest grid multiple on both axes (normalizes -0 to 0). */
export function snapToGrid(point: WorldPoint, gridSize: number): SnapResult {
  const norm = (v: number): number => {
    const snapped = Math.round(v / gridSize) * gridSize;
    return snapped === 0 ? 0 : snapped;
  };
  return { x: norm(point.x), y: norm(point.y) };
}

/**
 * Object snap: find the closest guide within threshold on each axis.
 * `thresholdWorld = SNAP_THRESHOLD_PX / zoom` (screen-px constant -> world).
 */
export function snapToObject(
  point: WorldPoint,
  guides: SnapGuide[],
  zoom: number,
): SnapResult {
  const threshold = SNAP_THRESHOLD_PX / zoom;
  let x = point.x;
  let y = point.y;
  let appliedX: SnapGuide | undefined;
  let appliedY: SnapGuide | undefined;
  let bestDx = threshold;
  let bestDy = threshold;

  for (const guide of guides) {
    const delta = Math.abs(guide.value - (guide.axis === 'x' ? point.x : point.y));
    if (guide.axis === 'x' && delta <= bestDx) {
      bestDx = delta;
      x = guide.value;
      appliedX = guide;
    } else if (guide.axis === 'y' && delta <= bestDy) {
      bestDy = delta;
      y = guide.value;
      appliedY = guide;
    }
  }
  return { x, y, appliedX, appliedY };
}

/** Combined snap: object guides take priority; grid fills the remainder. */
export function snapPoint(point: WorldPoint, guides: SnapGuide[], zoom: number, gridSize?: number): SnapResult {
  const objectSnap = snapToObject(point, guides, zoom);
  if (gridSize === undefined) return objectSnap;
  const grid = snapToGrid({ x: objectSnap.x, y: objectSnap.y } as WorldPoint, gridSize);
  return {
    x: objectSnap.appliedX ? objectSnap.x : grid.x,
    y: objectSnap.appliedY ? objectSnap.y : grid.y,
    appliedX: objectSnap.appliedX,
    appliedY: objectSnap.appliedY,
  };
}

/**
 * Angle snap for rotation handles: rounds to the nearest multiple of 15°.
 * Snaps only when within threshold degrees of a multiple (free rotation
 * elsewhere, per design.md feature #6).
 */
export function snapAngle(degrees: number, thresholdDegrees = 3): number {
  const snapped = Math.round(degrees / ANGLE_SNAP_DEGREES) * ANGLE_SNAP_DEGREES;
  const normalized = ((degrees % 360) + 360) % 360;
  const snappedNormalized = ((snapped % 360) + 360) % 360;
  const delta = Math.min(Math.abs(normalized - snappedNormalized), 360 - Math.abs(normalized - snappedNormalized));
  return delta <= thresholdDegrees ? snapped : degrees;
}

/** Screen-px threshold expressed in world units for the current camera. */
export function snapThresholdWorld(camera: Camera, viewport: Viewport): number {
  void screenToWorld({ x: 0, y: 0 } as ScreenPoint, camera, viewport);
  return SNAP_THRESHOLD_PX / camera.zoom;
}

/** True when two world values are within the world threshold (helper for guides). */
export function withinSnapDelta(a: number, b: number, zoom: number): boolean {
  return Math.abs(a - b) <= SNAP_THRESHOLD_PX / zoom || approxEqual(a, b);
}

/**
 * Collect snap guides for a rect (edges + center) in world space — the caller
 * unions these across all visible entities (feature #6 object snapping).
 */
export function rectSnapGuides(rect: { x: number; y: number; width: number; height: number }): SnapGuide[] {
  return [
    { axis: 'x', value: rect.x, label: 'start' },
    { axis: 'x', value: rect.x + rect.width / 2, label: 'center' },
    { axis: 'x', value: rect.x + rect.width, label: 'end' },
    { axis: 'y', value: rect.y, label: 'start' },
    { axis: 'y', value: rect.y + rect.height / 2, label: 'center' },
    { axis: 'y', value: rect.y + rect.height, label: 'end' },
  ];
}
