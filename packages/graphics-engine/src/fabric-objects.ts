/**
 * Fabric object builders (ADR-006): one small function per entity type.
 * These import fabric — allowed ONLY inside graphics-engine (ERR-001).
 */
import { Rect, Circle, Ellipse, Triangle, Polygon, Line, Path, FabricText, Shadow as FabricShadow } from 'fabric';
import type { FabricObject } from 'fabric';
import type { AnyCanvasEntity, ShapeEntity, TextEntity, ConnectorEntity, FrameEntity, PathEntity } from '@bayan/document-model';
import { paintOptions, fabricClassForShape, rectRadius, polygonPoints, textOptions } from './entity-mapping';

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

/** Path -> first-segment Line placeholder; full Rough integration lands in P3.4. */
export function buildPath(entity: PathEntity): FabricObject {
  const common = commonPaint(entity);
  const paint = paintOptions(entity);
  const pts = entity.points.slice(0, 2).map((p) => [p.x, p.y]);
  const flat = pts.flat();
  const coords = (flat.length >= 4 ? flat : [0, 0, paint.width, paint.height]) as [number, number, number, number];
  return new Line(coords, common);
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
