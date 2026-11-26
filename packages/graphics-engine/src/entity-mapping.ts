/**
 * Pure entity -> renderer-options mapping (ADR-002): the document-model data
 * drives every visual property; nothing here imports fabric (only shapes the
 * plain-object options the Fabric adapter consumes). Testable in Node.
 */
import { polygonPointsFor } from '@bayan/document-model';
import type { AnyCanvasEntity, ShapeEntity, TextEntity, ConnectorEntity } from '@bayan/document-model';

/** Generic painted-object options shared by all mapped objects. */
export interface PaintedOptions {
  left: number;
  top: number;
  width: number;
  height: number;
  angle: number;
  scaleX: number;
  scaleY: number;
  flipX: boolean;
  flipY: boolean;
  visible: boolean;
  opacity: number;
  selectOnScene?: boolean;
  fill: string | null;
  stroke: string | null;
  strokeWidth: number;
  strokeDashArray: number[] | null;
  strokeLineJoin: 'miter' | 'round' | 'bevel';
  strokeLineCap: 'butt' | 'round' | 'square';
  strokeUniform: boolean;
  shadow: { color: string; blur: number; offsetX: number; offsetY: number } | null;
}

/** Stroke-related options (join fallback is only hit for stroke-less shapes). */
function strokePaint(
  stroke: AnyCanvasEntity['style']['stroke'],
): Pick<PaintedOptions, 'stroke' | 'strokeWidth' | 'strokeDashArray' | 'strokeLineJoin' | 'strokeLineCap'> {
  if (!stroke) {
    return { stroke: null, strokeWidth: 0, strokeDashArray: null, strokeLineJoin: 'round', strokeLineCap: 'round' };
  }
  return {
    stroke: stroke.color,
    strokeWidth: stroke.width,
    strokeDashArray: stroke.dashArray ?? null,
    strokeLineJoin: stroke.lineJoin,
    strokeLineCap: stroke.lineCap,
  };
}

/** Paint/transform options derived from BaseCanvasEntity fields. */
export function paintOptions(entity: AnyCanvasEntity): PaintedOptions {
  const t = entity.transform;
  const style = entity.style;
  return {
    left: t.x,
    top: t.y,
    width: t.width,
    height: t.height,
    angle: t.rotation,
    scaleX: t.scaleX,
    scaleY: t.scaleY,
    flipX: t.scaleX < 0,
    flipY: t.scaleY < 0,
    visible: entity.visible,
    opacity: style.opacity,
    fill: style.fill?.kind === 'solid' ? style.fill.color : null,
    ...strokePaint(style.stroke),
    strokeUniform: true,
    shadow: style.shadow ?? null,
  };
}

/** Fabric shape-class name for a ShapeEntity (adapter instantiates from this). */
export function fabricClassForShape(shape: ShapeEntity): 'Rect' | 'Circle' | 'Ellipse' | 'Triangle' | 'Polygon' | 'Line' | 'Path' {
  const kind = shape.shapeKind;
  const byKind: Record<typeof kind, 'Rect' | 'Circle' | 'Ellipse' | 'Triangle' | 'Polygon' | 'Line' | 'Path'> = {
    rect: 'Rect',
    'rounded-rect': 'Rect',
    square: 'Rect',
    circle: 'Circle',
    ellipse: 'Ellipse',
    triangle: 'Triangle',
    polygon: 'Polygon',
    star: 'Polygon',
    diamond: 'Polygon',
    line: 'Line',
    custom: 'Path',
    parallelogram: 'Polygon',
    trapezoid: 'Polygon',
    cross: 'Polygon',
    chevron: 'Polygon',
    'block-arrow': 'Polygon',
    'speech-bubble': 'Polygon',
    document: 'Polygon',
    database: 'Polygon',
    cloud: 'Polygon',
  };
  return byKind[kind];
}

/**
 * rx for rectangles: rounded-rect always rounds; rect/square round only when
 * set. Clamped to half the short side so any larger value renders a full pill
 * instead of overflowing Fabric's rectangle corner maths.
 */
export function rectRadius(shape: ShapeEntity): number | undefined {
  let raw: number | undefined;
  if (shape.shapeKind === 'rounded-rect') raw = shape.cornerRadius ?? 8;
  else if (shape.shapeKind === 'rect' || shape.shapeKind === 'square') raw = shape.cornerRadius;
  if (raw === undefined) return undefined;
  const limit = Math.min(shape.transform.width, shape.transform.height) / 2;
  return Math.max(0, Math.min(raw, limit));
}

/** Polygon outline (unit space, scaled by w/h) — geometry lives in document-model. */
export function polygonPoints(shape: ShapeEntity): Array<{ x: number; y: number }> {
  return polygonPointsFor(shape);
}

/** Text options (fonts/direction — BiDi via `direction`, ADR-010). */
export function textOptions(entity: TextEntity): {
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: string;
  lineHeight: number;
  textAlign: 'left' | 'center' | 'right' | 'justify';
  direction: 'ltr' | 'rtl';
  fill: string;
} {
  return {
    text: entity.content,
    fontFamily: entity.fontFamily,
    fontSize: entity.fontSize,
    fontWeight: String(entity.fontWeight),
    lineHeight: entity.lineHeight,
    textAlign: entity.textAlign === 'start' ? 'left' : entity.textAlign === 'end' ? 'right' : entity.textAlign,
    direction: entity.direction === 'rtl' ? 'rtl' : 'ltr',
    fill: entity.style.fill?.kind === 'solid' ? entity.style.fill.color : '#242629',
  };
}

/** Straight-connector endpoints (elbow/orthogonal routing lives in canvas-controller, P3.3). */
export function connectorEndpoints(entity: ConnectorEntity): { x1: number; y1: number; x2: number; y2: number } {
  return { x1: entity.startPoint.x, y1: entity.startPoint.y, x2: entity.endPoint.x, y2: entity.endPoint.y };
}

/** Whether an entity type maps to a drawable scene object (asset-backed render later). */
export function isDrawableEntity(entity: AnyCanvasEntity): boolean {
  return (
    entity.type === 'shape' ||
    entity.type === 'path' ||
    entity.type === 'text' ||
    entity.type === 'connector' ||
    entity.type === 'frame' ||
    entity.type === 'table'
  );
}
