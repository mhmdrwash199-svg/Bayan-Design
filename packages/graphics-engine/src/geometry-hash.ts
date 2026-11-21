/**
 * Deterministic geometry hash (ERR-015): rough path caches are keyed by
 * (entityId, geometryHash, drawingStyle) so styles never flicker on zoom/pan.
 * FNV-1a 32-bit — fast, stable, no dependency.
 */
import type { AnyCanvasEntity } from '@bayan/document-model';

/** Fields whose change alters generated stroke geometry (not just paint). */
const GEOMETRY_FIELDS = new Set([
  'transform', // whole transform bucket (x/y/w/h/rotation/scale)
  'shapeKind',
  'cornerRadius',
  'sides',
  'innerRadiusRatio',
  'customPathData',
  'points',
  'closed',
  'smoothing',
  'content',
  'fontSize',
  'fontFamily',
  'fontWeight',
  'pageNumber',
  'sourceWidth',
  'sourceHeight',
  'startPoint',
  'endPoint',
  'waypoints',
  'connectorKind',
  'childIds',
  'clipContent',
  'cropRect',
  'assetId',
]);

/** Stable JSON stringify for hash input (object key order normalized). */
function stableStringify(value: unknown): string {
  // JSON.stringify(any) returns string per its overload; primitives here cannot
  // produce undefined (symbols/functions never enter the hash — caller filter).
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`);
  return `{${entries.join(',')}}`;
}

/** FNV-1a 32-bit hash, hex-encoded (8 chars). */
export function fnv1a(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * Hash the geometry-relevant subset of an entity. Two entities with equal
 * geometry hashes render identically; style changes do NOT change this hash.
 */
export function geometryHash(entity: AnyCanvasEntity): string {
  const parts: string[] = [];
  for (const key of Object.keys(entity).sort()) {
    if (!GEOMETRY_FIELDS.has(key)) continue;
    parts.push(`${key}:${stableStringify((entity as unknown as Record<string, unknown>)[key])}`);
  }
  return fnv1a(parts.join('|'));
}

/** Cache key for rough path generation (ERR-015 prevention rule). */
export function roughCacheKey(entity: AnyCanvasEntity): string {
  return `${entity.id}:${geometryHash(entity)}:${entity.drawingStyle.preset}:${entity.drawingStyle.seed}:${entity.drawingStyle.roughness}:${entity.drawingStyle.bowing}:${entity.drawingStyle.fillStyle}:${entity.drawingStyle.strokeJitter}`;
}
