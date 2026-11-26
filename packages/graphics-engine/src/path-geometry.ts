/**
 * Pure geometry for path entities. Each drawing tool produces a distinct mark:
 * pen = sharp straight segments, pencil = jittered sketch, freehand = smooth
 * ink, brush = tapered filled ribbon, highlighter = broad translucent marker.
 * Shared with the live canvas preview so what is drawn equals the final stroke.
 */

export interface GeometryPoint {
  x: number;
  y: number;
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Drop consecutive duplicate samples (pointermove can repeat coordinates). */
export function dedupePoints(points: readonly GeometryPoint[]): GeometryPoint[] {
  const out: GeometryPoint[] = [];
  for (const p of points) {
    const last = out[out.length - 1];
    if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 0.01) out.push({ x: p.x, y: p.y });
  }
  return out;
}

/** Straight polyline ("M ... L ...") — the pen tool's technical mark. */
export function polylinePathData(points: readonly GeometryPoint[], closed = false): string {
  const [first, ...rest] = dedupePoints(points);
  if (!first) return '';
  const parts = [`M${round(first.x)} ${round(first.y)}`];
  for (const p of rest) parts.push(`L${round(p.x)} ${round(p.y)}`);
  if (closed && rest.length >= 2) parts.push('Z');
  return parts.join(' ');
}

/**
 * Catmull-Rom to cubic Bézier smoothing. `smoothing` 0 keeps straight lines;
 * 1 rounds every joint with the full neighbour influence.
 */
export function smoothPathData(points: readonly GeometryPoint[], smoothing = 0.5, closed = false): string {
  const pts = dedupePoints(points);
  if (pts.length < 3 || smoothing <= 0.01) return polylinePathData(pts, closed);
  const t = Math.max(0, Math.min(1, smoothing));
  const at = (i: number): GeometryPoint => {
    const n = pts.length;
    const index = closed ? ((i % n) + n) % n : Math.max(0, Math.min(n - 1, i));
    return pts[index] ?? { x: 0, y: 0 };
  };
  const parts = [`M${round(at(0).x)} ${round(at(0).y)}`];
  const last = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < last; i += 1) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    const c1x = p1.x + ((p2.x - p0.x) * t) / 6;
    const c1y = p1.y + ((p2.y - p0.y) * t) / 6;
    const c2x = p2.x - ((p3.x - p1.x) * t) / 6;
    const c2y = p2.y - ((p3.y - p1.y) * t) / 6;
    parts.push(`C${round(c1x)} ${round(c1y)} ${round(c2x)} ${round(c2y)} ${round(p2.x)} ${round(p2.y)}`);
  }
  if (closed) parts.push('Z');
  return parts.join(' ');
}

/** Small deterministic PRNG (mulberry32) so a pencil stroke does not crawl. */
function jitterRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Displace interior points along the local normal for a dry pencil texture. */
export function jitterPathPoints(
  points: readonly GeometryPoint[],
  seed: number,
  amplitude: number,
): GeometryPoint[] {
  const pts = dedupePoints(points);
  if (pts.length < 3 || amplitude <= 0) return pts;
  const random = jitterRandom(seed);
  return pts.map((p, i) => {
    if (i === 0 || i === pts.length - 1) return p;
    const prev = pts[i - 1] ?? p;
    const next = pts[i + 1] ?? p;
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const offset = (random() * 2 - 1) * amplitude;
    return { x: p.x - (dy / len) * offset, y: p.y + (dx / len) * offset };
  });
}

function taperAt(index: number, count: number): number {
  if (count <= 2) return 1;
  const edge = Math.min(index, count - 1 - index) / (count - 1);
  return Math.min(1, 0.35 + edge * 4);
}

/**
 * Filled outline for a tapered brush stroke: one side along the smoothed
 * centreline, the other back in reverse, closed into a solid ribbon.
 */
export function brushRibbonPathData(points: readonly GeometryPoint[], width: number, smoothing = 0.35): string {
  const pts = dedupePoints(points);
  if (pts.length < 2) return '';
  const half = Math.max(0.5, width) / 2;
  const left: GeometryPoint[] = [];
  const right: GeometryPoint[] = [];
  for (let i = 0; i < pts.length; i += 1) {
    const p = pts[i];
    if (!p) continue;
    const prev = pts[Math.max(0, i - 1)] ?? p;
    const next = pts[Math.min(pts.length - 1, i + 1)] ?? p;
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const w = half * taperAt(i, pts.length);
    left.push({ x: p.x - (dy / len) * w, y: p.y + (dx / len) * w });
    right.unshift({ x: p.x + (dy / len) * w, y: p.y - (dx / len) * w });
  }
  return `${smoothPathData(left, smoothing)} ${polylinePathData(right).replace(/^M/, 'L')} Z`;
}
