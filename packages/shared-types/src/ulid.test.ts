import { describe, expect, it, beforeEach } from 'vitest';
import { createId, resetUlidState } from './ulid';
import type { UlidDeps } from './ulid';

const CHARSET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** Independent Crockford Base32 decoder for cross-checking encodings. */
function decodeTimeChars(timeChars: string): number {
  const map = new Map(Array.from(CHARSET).map((c, i) => [c, i]));
  let value = 0;
  for (const c of timeChars) {
    const digit = map.get(c);
    if (digit === undefined) throw new Error(`bad char ${c}`);
    value = value * 32 + digit;
  }
  return value;
}

const fixedDeps = (time: number, byte: number): UlidDeps => ({
  now: () => time,
  random: (n: number) => new Uint8Array(n).fill(byte),
});

describe('createId (ULID, ADR-013)', () => {
  beforeEach(() => {
    resetUlidState();
  });

  it('produces 26 uppercase Crockford Base32 chars', () => {
    const id = createId();
    expect(id).toMatch(new RegExp(`^[${CHARSET}]{26}$`));
  });

  it('encodes the spec max time and random as the known vector 7ZZZ...', () => {
    // 48-bit max time + 80 bits all ones -> ULID spec's maximum value.
    const id = createId(fixedDeps(281474976710655, 0xff));
    expect(id).toBe('7ZZZZZZZZZZZZZZZZZZZZZZZZZ');
  });

  it('decodes back to the source timestamp (independent decoder)', () => {
    const time = 1469918176385;
    const id = createId(fixedDeps(time, 0x00));
    expect(decodeTimeChars(id.slice(0, 10))).toBe(time);
  });

  it('is monotonic within the same millisecond (ULID spec)', () => {
    const deps = fixedDeps(1700000000000, 0x01);
    const first = createId(deps);
    const second = createId(deps);
    expect(second > first).toBe(true);
  });

  it('sorts lexicographically by creation time across milliseconds', () => {
    const earlier = createId(fixedDeps(1700000000000, 0x01));
    const later = createId(fixedDeps(1700000000001, 0x01));
    expect(later > earlier).toBe(true);
  });

  it('generates unique ids for 1000 calls in one ms (monotonic increment)', () => {
    const deps = fixedDeps(1700000000000, 0x02);
    const ids = new Set(Array.from({ length: 1000 }, () => createId(deps)));
    expect(ids.size).toBe(1000);
  });

  it('rejects out-of-range timestamps', () => {
    expect(() => createId({ ...fixedDeps(-1, 0) })).toThrow(RangeError);
    expect(() => createId({ ...fixedDeps(0x3000000000000, 0) })).toThrow(RangeError);
  });
});
