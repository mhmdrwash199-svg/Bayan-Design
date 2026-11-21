/**
 * Vector PDF export (P4.5, ADR-011): converts a canonical PageEntity into
 * PDF bytes via pdf-lib without coupling to the canvas renderer.
 */
import { PDFDocument, rgb } from 'pdf-lib';
import type { PDFPage, RGB } from 'pdf-lib';
import type { AnyCanvasEntity, PageEntity, ShapeEntity } from '@bayan/document-model';

const DEFAULT_WIDTH = 1280;
const DEFAULT_HEIGHT = 800;
const PADDING = 40;

interface PdfOrigin {
  minX: number;
  minY: number;
  height: number;
}

function hexToRgb(hex: string | undefined | null): RGB | undefined {
  if (!hex || !hex.startsWith('#') || hex.length !== 7) return undefined;
  const r = Number.parseInt(hex.slice(1, 3), 16) / 255;
  const g = Number.parseInt(hex.slice(3, 5), 16) / 255;
  const b = Number.parseInt(hex.slice(5, 7), 16) / 255;
  return Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b) ? rgb(r, g, b) : undefined;
}

function pageBounds(entities: AnyCanvasEntity[]): { minX: number; minY: number; width: number; height: number } {
  if (entities.length === 0) return { minX: 0, minY: 0, width: DEFAULT_WIDTH, height: DEFAULT_HEIGHT };
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const e of entities) {
    const t = e.transform;
    minX = Math.min(minX, t.x);
    minY = Math.min(minY, t.y);
    maxX = Math.max(maxX, t.x + Math.max(1, t.width));
    maxY = Math.max(maxY, t.y + Math.max(1, t.height));
  }
  return {
    minX: minX - PADDING,
    minY: minY - PADDING,
    width: Math.max(200, maxX - minX + PADDING * 2),
    height: Math.max(200, maxY - minY + PADDING * 2),
  };
}

function drawShapeOnPdf(pdfPage: PDFPage, entity: ShapeEntity, origin: PdfOrigin, borderColor: RGB, fillColor: RGB | undefined): void {
  const t = entity.transform;
  const x = t.x - origin.minX;
  const yTop = origin.height - (t.y - origin.minY);
  const borderWidth = entity.style.stroke?.width ?? 1;
  if (entity.shapeKind === 'circle' || entity.shapeKind === 'ellipse') {
    pdfPage.drawEllipse({
      x: x + t.width / 2,
      y: yTop - t.height / 2,
      xScale: Math.max(1, t.width / 2),
      yScale: Math.max(1, t.height / 2),
      color: fillColor,
      borderColor,
      borderWidth,
      opacity: entity.style.opacity,
    });
    return;
  }
  if (entity.shapeKind === 'line') {
    pdfPage.drawLine({
      start: { x, y: yTop },
      end: { x: x + t.width, y: yTop - t.height },
      color: borderColor,
      thickness: Math.max(1, borderWidth),
      opacity: entity.style.opacity,
    });
    return;
  }
  pdfPage.drawRectangle({
    x,
    y: yTop - t.height,
    width: Math.max(1, t.width),
    height: Math.max(1, t.height),
    color: fillColor,
    borderColor,
    borderWidth,
    opacity: entity.style.opacity,
  });
}

function drawPathPoints(
  pdfPage: PDFPage,
  points: Array<{ x: number; y: number }>,
  origin: PdfOrigin,
  color: RGB,
  thickness: number,
  opacity: number,
): void {
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (!a || !b) continue;
    pdfPage.drawLine({
      start: { x: a.x - origin.minX, y: origin.height - (a.y - origin.minY) },
      end: { x: b.x - origin.minX, y: origin.height - (b.y - origin.minY) },
      color,
      thickness,
      opacity,
    });
  }
}

function drawTextOrBoxOnPdf(pdfPage: PDFPage, entity: AnyCanvasEntity, origin: PdfOrigin, borderColor: RGB, fillColor: RGB | undefined): void {
  const x = entity.transform.x - origin.minX;
  const yTop = origin.height - (entity.transform.y - origin.minY);
  if (entity.type === 'text') {
    pdfPage.drawText(entity.content.replace(/[^\x20-\x7E\n]/g, '?'), {
      x,
      y: yTop - entity.fontSize,
      size: entity.fontSize,
      color: fillColor ?? borderColor,
      opacity: entity.style.opacity,
    });
    return;
  }
  if (entity.type === 'frame' || entity.type === 'table') {
    pdfPage.drawRectangle({
      x,
      y: yTop - entity.transform.height,
      width: Math.max(1, entity.transform.width),
      height: Math.max(1, entity.transform.height),
      borderColor,
      borderWidth: 1,
      opacity: entity.style.opacity,
    });
  }
}

function resolvePdfColors(entity: AnyCanvasEntity) {
  return {
    borderColor: hexToRgb(entity.style.stroke?.color) ?? rgb(0.15, 0.16, 0.18),
    fillColor: entity.style.fill?.kind === 'solid' ? hexToRgb(entity.style.fill.color) : undefined,
    borderWidth: Math.max(1, entity.style.stroke?.width ?? 1),
  };
}

function drawEntityOnPdf(pdfPage: PDFPage, entity: AnyCanvasEntity, origin: PdfOrigin): void {
  if (!entity.visible) return;
  const { borderColor, fillColor, borderWidth } = resolvePdfColors(entity);
  if (entity.type === 'shape') {
    drawShapeOnPdf(pdfPage, entity, origin, borderColor, fillColor);
  } else if (entity.type === 'connector') {
    drawPathPoints(pdfPage, [entity.startPoint, entity.endPoint], origin, borderColor, borderWidth, entity.style.opacity);
  } else if (entity.type === 'path') {
    drawPathPoints(pdfPage, entity.points, origin, borderColor, borderWidth, entity.style.opacity);
  } else {
    drawTextOrBoxOnPdf(pdfPage, entity, origin, borderColor, fillColor);
  }
}

/** Export a canonical PageEntity as a vector PDF Uint8Array. */
export async function exportPdf(page: PageEntity): Promise<Uint8Array> {
  const order = page.layerOrder.flatMap((id) => page.layers[id]?.entityOrder ?? []);
  const entities = order.map((id) => page.entities[id]).filter((e): e is AnyCanvasEntity => e !== undefined);
  const bounds = pageBounds(entities);
  const doc = await PDFDocument.create();
  const pdfPage = doc.addPage([bounds.width, bounds.height]);
  for (const entity of entities) {
    drawEntityOnPdf(pdfPage, entity, { minX: bounds.minX, minY: bounds.minY, height: bounds.height });
  }
  return doc.save();
}
