/**
 * Pure entity -> renderer-options mapping (ADR-002): the document-model data
 * drives every visual property; nothing here imports fabric (only shapes the
 * plain-object options the Fabric adapter consumes). Testable in Node.
 */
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
  strokeUniform: boolean;
  shadow: { color: string; blur: number; offsetX: number; offsetY: number } | null;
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
    stroke: style.stroke?.color ?? null,
    strokeWidth: style.stroke?.width ?? 0,
    strokeDashArray: style.stroke?.dashArray ?? null,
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
  };
  return byKind[kind];
}

/** rx for rounded rect (cornerRadius), undefined otherwise. */
export function rectRadius(shape: ShapeEntity): number | undefined {
  return shape.shapeKind === 'rounded-rect' ? (shape.cornerRadius ?? 8) : undefined;
}

/** Polygon points for polygon/star/diamond kinds (unit-space, scaled by w/h). */
export function polygonPoints(shape: ShapeEntity): Array<{ x: number; y: number }> {
  const sides = shape.shapeKind === 'star' ? (shape.sides ?? 5) : (shape.sides ?? 6);
  const points: Array<{ x: number; y: number }> = [];
  if (shape.shapeKind === 'diamond') {
    return [
      { x: 0.5, y: 0 },
      { x: 1, y: 0.5 },
      { x: 0.5, y: 1 },
      { x: 0, y: 0.5 },
    ];
  }
  for (let i = 0; i < sides; i++) {
    const angle = (i / sides) * 2 * Math.PI - Math.PI / 2;
    const radius = shape.shapeKind === 'star' && i % 2 === 1 ? (shape.innerRadiusRatio ?? 0.5) / 2 : 0.5;
    points.push({ x: 0.5 + radius * Math.cos(angle), y: 0.5 + radius * Math.sin(angle) });
  }
  return points;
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
