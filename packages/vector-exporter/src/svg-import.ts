/**
 * SVG import (P2.5): sanitized parse -> entities. Treats input as UNTRUSTED
 * (ERR-013): strips <script>, event handlers, javascript: URLs, external refs;
 * enforces size limits. Regex-free where possible; DOMParser when available,
 * fallback parse for Node tests via a minimal XML scan (no DOM dependency in
 * the pure path — this module requires DOMParser, tests run in jsdom).
 */
import { createId } from '@bayan/shared-types';
import type { EntityId } from '@bayan/shared-types';
import { newEntityBase, defaultTransform } from '@bayan/document-model';
import { ShapeEntitySchema, TextEntitySchema, PathEntitySchema } from '@bayan/document-model';
import type { AnyCanvasEntity } from '@bayan/document-model';
import type { IdTimeDeps } from '@bayan/document-model';

export interface SvgImportResult {
  entities: AnyCanvasEntity[];
  warnings: string[];
}

export const SVG_MAX_BYTES = 5 * 1024 * 1024;

const UNSAFE_PATTERN =
  /<script[\s>]|javascript:|on[a-z]+\s*=/i;

/** Sanitize raw SVG text before parsing (defense in depth with the tag filter). */
export function sanitizeSvg(raw: string): { text: string; sanitized: boolean } {
  const stripped = raw
    .replace(/<script[\s\S]*?<\/script\s*>/gi, '')
    .replace(/<script[^>]*\/?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '');
  return { text: stripped, sanitized: stripped !== raw };
}

