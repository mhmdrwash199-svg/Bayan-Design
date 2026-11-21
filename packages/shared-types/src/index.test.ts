import { describe, expect, it } from 'vitest';
import { approxEqual, approxPointEqual, err, ok, MIN_ZOOM, MAX_ZOOM } from './index';
import type { WorldPoint } from './index';

describe('ok/err AppResult helpers', () => {
  it('returns ok with value', () => {
    const r = ok(42);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value).toBe(42);
  });

  it('returns err with structured AppError', () => {
    const r = err<number>({ code: 'FileLoadError', message: 'bad zip' });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.code).toBe('FileLoadError');
      expect(r.error.message).toBe('bad zip');
    }
  });
});

describe('approxEqual (ERR-019 prevention)', () => {
  it('treats near-identical floats as equal', () => {
    expect(approxEqual(0.1 + 0.2, 0.3)).toBe(true);
  });

  it('rejects clearly different values', () => {
    expect(approxEqual(1, 1.1)).toBe(false);
  });

  it('honors custom epsilon', () => {
    expect(approxEqual(1, 1.5, 0.6)).toBe(true);
    expect(approxEqual(1, 1.5, 0.4)).toBe(false);
  });
});

describe('approxPointEqual', () => {
  it('compares both coordinates with epsilon', () => {
    const a = { x: 100.0000000001, y: 50 } as WorldPoint;
    const b = { x: 100, y: 50.0000000001 } as WorldPoint;
    expect(approxPointEqual(a, b)).toBe(true);
  });
});

describe('zoom bounds constants', () => {
  it('match entity.md §3.3 camera limits', () => {
    expect(MIN_ZOOM).toBe(0.02);
    expect(MAX_ZOOM).toBe(64.0);
  });
});
