/**
 * SVG export (P2.5): document entities -> SVG string. Pure (no DOM); text is
 * exported as <text>, geometry as shapes/paths with paint attributes.
 */
import type { AnyCanvasEntity } from '@bayan/document-model';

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
  const transform =
    p.rotation !== 0
      ? ` transform="rotate(${p.rotation} ${p.left + p.width / 2} ${p.top + p.height / 2})"`
      : '';
  return `${fill}${stroke}${opacity}${transform}`;
}

type SvgEmitter = (entity: AnyCanvasEntity, a: string) => string;

function shapeSvg(entityAny: AnyCanvasEntity, a: string): string {
  if (entityAny.type !== 'shape') return '';
  const entity = entityAny;
  const p = paint(entity);
  const { shapeKind } = entity;
  if (shapeKind === 'circle' || shapeKind === 'ellipse') {
    const rx = p.width / 2;
    const ry = shapeKind === 'circle' ? rx : p.height / 2;
    return `<ellipse cx="${p.left + rx}" cy="${p.top + p.height / 2}" rx="${rx}" ry="${ry}"${a} />`;
  }
  if (shapeKind === 'line') {
    return `<line x1="${p.left}" y1="${p.top}" x2="${p.left + p.width}" y2="${p.top + p.height}"${a} />`;
  }
  if (shapeKind === 'custom' && entity.customPathData) {
    return `<path d="${esc(entity.customPathData)}"${a} />`;
  }
  const radius = shapeKind === 'rounded-rect' ? (entity.cornerRadius ?? 8) : 0;
  return `<rect x="${p.left}" y="${p.top}" width="${p.width}" height="${p.height}" rx="${radius}"${a} />`;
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
  const s = entity.startPoint;
  const e = entity.endPoint;
  return `<line x1="${s.x}" y1="${s.y}" x2="${e.x}" y2="${e.y}" data-connector="${entity.connectorKind}"${a} />`;
}

function frameSvg(entity: AnyCanvasEntity, _a: string): string {
  if (entity.type !== 'frame') return '';
  const p = paint(entity);
  return `<rect x="${p.left}" y="${p.top}" width="${p.width}" height="${p.height}" data-frame="${esc(entity.title)}" fill="none" stroke-dasharray="4 4"${p.opacity < 1 ? ` opacity="${p.opacity}"` : ''} />`;
}

const EMITTERS: Partial<Record<AnyCanvasEntity['type'], SvgEmitter>> = {
  shape: shapeSvg,
  text: textSvg,
  path: pathSvg,
  connector: connectorSvg,
  frame: frameSvg,
};

function shapeToSvg(entity: AnyCanvasEntity): string {
  const emitter = EMITTERS[entity.type];
  // image / pdf-page / spreadsheet / table: asset-backed exports land in Phase 4
  if (!emitter) return `<!-- unsupported entity type ${entity.type} (${entity.id}) -->`;
  return emitter(entity, attrs(entity));
}

/** Export entities (painter order) to an SVG document string. */
export function exportSvg(entities: AnyCanvasEntity[], width = 1200, height = 800): SvgExportResult {
  const body = entities.map(shapeToSvg).join('\n    ');
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <title>Bayan Design export</title>
    ${body}
</svg>`;
  return { svg, width, height };
}
