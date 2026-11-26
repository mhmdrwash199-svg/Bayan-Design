/**
 * Unit-space outlines for polygonal shape kinds (1.0 = full width/height).
 * Shared by the Fabric mapper and the SVG/PDF exporters so every surface draws
 * the same geometry (one concept, one home — project.md §9.1).
 */
import type { ShapeEntity } from './entities';

export interface UnitPoint {
  x: number;
  y: number;
}

/** Fixed outlines keyed by shapeKind (unit space, y grows downward). */
const FIXED_POLYGONS: Partial<Record<ShapeEntity['shapeKind'], UnitPoint[]>> = {
  diamond: [
    { x: 0.5, y: 0 },
    { x: 1, y: 0.5 },
    { x: 0.5, y: 1 },
    { x: 0, y: 0.5 },
  ],
  parallelogram: [
    { x: 0.22, y: 0 },
    { x: 1, y: 0 },
    { x: 0.78, y: 1 },
    { x: 0, y: 1 },
  ],
  trapezoid: [
    { x: 0.22, y: 0 },
    { x: 0.78, y: 0 },
    { x: 1, y: 1 },
    { x: 0, y: 1 },
  ],
  cross: [
    { x: 0.34, y: 0 },
    { x: 0.66, y: 0 },
    { x: 0.66, y: 0.34 },
    { x: 1, y: 0.34 },
    { x: 1, y: 0.66 },
    { x: 0.66, y: 0.66 },
    { x: 0.66, y: 1 },
    { x: 0.34, y: 1 },
    { x: 0.34, y: 0.66 },
    { x: 0, y: 0.66 },
    { x: 0, y: 0.34 },
    { x: 0.34, y: 0.34 },
  ],
  chevron: [
    { x: 0, y: 0 },
    { x: 0.72, y: 0 },
    { x: 1, y: 0.5 },
    { x: 0.72, y: 1 },
    { x: 0, y: 1 },
    { x: 0.28, y: 0.5 },
  ],
  'block-arrow': [
    { x: 0, y: 0.3 },
    { x: 0.58, y: 0.3 },
    { x: 0.58, y: 0.05 },
    { x: 1, y: 0.5 },
    { x: 0.58, y: 0.95 },
    { x: 0.58, y: 0.7 },
    { x: 0, y: 0.7 },
  ],
  document: [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 1, y: 0.84 },
    { x: 0.76, y: 1 },
    { x: 0.5, y: 0.84 },
    { x: 0.25, y: 1 },
    { x: 0, y: 0.84 },
  ],
  database: [
    ...arcPoints(0.12, 0.1, true),
    { x: 1, y: 0.88 },
    // the bottom rim is traced right-to-left so the outline never self-crosses
    ...arcPoints(0.88, 0.1, false).reverse(),
    { x: 0, y: 0.12 },
  ],
  cloud: [
    { x: 0.22, y: 0.86 },
    { x: 0.06, y: 0.74 },
    { x: 0.04, y: 0.56 },
    { x: 0.17, y: 0.44 },
    { x: 0.14, y: 0.28 },
    { x: 0.3, y: 0.18 },
    { x: 0.44, y: 0.22 },
    { x: 0.56, y: 0.08 },
    { x: 0.74, y: 0.14 },
    { x: 0.84, y: 0.28 },
    { x: 0.96, y: 0.4 },
    { x: 0.94, y: 0.58 },
    { x: 0.98, y: 0.74 },
    { x: 0.82, y: 0.86 },
    { x: 0.6, y: 0.9 },
    { x: 0.4, y: 0.92 },
  ],
  'speech-bubble': [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 1, y: 0.76 },
    { x: 0.46, y: 0.76 },
    { x: 0.3, y: 1 },
    { x: 0.3, y: 0.76 },
    { x: 0, y: 0.76 },
  ],
};

/**
 * Sample an ellipse arc across the full width (unit space). `top` arcs upward
 * from the centre line, `bottom` arcs downward — used for the database drum.
 */
function arcPoints(centerY: number, radiusY: number, top: boolean): UnitPoint[] {
  const points: UnitPoint[] = [];
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = t;
    const dy = radiusY * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2));
    points.push({ x, y: top ? centerY - dy : centerY + dy });
  }
  return points;
}

/** True when the shape kind is drawn from an explicit point outline. */
export function isPolygonalShape(kind: ShapeEntity['shapeKind']): boolean {
  return kind === 'polygon' || kind === 'star' || FIXED_POLYGONS[kind] !== undefined;
}

function regularPolygon(sides: number, radius: number): UnitPoint[] {
  const points: UnitPoint[] = [];
  for (let i = 0; i < sides; i++) {
    const angle = (i / sides) * 2 * Math.PI - Math.PI / 2;
    points.push({ x: 0.5 + radius * Math.cos(angle), y: 0.5 + radius * Math.sin(angle) });
  }
  return points;
}

function starPolygon(points: number, innerRadiusRatio: number): UnitPoint[] {
  const outline: UnitPoint[] = [];
  const inner = Math.max(0.02, innerRadiusRatio) * 0.5;
  for (let i = 0; i < points * 2; i++) {
    const angle = (i / (points * 2)) * 2 * Math.PI - Math.PI / 2;
    const radius = i % 2 === 0 ? 0.5 : inner;
    outline.push({ x: 0.5 + radius * Math.cos(angle), y: 0.5 + radius * Math.sin(angle) });
  }
  return outline;
}

/**
 * Outline of a polygonal shape in unit space. Non-polygonal kinds fall back to
 * the unit box so callers can treat every shape uniformly.
 */
export function polygonPointsFor(shape: ShapeEntity): UnitPoint[] {
  const fixed = FIXED_POLYGONS[shape.shapeKind];
  if (fixed) return fixed;
  const sides = Math.max(3, Math.round(shape.sides ?? 6));
  if (shape.shapeKind === 'star') return starPolygon(sides, shape.innerRadiusRatio ?? 0.5);
  return regularPolygon(sides, 0.5);
}
