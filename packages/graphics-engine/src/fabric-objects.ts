/**
 * Fabric object builders (ADR-002): one small function per entity type.
 * These import fabric — allowed ONLY inside graphics-engine (ERR-001).
 * Shapes & paths use Rough.js vector drawables for Artist/Cartoonist presets
 * (ERR-002: non-destructive vector styling, never rasterized).
 */
import { Rect, Circle, Ellipse, Triangle, Polygon, Line, Path, Polyline, FabricText, Shadow as FabricShadow } from 'fabric';
import type { FabricObject } from 'fabric';
import type { Drawable } from 'roughjs/bin/core';
import type { AnyCanvasEntity, ShapeEntity, TextEntity, ConnectorEntity, FrameEntity, PathEntity, TableEntity } from '@bayan/document-model';
import { paintOptions, fabricClassForShape, rectRadius, polygonPoints, textOptions } from './entity-mapping';
import { isArchitectClean, StyleRenderer } from './style-renderer';

const sharedStyleRenderer = new StyleRenderer();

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

function roughDrawableForShape(entity: ShapeEntity, styleRenderer: StyleRenderer): Drawable | null {
  const paint = paintOptions(entity);
  const box = { x: paint.left, y: paint.top, w: Math.max(1, paint.width), h: Math.max(1, paint.height) };
  const kind = fabricClassForShape(entity);
  if (kind === 'Rect') return styleRenderer.drawableFor(entity, 'rectangle', box);
  if (kind === 'Circle' || kind === 'Ellipse') return styleRenderer.drawableFor(entity, 'ellipse', box);
  if (kind === 'Line') return styleRenderer.drawableFor(entity, 'line', box);
  if (kind === 'Triangle') {
    return styleRenderer.drawableForPath(
      entity,
      [
        { x: box.x + box.w / 2, y: box.y },
        { x: box.x + box.w, y: box.y + box.h },
        { x: box.x, y: box.y + box.h },
      ],
      true,
    );
  }
  if (kind === 'Polygon') {
    const pts = polygonPoints(entity).map((p) => ({ x: box.x + p.x * box.w, y: box.y + p.y * box.h }));
    return styleRenderer.drawableForPath(entity, pts, true);
  }
  return null;
}

/** Render a shape with Rough.js vector strokes when Artist/Cartoonist preset is active. */
function buildRoughShape(entity: ShapeEntity, styleRenderer: StyleRenderer): FabricObject[] | null {
  const drawable = roughDrawableForShape(entity, styleRenderer);
  if (!drawable) return null;
  const paint = paintOptions(entity);
  const common = commonPaint(entity);
  const strokeD = drawableOpsToSvgPath(drawable.sets, 'path');
  const fillD = drawableOpsToSvgPath(drawable.sets, 'fillSketch');
  const objects: FabricObject[] = [];
  if (paint.fill && entity.drawingStyle.fillStyle === 'solid') {
    const baseFill = buildCleanShape(entity);
    baseFill.set({ stroke: null, strokeWidth: 0 });
    objects.push(baseFill);
  } else if (fillD && paint.fill) {
    objects.push(new Path(fillD, { ...common, left: undefined, top: undefined, fill: undefined, stroke: paint.fill, strokeWidth: Math.max(1, paint.strokeWidth * 0.6) }));
  }
  if (strokeD) {
    objects.push(new Path(strokeD, { ...common, left: undefined, top: undefined, fill: undefined }));
  }
  return objects.length > 0 ? objects : null;
}

