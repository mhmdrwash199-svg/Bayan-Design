/**
 * SVG export (P2.5): document entities -> SVG string. Pure (no DOM); text is
 * exported as <text>, geometry as shapes/paths with paint attributes.
 */
import { isPolygonalShape, polygonPointsFor } from '@bayan/document-model';
import type { AnyCanvasEntity } from '@bayan/document-model';
import { pageExportBounds } from './export-bounds';

export interface SvgExportResult {
  svg: string;
  width: number;
  height: number;
}

function esc(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Minimal paint extraction (local copy keeps this package fabric-free). */
function paint(entity: AnyCanvasEntity): {
  left: number;
  top: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  fill: string | null;
  stroke: string | null;
  strokeWidth: number;
} {
  const t = entity.transform;
  const s = entity.style;
  return {
    left: t.x,
    top: t.y,
    width: t.width,
    height: t.height,
    rotation: t.rotation,
    opacity: s.opacity,
    fill: s.fill?.kind === 'solid' ? s.fill.color : null,
    stroke: s.stroke?.color ?? null,
    strokeWidth: s.stroke?.width ?? 0,
  };
}

function attrs(entity: AnyCanvasEntity): string {
  const p = paint(entity);
  const fill = p.fill ? ` fill="${esc(p.fill)}"` : ' fill="none"';
  const stroke = p.stroke ? ` stroke="${esc(p.stroke)}" stroke-width="${p.strokeWidth}"` : '';
  const opacity = p.opacity < 1 ? ` opacity="${p.opacity}"` : '';
  const dash =
    entity.style.stroke?.dashArray && entity.style.stroke.dashArray.length > 0
      ? ` stroke-dasharray="${entity.style.stroke.dashArray.join(' ')}"`
      : '';
  const transform =
    p.rotation !== 0
      ? ` transform="rotate(${p.rotation} ${p.left + p.width / 2} ${p.top + p.height / 2})"`
      : '';
  return `${fill}${stroke}${opacity}${dash}${transform}`;
}

type SvgEmitter = (entity: AnyCanvasEntity, a: string) => string;
type ShapeOnly = Extract<AnyCanvasEntity, { type: 'shape' }>;

function ellipseSvg(entity: ShapeOnly, a: string): string {
  const p = paint(entity);
  const rx = p.width / 2;
  const ry = entity.shapeKind === 'circle' ? rx : p.height / 2;
  return `<ellipse cx="${p.left + rx}" cy="${p.top + p.height / 2}" rx="${rx}" ry="${ry}"${a} />`;
}

function polygonSvg(entity: ShapeOnly, a: string): string {
  const p = paint(entity);
  const points = polygonPointsFor(entity)
    .map((pt) => `${p.left + pt.x * p.width},${p.top + pt.y * p.height}`)
    .join(' ');
  return `<polygon points="${points}"${a} />`;
}

function rectSvg(entity: ShapeOnly, a: string): string {
  const p = paint(entity);
  const radius = entity.shapeKind === 'rounded-rect' ? (entity.cornerRadius ?? 8) : 0;
  return `<rect x="${p.left}" y="${p.top}" width="${p.width}" height="${p.height}" rx="${radius}"${a} />`;
}

function shapeSvg(entityAny: AnyCanvasEntity, a: string): string {
  if (entityAny.type !== 'shape') return '';
  const entity = entityAny;
  const p = paint(entity);
  const { shapeKind } = entity;
  if (shapeKind === 'circle' || shapeKind === 'ellipse') return ellipseSvg(entity, a);
  if (shapeKind === 'line') {
    return `<line x1="${p.left}" y1="${p.top}" x2="${p.left + p.width}" y2="${p.top + p.height}"${a} />`;
  }
  if (shapeKind === 'custom' && entity.customPathData) return `<path d="${esc(entity.customPathData)}"${a} />`;
  if (isPolygonalShape(shapeKind)) return polygonSvg(entity, a);
  return rectSvg(entity, a);
}

function textSvg(entity: AnyCanvasEntity, a: string): string {
  if (entity.type !== 'text') return '';
  const p = paint(entity);
  return `<text x="${p.left}" y="${p.top + entity.fontSize}" font-family="${esc(entity.fontFamily)}" font-size="${entity.fontSize}" font-weight="${entity.fontWeight}" direction="${entity.direction}"${a}>${esc(entity.content)}</text>`;
}

function pathSvg(entity: AnyCanvasEntity, a: string): string {
  if (entity.type !== 'path') return '';
  const points = entity.points.map((pt) => `${pt.x},${pt.y}`).join(' ');
  return `<polyline points="${points}"${entity.closed ? ' data-closed="true"' : ''}${a} />`;
}

function connectorSvg(entity: AnyCanvasEntity, a: string): string {
  if (entity.type !== 'connector') return '';
  const points = [entity.startPoint, ...entity.waypoints, entity.endPoint]
    .map((point) => `${point.x},${point.y}`)
    .join(' ');
  return `<polyline points="${points}" data-connector="${entity.connectorKind}" fill="none"${a} />`;
}

function frameSvg(entity: AnyCanvasEntity, _a: string): string {
  if (entity.type !== 'frame') return '';
  const p = paint(entity);
  return `<rect x="${p.left}" y="${p.top}" width="${p.width}" height="${p.height}" data-frame="${esc(entity.title)}" fill="none" stroke-dasharray="4 4"${p.opacity < 1 ? ` opacity="${p.opacity}"` : ''} />`;
}

function tableGridSvg(entity: Extract<AnyCanvasEntity, { type: 'table' }>, color: string): string[] {
  const t = entity.transform;
  const lines: string[] = [];
  let y = t.y;
  for (const height of [0, ...entity.rowHeights]) {
    if (height > 0) y += height;
    lines.push(`<line x1="${t.x}" y1="${y}" x2="${t.x + t.width}" y2="${y}" stroke="${esc(color)}" stroke-width="1" />`);
  }
  let x = t.x;
  lines.push(`<line x1="${x}" y1="${t.y}" x2="${x}" y2="${t.y + t.height}" stroke="${esc(color)}" stroke-width="1" />`);
  for (const width of entity.colWidths) {
    x += width;
    lines.push(`<line x1="${x}" y1="${t.y}" x2="${x}" y2="${t.y + t.height}" stroke="${esc(color)}" stroke-width="1" />`);
  }
  return lines;
}

function tableCellSvg(entity: Extract<AnyCanvasEntity, { type: 'table' }>, row: number, col: number, baseColor: string): string {
  const cell = entity.cells[`${row}:${col}`];
  if (!cell || cell.value === null || cell.value === '') return '';
  const t = entity.transform;
  const cellX = t.x + entity.colWidths.slice(0, col).reduce((sum, w) => sum + w, 0) + 6;
  const cellY = t.y + entity.rowHeights.slice(0, row).reduce((sum, h) => sum + h, 0) + 16;
  const anchor = cell.align === 'center' ? 'middle' : cell.align === 'end' ? 'end' : 'start';
  const textX = cell.align === 'center' ? cellX + (entity.colWidths[col] ?? 0) / 2 - 6 : cellX;
  return `<text x="${textX}" y="${cellY}" font-family="sans-serif" font-size="12" text-anchor="${anchor}" fill="${esc(cell.textColor ?? baseColor)}">${esc(String(cell.value))}</text>`;
}

function tableCellsSvg(entity: Extract<AnyCanvasEntity, { type: 'table' }>, baseColor: string): string[] {
  const cells: string[] = [];
  for (let row = 0; row < entity.rows; row++) {
    for (let col = 0; col < entity.columns; col++) {
      const cell = tableCellSvg(entity, row, col, baseColor);
      if (cell) cells.push(cell);
    }
  }
  return cells;
}

function tableSvg(entity: AnyCanvasEntity, _a: string): string {
  if (entity.type !== 'table') return '';
  const t = entity.transform;
  const baseColor = entity.style.stroke?.color ?? 'black';
  const background = entity.style.fill?.kind === 'solid' ? entity.style.fill.color : null;
  const parts = [...tableGridSvg(entity, baseColor), ...tableCellsSvg(entity, baseColor)];
  const bg = background ? `<rect x="${t.x}" y="${t.y}" width="${t.width}" height="${t.height}" fill="${esc(background)}" />` : '';
  return `${bg}<g data-table="${esc(entity.name)}" opacity="${entity.style.opacity}">${parts.join('')}</g>`;
}

const EMITTERS: Partial<Record<AnyCanvasEntity['type'], SvgEmitter>> = {
  shape: shapeSvg,
  text: textSvg,
  path: pathSvg,
  connector: connectorSvg,
  frame: frameSvg,
  table: tableSvg,
};

function shapeToSvg(entity: AnyCanvasEntity): string {
  const emitter = EMITTERS[entity.type];
  // image / pdf-page / spreadsheet: asset-backed exports need the asset store.
  if (!emitter) return `<!-- unsupported entity type ${entity.type} (${entity.id}) -->`;
  return emitter(entity, attrs(entity));
}

/** Export entities (painter order) to a fixed-size SVG document string. */
export function exportSvg(entities: AnyCanvasEntity[], width = 1200, height = 800): SvgExportResult {
  const body = entities.map(shapeToSvg).join('\n    ');
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <title>Bayan Design export</title>
    ${body}
</svg>`;
  return { svg, width, height };
}

export interface SvgPageExportOptions {
  padding?: number;
  /** CSS color or null for a transparent background. */
  background?: string | null;
}

/**
 * Export a whole page cropped to its content bounds (not the viewport). Text
 * stays selectable/vector; Arabic content is preserved as UTF-8 text.
 */
export function exportSvgPage(
  entities: AnyCanvasEntity[],
  options: SvgPageExportOptions = {},
): SvgExportResult {
  const bounds = pageExportBounds(entities, options.padding ?? 32);
  const width = Math.max(1, Math.ceil(bounds.width));
  const height = Math.max(1, Math.ceil(bounds.height));
  const body = entities.filter((entity) => entity.visible).map(shapeToSvg).join('\n    ');
  const background = options.background
    ? `<rect width="${width}" height="${height}" fill="${esc(options.background)}" />`
    : '';
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <title>Bayan Design export</title>
    ${background}
    <g transform="translate(${-bounds.minX} ${-bounds.minY})">
    ${body}
    </g>
</svg>`;
  return { svg, width, height };
}
