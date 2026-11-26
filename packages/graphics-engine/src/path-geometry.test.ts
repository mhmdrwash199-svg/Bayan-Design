import { describe, expect, it } from 'vitest';
import {
  brushRibbonPathData,
  dedupePoints,
  jitterPathPoints,
  polylinePathData,
  smoothPathData,
} from './path-geometry';

const line = [
  { x: 0, y: 0 },
  { x: 50, y: 20 },
  { x: 100, y: 0 },
  { x: 140, y: 60 },
];

describe('drawing-tool path geometry', () => {
  it('dedupes repeated pointer samples only', () => {
    expect(dedupePoints([{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 3, y: 4 }])).toHaveLength(2);
  });

  it('pen data is a straight polyline, never curves', () => {
    const d = polylinePathData(line, true);
    expect(d.startsWith('M0 0')).toBe(true);
    expect(d).toContain('L50 20');
    expect(d).not.toContain('C');
    expect(d.endsWith('Z')).toBe(true);
  });

  it('smooth data uses Bézier curves when smoothing > 0', () => {
    expect(smoothPathData(line, 0.55)).toContain('C');
    expect(smoothPathData(line, 0)).toBe(polylinePathData(line));
  });

  it('pencil jitter is deterministic and moves interior vertices', () => {
    const a = jitterPathPoints(line, 42, 1.5);
    const b = jitterPathPoints(line, 42, 1.5);
    expect(a).toEqual(b);
    expect(a[0]).toEqual(line[0]);
    expect(a[a.length - 1]).toEqual(line[line.length - 1]);
    expect(a[1]).not.toEqual(line[1]);
  });

  it('brush ribbon is a closed filled outline derived from the width', () => {
    const narrow = brushRibbonPathData(line, 4);
    const wide = brushRibbonPathData(line, 12);
    expect(narrow.endsWith('Z')).toBe(true);
    expect(narrow.startsWith('M')).toBe(true);
    expect(wide.length).toBeGreaterThan(narrow.length);
    expect(wide).not.toBe(narrow);
  });

  it('a two-point line still produces a brush ribbon', () => {
    const d = brushRibbonPathData([{ x: 0, y: 0 }, { x: 30, y: 0 }], 8);
    expect(d).toContain('M');
    expect(d.endsWith('Z')).toBe(true);
  });
});
