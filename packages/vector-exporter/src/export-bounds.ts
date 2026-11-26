/**
 * Tight world-space bounds for page exports. Shared by SVG/page exports so a
 * document is never cropped to a fixed 1200x800 frame. Connectors and paths
 * contribute their route points (not just their transform boxes), rotations
 * contribute their rotated corners, and stroke width adds a small halo.
 */
import type { AnyCanvasEntity } from '@bayan/document-model';

export interface PageExportBounds {
  minX: number;
  minY: number;
  width: number;
  height: number;
}

const DEFAULT_PAGE = { minX: 0, minY: 0, width: 1200, height: 800 };

interface Point {
  x: number;
  y: number;
}

function rotatedCorners(entity: AnyCanvasEntity): Point[] {
  const { x, y, width, height, rotation } = entity.transform;
  if (!rotation) {
    return [
      { x, y },
      { x: x + width, y },
      { x: x + width, y: y + height },
      { x, y: y + height },
    ];
  }
  const cx = x + width / 2;
  const cy = y + height / 2;
  const radians = (rotation * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return [
    { x, y },
    { x: x + width, y },
    { x: x + width, y: y + height },
    { x, y: y + height },
  ].map((corner) => ({
    x: cx + (corner.x - cx) * cos - (corner.y - cy) * sin,
    y: cy + (corner.x - cx) * sin + (corner.y - cy) * cos,
  }));
}

function routePoints(entity: AnyCanvasEntity): Point[] {
  if (entity.type === 'connector') {
    return [entity.startPoint, entity.endPoint, ...entity.waypoints];
  }
  if (entity.type === 'path') return entity.points;
  return [];
}

/** Axis-aligned bounds covering every visible, drawable entity. */
export function pageExportBounds(entities: AnyCanvasEntity[], padding = 32): PageExportBounds {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const add = (point: Point): void => {
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  };
  for (const entity of entities) {
    if (!entity.visible) continue;
    const halo = Math.max(0, entity.style.stroke?.width ?? 0) / 2;
    for (const corner of rotatedCorners(entity)) {
      add({ x: corner.x - halo, y: corner.y - halo });
      add({ x: corner.x + halo, y: corner.y + halo });
    }
    for (const point of routePoints(entity)) {
      add({ x: point.x - halo, y: point.y - halo });
      add({ x: point.x + halo, y: point.y + halo });
    }
  }
  if (!Number.isFinite(minX)) {
    return {
      minX: DEFAULT_PAGE.minX - padding,
      minY: DEFAULT_PAGE.minY - padding,
      width: DEFAULT_PAGE.width + padding * 2,
      height: DEFAULT_PAGE.height + padding * 2,
    };
  }
  return {
    minX: minX - padding,
    minY: minY - padding,
    width: Math.max(1, maxX - minX + padding * 2),
    height: Math.max(1, maxY - minY + padding * 2),
  };
}
