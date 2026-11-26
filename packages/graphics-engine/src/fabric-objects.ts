/**
 * Fabric object builders (ADR-002): one small function per entity type.
 * These import fabric — allowed ONLY inside graphics-engine (ERR-001).
 * Shapes & paths use Rough.js vector drawables for Artist/Cartoonist presets
 * (ERR-002: non-destructive vector styling, never rasterized).
 */
import { Rect, Circle, Ellipse, Triangle, Polygon, Line, Path, FabricText, Textbox } from 'fabric';
import type { FabricObject } from 'fabric';
import type { Drawable } from 'roughjs/bin/core';
import type { AnyCanvasEntity, ShapeEntity, TextEntity, FrameEntity, PathEntity } from '@bayan/document-model';
import { paintOptions, fabricClassForShape, rectRadius, polygonPoints, textOptions } from './entity-mapping';
import { isArchitectClean, StyleRenderer } from './style-renderer';
import { buildConnector, buildTable, commonPaint, drawableOpsToSvgPath } from './fabric-connectors-tables';
import { brushRibbonPathData, jitterPathPoints, polylinePathData, smoothPathData } from './path-geometry';

export { commonPaint, drawableOpsToSvgPath };

const sharedStyleRenderer = new StyleRenderer();

function roughDrawableForShape(entity: ShapeEntity, styleRenderer: StyleRenderer): Drawable | null {
  const paint = paintOptions(entity);
  const box = { x: paint.left, y: paint.top, w: Math.max(1, paint.width), h: Math.max(1, paint.height) };
  const kind = fabricClassForShape(entity);
  if (kind === 'Rect') {
    const radius = rectRadius(entity) ?? 0;
    return radius > 0
      ? styleRenderer.drawableForRoundedRect(entity, box, radius)
      : styleRenderer.drawableFor(entity, 'rectangle', box);
  }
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

/**
 * Text entity -> Textbox (BiDi `direction`, ADR-010). Wrapping to the entity
 * width is what keeps the drawn glyphs inside the selection frame — a plain
 * FabricText ignores the transform box and made the selection look broken.
 */
export function buildText(entity: TextEntity): FabricObject[] {
  const paint = paintOptions(entity);
  const t = textOptions(entity);
  const textObj = new Textbox(t.text, {
    left: paint.left,
    top: paint.top,
    width: Math.max(24, paint.width),
    fontFamily: t.fontFamily,
    fontSize: t.fontSize,
    fontWeight: t.fontWeight,
    lineHeight: t.lineHeight,
    textAlign: t.textAlign,
    direction: t.direction,
    fill: t.fill,
    opacity: paint.opacity,
    angle: paint.angle,
    splitByGrapheme: false,
    selectable: false,
    evented: false,
  });
  if (entity.variant !== 'sticky-note') return [textObj];
  const bg = new Rect({
    left: paint.left - 8,
    top: paint.top - 8,
    width: Math.max(140, paint.width),
    height: Math.max(100, paint.height),
    rx: 10,
    ry: 10,
    fill: entity.noteColor ?? paint.fill ?? '#F6E39C',
    stroke: paint.stroke,
    strokeWidth: paint.strokeWidth,
    opacity: paint.opacity,
    selectable: false,
    evented: false,
  });
  return [bg, textObj];
}

/** Frame -> dashed Rect container + title badge. */
export function buildFrame(entity: FrameEntity): FabricObject[] {
  const paint = paintOptions(entity);
  const box = new Rect({ ...commonPaint(entity), fill: entity.backgroundColor ?? null, strokeDashArray: [6, 4], rx: 10, ry: 10 });
  const label = new FabricText(entity.title || 'Frame', {
    left: paint.left + 8,
    top: paint.top - 22,
    fontSize: 13,
    fontWeight: '600',
    fill: paint.stroke ?? '#C58A57',
    opacity: paint.opacity,
    selectable: false,
    evented: false,
  });
  return [box, label];
}

/** Tool-specific centreline: pen is sharp, pencil jittered, ink smoothed. */
function pathDataForTool(entity: PathEntity, points: Array<{ x: number; y: number }>): string {
  if (entity.tool === 'pen') return polylinePathData(points, entity.closed);
  if (entity.tool === 'pencil') {
    const amplitude = Math.max(0.5, (entity.style.stroke?.width ?? 2) * 0.22);
    const jittered = jitterPathPoints(points, entity.drawingStyle.seed, amplitude);
    return smoothPathData(jittered, 0.2, entity.closed);
  }
  return smoothPathData(points, Math.max(0.35, entity.smoothing), entity.closed);
}

/** Brush mark: a tapered, filled vector ribbon (no stroke). */
function buildBrushPath(
  entity: PathEntity,
  points: Array<{ x: number; y: number }>,
  common: Record<string, unknown>,
): FabricObject {
  const paint = paintOptions(entity);
  const ribbon = brushRibbonPathData(points, Math.max(1.5, paint.strokeWidth), entity.smoothing);
  return new Path(ribbon, {
    ...common,
    left: undefined,
    top: undefined,
    fill: paint.stroke ?? undefined,
    stroke: null,
    strokeWidth: 0,
  });
}

/** Rough.js recreation of the smooth ink path (Artist/Cartoonist presets). */
function roughInkPath(
  entity: PathEntity,
  styleRenderer: StyleRenderer,
  d: string,
): Path | null {
  const drawable = styleRenderer.drawableForSvgPath(entity, d);
  const roughD = drawableOpsToSvgPath(drawable.sets, 'path');
  return roughD ? new Path(roughD, { ...commonPaint(entity), left: undefined, top: undefined, fill: undefined }) : null;
}

/** Per-tool line decoration: technical miter for pen, flat cap for marker. */
function lineDecoration(tool: PathEntity['tool']): Record<string, unknown> {
  if (tool === 'pen') return { strokeLineJoin: 'miter' };
  if (tool === 'highlighter') return { strokeLineCap: 'butt' };
  return {};
}

/** A single click (no segment yet) still shows a tiny dot. */
function singlePointPath(point: { x: number; y: number } | undefined, common: Record<string, unknown>): FabricObject {
  return new Circle({ ...common, left: point?.x ?? 0, top: point?.y ?? 0, radius: 1 });
}

/**
 * Path -> vector stroke. Every tool has its own geometry: pen = technical
 * polyline, pencil = dry jitter, freehand = smooth ink (Rough.js when the
 * drawing style is Artist/Cartoonist), brush = tapered filled ribbon,
 * highlighter = wide translucent flat-capped marker.
 */
export function buildPath(entity: PathEntity, styleRenderer: StyleRenderer = sharedStyleRenderer): FabricObject {
  const common = commonPaint(entity);
  const points = entity.points.map((p) => ({ x: p.x, y: p.y }));
  if (points.length < 2) return singlePointPath(points[0], common);
  if (entity.tool === 'brush') return buildBrushPath(entity, points, common);
  const d = pathDataForTool(entity, points);
  if (entity.tool === 'freehand' && !isArchitectClean(entity)) {
    const roughPath = roughInkPath(entity, styleRenderer, d);
    if (roughPath) return roughPath;
  }
  return new Path(d, {
    ...common,
    left: undefined,
    top: undefined,
    fill: undefined,
    ...lineDecoration(entity.tool),
  });
}

/** Map any drawable entity to one or more Fabric primitives. */
export function toFabricObjects(entity: AnyCanvasEntity): FabricObject[] {
  switch (entity.type) {
    case 'shape':
      return buildShape(entity);
    case 'text':
      return buildText(entity);
    case 'connector':
      return buildConnector(entity, sharedStyleRenderer);
    case 'frame':
      return buildFrame(entity);
    case 'path':
      return [buildPath(entity)];
    case 'table':
      return buildTable(entity);
    default:
      return [];
  }
}
