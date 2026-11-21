/**
 * Fabric object builders (ADR-006): one small function per entity type.
 * These import fabric — allowed ONLY inside graphics-engine (ERR-001).
 */
import { Rect, Circle, Ellipse, Triangle, Polygon, Line, Path, Polyline, FabricText, Shadow as FabricShadow } from 'fabric';
import type { FabricObject } from 'fabric';
import type { AnyCanvasEntity, ShapeEntity, TextEntity, ConnectorEntity, FrameEntity, PathEntity } from '@bayan/document-model';
import { paintOptions, fabricClassForShape, rectRadius, polygonPoints, textOptions } from './entity-mapping';
import { isArchitectClean } from './style-renderer';
import { StyleRenderer } from './style-renderer';

function commonPaint(entity: AnyCanvasEntity): Record<string, unknown> {
  const paint = paintOptions(entity);
  return {
    ...paint,
    selectable: false,
    evented: false,
    shadow: paint.shadow
      ? new FabricShadow({ color: paint.shadow.color, blur: paint.shadow.blur, offsetX: paint.shadow.offsetX, offsetY: paint.shadow.offsetY })
      : undefined,
  };
}

/** Shape entity -> Fabric object (class chosen by fabricClassForShape). */
export function buildShape(entity: ShapeEntity): FabricObject {
  const common = commonPaint(entity);
  const paint = paintOptions(entity);
  switch (fabricClassForShape(entity)) {
    case 'Rect':
      return new Rect({ ...common, rx: rectRadius(entity), ry: rectRadius(entity) });
    case 'Circle':
      return new Circle({ ...common, radius: Math.min(paint.width, paint.height) / 2 });
    case 'Ellipse':
      return new Ellipse({ ...common, rx: paint.width / 2, ry: paint.height / 2 });
    case 'Triangle':
      return new Triangle(common);
    case 'Polygon': {
      const pts = polygonPoints(entity).map((p) => ({ x: p.x * paint.width, y: p.y * paint.height }));
      return new Polygon(pts, common);
    }
    case 'Line':
      return new Line([0, 0, paint.width, paint.height] as [number, number, number, number], common);
    case 'Path':
      return entity.customPathData ? new Path(entity.customPathData, common) : new Rect(common);
  }
}

/** Text entity -> FabricText (BiDi `direction`, ADR-010). */
export function buildText(entity: TextEntity): FabricObject {
  const paint = paintOptions(entity);
  const t = textOptions(entity);
  return new FabricText(t.text, {
    left: paint.left,
    top: paint.top,
    fontFamily: t.fontFamily,
    fontSize: t.fontSize,
    fontWeight: t.fontWeight,
    lineHeight: t.lineHeight,
    textAlign: t.textAlign,
    direction: t.direction,
    fill: t.fill,
    opacity: paint.opacity,
    angle: paint.angle,
  });
}

/** Connector -> straight Fabric Line (elbow/orthogonal routing lands in P3.3). */
export function buildConnector(entity: ConnectorEntity): FabricObject {
  const common = commonPaint(entity);
  const s = entity.startPoint;
  const e = entity.endPoint;
  return new Line([s.x, s.y, e.x, e.y] as [number, number, number, number], {
    ...common,
    left: Math.min(s.x, e.x),
    top: Math.min(s.y, e.y),
  });
}

/** Frame -> dashed Rect container. */
export function buildFrame(entity: FrameEntity): FabricObject {
  return new Rect({ ...commonPaint(entity), fill: entity.backgroundColor ?? null, strokeDashArray: [4, 4] });
}

/**
 * Path -> vector stroke. Architect preset renders clean polylines;
 * Artist/Cartoonist render Rough.js drawables (vector, never rasterized —
 * ERR-002) via the shared StyleRenderer cache keyed by (id, geometry, style).
 */
export function buildPath(entity: PathEntity, styleRenderer?: StyleRenderer): FabricObject {
  const common = commonPaint(entity);
  const points = entity.points.map((p) => ({ x: p.x, y: p.y }));
  if (points.length < 2) {
    return new Circle({ ...common, left: points[0]?.x ?? 0, top: points[0]?.y ?? 0, radius: 1 });
  }
  if (isArchitectClean(entity)) {
    const coords = points.map((p) => ({ x: p.x, y: p.y }));
    return new Polyline(coords, { ...common, fill: undefined });
  }
  const renderer = styleRenderer ?? new StyleRenderer();
  const drawable = renderer.drawableForPath(entity, points, entity.closed);
  const d = drawableOpsToSvgPath(drawable.sets);
  return new Path(d, { ...common, fill: undefined });
}

/** Convert rough OpSets to an SVG path d-string (vector, never rasterized). */
export function drawableOpsToSvgPath(sets: Array<{ type: string; ops: Array<{ op: string; data: number[] }> }>): string {
  const parts: string[] = [];
  for (const set of sets) {
    if (set.type !== 'path') continue;
    const segments: string[] = [];
    for (const op of set.ops) {
      const segment = opToSegment(op);
      if (segment !== '') segments.push(segment);
    }
    if (segments.length > 0) parts.push(segments.join(' '));
  }
  return parts.join(' ');
}

function opToSegment(op: { op: string; data: number[] }): string {
  // rough.js always emits complete data arrays per op type — tuple casts keep
  // the arithmetic branch-free (noUncheckedIndexedAccess otherwise adds ?? here).
  if (op.op === 'move') {
    const [x, y] = op.data as unknown as [number, number];
    return `M${x} ${y}`;
  }
  if (op.op === 'lineTo') {
    const [x, y] = op.data as unknown as [number, number];
    return `L${x} ${y}`;
  }
  if (op.op !== 'bcurveTo') return '';
  const [x1, y1, x2, y2, x, y] = op.data as unknown as [number, number, number, number, number, number];
  return `C${x1} ${y1} ${x2} ${y2} ${x} ${y}`;
}

/** Map any drawable entity to a Fabric object; null for asset-backed types (P4). */
export function toFabricObject(entity: AnyCanvasEntity): FabricObject | null {
  switch (entity.type) {
    case 'shape':
      return buildShape(entity);
    case 'text':
      return buildText(entity);
    case 'connector':
      return buildConnector(entity);
    case 'frame':
      return buildFrame(entity);
    case 'path':
      return buildPath(entity);
    default:
      return null; // image / pdf-page / spreadsheet / table render via P4 pipelines
  }
}