function buildCleanShape(entity: ShapeEntity): FabricObject {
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

/** Shape entity -> Fabric objects (clean in Architect mode, Rough.js vector in Artist/Cartoonist). */
export function buildShape(entity: ShapeEntity, styleRenderer: StyleRenderer = sharedStyleRenderer): FabricObject[] {
  if (!isArchitectClean(entity)) {
    const roughObjs = buildRoughShape(entity, styleRenderer);
    if (roughObjs) return roughObjs;
  }
  return [buildCleanShape(entity)];
}

/** Text entity -> FabricText (BiDi `direction`, ADR-010). */
export function buildText(entity: TextEntity): FabricObject[] {
  const paint = paintOptions(entity);
  const t = textOptions(entity);
  const textObj = new FabricText(t.text, {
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
    selectable: false,
    evented: false,
  });
  if (entity.variant !== 'sticky-note') return [textObj];
  const bg = new Rect({
    left: paint.left - 8,
    top: paint.top - 8,
    width: Math.max(140, paint.width),
    height: Math.max(100, paint.height),
    rx: 8,
    ry: 8,
    fill: entity.noteColor ?? paint.fill ?? '#F6E39C',
    stroke: paint.stroke,
    strokeWidth: paint.strokeWidth,
    opacity: paint.opacity,
    selectable: false,
    evented: false,
  });
  return [bg, textObj];
}

/** Connector -> Line + optional arrowhead triangle. */
export function buildConnector(entity: ConnectorEntity): FabricObject[] {
  const common = commonPaint(entity);
  const s = entity.startPoint;
  const e = entity.endPoint;
  const line = new Line([s.x, s.y, e.x, e.y] as [number, number, number, number], {
    ...common,
    left: Math.min(s.x, e.x),
    top: Math.min(s.y, e.y),
  });
  if (entity.endArrow.kind === 'none') return [line];
  const angleDeg = (Math.atan2(e.y - s.y, e.x - s.x) * 180) / Math.PI + 90;
  const head = new Triangle({
    left: e.x,
    top: e.y,
    width: 12,
    height: 14,
    angle: angleDeg,
    originX: 'center',
    originY: 'center',
    fill: (common.stroke as string | null) ?? '#C58A57',
    opacity: entity.style.opacity,
    selectable: false,
    evented: false,
  });
  return [line, head];
}

/** Frame -> dashed Rect container. */
export function buildFrame(entity: FrameEntity): FabricObject {
  return new Rect({ ...commonPaint(entity), fill: entity.backgroundColor ?? null, strokeDashArray: [6, 4], rx: 8, ry: 8 });
}

function buildTableRowCells(entity: TableEntity, rowIdx: number, left: number, y: number, stroke: string): FabricObject[] {
  const items: FabricObject[] = [];
  let x = left;
  for (let c = 0; c < entity.columns; c++) {
    const cw = entity.colWidths[c] ?? 120;
    const rawVal = entity.cells[`${rowIdx}:${c}`]?.value;
    const val = rawVal !== undefined && rawVal !== null ? String(rawVal) : '';
    if (val) {
      items.push(
        new FabricText(val, {
          left: x + 8,
          top: y + 7,
          fontSize: 13,
          fontWeight: rowIdx === 0 ? '600' : '400',
          fill: stroke,
          selectable: false,
          evented: false,
        }),
      );
    }
    x += cw;
  }
  return items;
}

/** Table entity -> vector grid + text cells (P4.4 Excel import). */
export function buildTable(entity: TableEntity): FabricObject[] {
  const paint = paintOptions(entity);
  const stroke = paint.stroke ?? '#8A9096';
  const items: FabricObject[] = [
    new Rect({
      left: paint.left,
      top: paint.top,
      width: paint.width,
      height: paint.height,
      fill: paint.fill ?? 'transparent',
      stroke,
      strokeWidth: Math.max(1, paint.strokeWidth),
      selectable: false,
      evented: false,
    }),
  ];
  let y = paint.top;
  for (let r = 0; r < entity.rows; r++) {
    if (r > 0) {
      items.push(new Line([paint.left, y, paint.left + paint.width, y], { stroke, strokeWidth: 1, selectable: false, evented: false }));
    }
    items.push(...buildTableRowCells(entity, r, paint.left, y, stroke));
    y += entity.rowHeights[r] ?? 32;
  }
  let x = paint.left;
  for (let c = 0; c < entity.columns; c++) {
    if (c > 0) {
      items.push(new Line([x, paint.top, x, paint.top + paint.height], { stroke, strokeWidth: 1, selectable: false, evented: false }));
    }
    x += entity.colWidths[c] ?? 120;
  }
  return items;
}

/** Path -> vector stroke (clean polylines in Architect, Rough.js vector in Artist/Cartoonist). */
export function buildPath(entity: PathEntity, styleRenderer: StyleRenderer = sharedStyleRenderer): FabricObject {
  const common = commonPaint(entity);
  const points = entity.points.map((p) => ({ x: p.x, y: p.y }));
  if (points.length < 2) {
    return new Circle({ ...common, left: points[0]?.x ?? 0, top: points[0]?.y ?? 0, radius: 1 });
  }
  if (isArchitectClean(entity)) {
    return new Polyline(points, { ...common, fill: undefined });
  }
  const drawable = styleRenderer.drawableForPath(entity, points, entity.closed);
  const d = drawableOpsToSvgPath(drawable.sets, 'path');
  return new Path(d, { ...common, fill: undefined });
}

/** Convert rough OpSets to an SVG path d-string (vector, never rasterized). */
export function drawableOpsToSvgPath(
  sets: Array<{ type: string; ops: Array<{ op: string; data: number[] }> }>,
  filterType: 'path' | 'fillSketch' = 'path',
): string {
  const parts: string[] = [];
  for (const set of sets) {
    if (set.type !== filterType) continue;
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

/** Map any drawable entity to one or more Fabric primitives. */
export function toFabricObjects(entity: AnyCanvasEntity): FabricObject[] {
  switch (entity.type) {
    case 'shape':
      return buildShape(entity);
    case 'text':
      return buildText(entity);
    case 'connector':
      return buildConnector(entity);
    case 'frame':
      return [buildFrame(entity)];
    case 'path':
      return [buildPath(entity)];
    case 'table':
      return buildTable(entity);
    default:
      return [];
  }
}
