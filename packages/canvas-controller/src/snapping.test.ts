import { describe, expect, it } from 'vitest';
import {
  rectSnapGuides,
  snapAngle,
  snapToObject,
  snapPoint,
  snapThresholdWorld,
  snapToGrid,
  withinSnapDelta,
  SNAP_THRESHOLD_PX,
} from './snapping';

describe('snapToGrid', () => {
  it('rounds to the nearest grid multiple', () => {
    expect(snapToGrid({ x: 23, y: 47 } as never, 24)).toEqual({ x: 24, y: 48 });
    expect(snapToGrid({ x: 11, y: -12 } as never, 24)).toEqual({ x: 0, y: 0 });
  });
});

describe('snapToObject (feature #6, threshold = 6 screen px)', () => {
  const guides = [
    { axis: 'x' as const, value: 100 },
    { axis: 'y' as const, value: 200 },
  ];

  it('snaps within the world threshold', () => {
    // zoom 2 -> threshold = 3 world units
    const result = snapToObject({ x: 102, y: 198 } as never, guides, 2);
    expect(result.x).toBe(100);
    expect(result.y).toBe(200);
    expect(result.appliedX?.value).toBe(100);
  });

  it('does not snap beyond the threshold', () => {
    const result = snapToObject({ x: 104, y: 104 } as never, guides, 2);
    expect(result.x).toBe(104);
    expect(result.y).toBe(104);
    expect(result.appliedX).toBeUndefined();
  });

  it('picks the nearest guide when several are in range', () => {
    const multi = [
      { axis: 'x' as const, value: 100 },
      { axis: 'x' as const, value: 101 },
    ];
    const result = snapToObject({ x: 100.4, y: 0 } as never, multi, 2);
    expect(result.x).toBe(100); // |100.4-100|=0.4 beats |100.4-101|=0.6
  });
});

describe('snapPoint (combined)', () => {
  it('object guides take priority over the grid', () => {
    const guides = [{ axis: 'x' as const, value: 100.5 }];
    const result = snapPoint({ x: 100.4, y: 23 } as never, guides, 2, 24);
    expect(result.x).toBe(100.5); // object snap wins on x
    expect(result.y).toBe(24); // grid snaps y
  });
});

describe('snapAngle (15° increments, feature #6)', () => {
  it('snaps near multiples of 15', () => {
    expect(snapAngle(16)).toBe(15);
    expect(snapAngle(44)).toBe(45);
    expect(snapAngle(89)).toBe(90);
  });

  it('leaves free angles alone', () => {
    expect(snapAngle(20)).toBe(20);
    expect(snapAngle(139)).toBe(139);
  });

  it('handles wrap-around at 360', () => {
    expect(snapAngle(359)).toBe(360);
  });
});

describe('threshold helpers', () => {
  it('snapThresholdWorld scales with zoom', () => {
    expect(snapThresholdWorld({ x: 0, y: 0, zoom: 2 }, { width: 100, height: 100 })).toBe(SNAP_THRESHOLD_PX / 2);
    expect(snapThresholdWorld({ x: 0, y: 0, zoom: 0.5 }, { width: 100, height: 100 })).toBe(SNAP_THRESHOLD_PX * 2);
  });

  it('withinSnapDelta respects zoom scaling', () => {
    expect(withinSnapDelta(100, 101, 4)).toBe(true); // 1 <= 6/4
    expect(withinSnapDelta(100, 103, 4)).toBe(false); // 3 > 1.5
  });
});

describe('rectSnapGuides', () => {
  it('emits start/center/end guides on both axes', () => {
    const guides = rectSnapGuides({ x: 0, y: 0, width: 100, height: 50 });
    const xs = guides.filter((g) => g.axis === 'x').map((g) => g.value);
    const ys = guides.filter((g) => g.axis === 'y').map((g) => g.value);
    expect(xs).toEqual([0, 50, 100]);
    expect(ys).toEqual([0, 25, 50]);
  });
});