function num(value: string | null, fallback: number): number {
  const parsed = value === null ? Number.NaN : Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

const idDeps: IdTimeDeps = {
  id: () => createId() as EntityId,
  now: () => new Date().toISOString(),
};

function layerOfFirst(): EntityId {
  // Imported entities attach to a placeholder layer id; the caller re-parents
  // onto the target page's first layer before committing (documented contract).
  return 'IMPORT' as EntityId;
}

function baseEntity(): ReturnType<typeof newEntityBase> {
  return newEntityBase(layerOfFirst(), 'architect', 1, idDeps);
}


function readNum(el: Element, name: string, fallback: number): number {
  return num(el.getAttribute(name), fallback);
}

function rectFromEl(el: Element): AnyCanvasEntity | null {
  const rx = readNum(el, 'rx', 0);
  return ShapeEntitySchema.parse({
    ...baseEntity(),
    type: 'shape',
    shapeKind: rx > 0 ? 'rounded-rect' : 'rect',
    cornerRadius: rx > 0 ? rx : undefined,
    transform: { ...defaultTransform(), x: readNum(el, 'x', 0), y: readNum(el, 'y', 0), width: readNum(el, 'width', 0), height: readNum(el, 'height', 0) },
  });
}

function ellipseFromEl(el: Element): AnyCanvasEntity | null {
  const cx = readNum(el, 'cx', 0);
  const cy = readNum(el, 'cy', 0);
  const rx = readNum(el, 'rx', readNum(el, 'r', 0));
  const isCircle = el.tagName.toLowerCase() === 'circle';
  const ry = isCircle ? rx : readNum(el, 'ry', rx);
  return ShapeEntitySchema.parse({
    ...baseEntity(),
    type: 'shape',
    shapeKind: isCircle || rx === ry ? 'circle' : 'ellipse',
    transform: { ...defaultTransform(), x: cx - rx, y: cy - ry, width: rx * 2, height: ry * 2 },
  });
}

function lineFromEl(el: Element): AnyCanvasEntity | null {
  const x1 = readNum(el, 'x1', 0);
  const y1 = readNum(el, 'y1', 0);
  const x2 = readNum(el, 'x2', 0);
  const y2 = readNum(el, 'y2', 0);
  return ShapeEntitySchema.parse({
    ...baseEntity(),
    type: 'shape',
    shapeKind: 'line',
    transform: {
      ...defaultTransform(),
      x: Math.min(x1, x2),
      y: Math.min(y1, y2),
      width: Math.abs(x2 - x1),
      height: Math.abs(y2 - y1),
    },
  });
}

function pathFromEl(el: Element): AnyCanvasEntity | null {
  const tag = el.tagName.toLowerCase();
  const d = tag === 'path' ? (el.getAttribute('d') ?? '') : pointsToPath(el.getAttribute('points') ?? '', tag === 'polygon');
  return PathEntitySchema.parse({
    ...baseEntity(),
    type: 'path',
    tool: 'pen',
    closed: tag === 'polygon' || d.trimEnd().toLowerCase().endsWith('z'),
    smoothing: 0,
    points: pathDataToPoints(d),
  });
}

const SHAPE_PARSERS: Record<string, (el: Element) => AnyCanvasEntity | null> = {
  rect: rectFromEl,
  ellipse: ellipseFromEl,
  circle: ellipseFromEl,
  line: lineFromEl,
  path: pathFromEl,
  polyline: pathFromEl,
  polygon: pathFromEl,
};

function parseShape(el: Element): AnyCanvasEntity | null {
  const parser = SHAPE_PARSERS[el.tagName.toLowerCase()];
  return parser ? parser(el) : null;
}

function parseText(el: Element): AnyCanvasEntity | null {
  const content = el.textContent; // lib.dom types textContent as string (never null)
  if (content.trim() === '') return null;
  const fontSize = num(el.getAttribute('font-size'), 14);
  return TextEntitySchema.parse({
    ...baseEntity(),
    type: 'text',
    variant: 'text',
    content,
    fontFamily: el.getAttribute('font-family') ?? 'Inter',
    fontSize,
    fontWeight: 400,
    lineHeight: 1.4,
    textAlign: 'start',
    direction: 'auto',
    transform: { ...defaultTransform(), x: num(el.getAttribute('x'), 0), y: num(el.getAttribute('y'), 0) - fontSize, width: 10 * content.length, height: fontSize * 1.4 },
  });
}

function pointsToPath(points: string, closed: boolean): string {
  const pairs = points.split(/\s+/).filter(Boolean);
  if (pairs.length === 0) return '';
  const cmds = pairs.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.replace(/,/g, ' ')}`);
  return cmds.join(' ') + (closed ? ' Z' : '');
}

function pathDataToPoints(d: string): Array<{ x: number; y: number; cornerMode: 'sharp' }> {
  const numbers = d.match(/-?\d+(?:\.\d+)?(?:e[-+]?\d+)?/gi) ?? [];
  const points: Array<{ x: number; y: number; cornerMode: 'sharp' }> = [];
  for (let i = 0; i + 1 < numbers.length; i += 2) {
    points.push({ x: Number.parseFloat(numbers[i] ?? '0'), y: Number.parseFloat(numbers[i + 1] ?? '0'), cornerMode: 'sharp' });
  }
  return points.length > 0 ? points : [{ x: 0, y: 0, cornerMode: 'sharp' }];
}

/** Import sanitized SVG text into entities. Requires DOMParser (browser/jsdom). */
export function importSvg(raw: string): SvgImportResult {
  const warnings: string[] = [];
  if (raw.length > SVG_MAX_BYTES) {
    warnings.push(`svg exceeds ${SVG_MAX_BYTES} bytes — rejected`);
    return { entities: [], warnings };
  }
  const { text } = sanitizeSvg(raw);
  if (UNSAFE_PATTERN.test(text)) {
    warnings.push('unsafe content detected after sanitization — import refused');
    return { entities: [], warnings };
  }
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
  if (doc.querySelector('parsererror')) {
    warnings.push('invalid SVG markup');
    return { entities: [], warnings };
  }
  const entities: AnyCanvasEntity[] = [];
  for (const el of Array.from(doc.documentElement.querySelectorAll('rect,ellipse,circle,line,path,polyline,polygon,text'))) {
    const parsed = el.tagName.toLowerCase() === 'text' ? parseText(el) : parseShape(el);
    if (parsed) entities.push(parsed);
  }
  return { entities, warnings };
}
