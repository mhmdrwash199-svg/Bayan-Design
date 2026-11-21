/**
 * ULID generation (ADR-013) — dependency-free implementation of the ULID spec
 * (https://github.com/ulid/spec): 128-bit, 48-bit time + 80-bit randomness,
 * Crockford Base32, monotonic within the same millisecond.
 * Injectable clock+random keeps pure logic testable (agent.md §11).
 */

const ENCODING = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // Crockford Base32 (no I, L, O, U)
const TIME_LEN = 10;
const RANDOM_LEN = 16;

let lastTime = 0;
let lastRandom: number[] = [];

export interface UlidDeps {
  now?: () => number;
  random?: (byteCount: number) => Uint8Array;
}

/** Generate a ULID string (26 chars, uppercase, sortable by creation time). */
export function createId(deps: UlidDeps = {}): string {
  const now = deps.now ?? Date.now;
  const random = deps.random ?? defaultRandom;

  const time = now();
  if (time < 0 || time > 0x2ffffffffffff) {
    throw new RangeError(`ULID time out of range: ${time}`);
  }

  let randomBytes: number[];
  if (time === lastTime) {
    // Monotonic within the same millisecond: increment the previous random part
    // (ULID spec) so IDs created in the same ms stay sortable and unique.
    const incremented = incrementRandom(lastRandom);
    if (incremented === null) {
      // 80 bits overflowed in the same ms (astronomically unlikely): wait for next ms.
      return createId({ ...deps, now: () => time + 1 });
    }
    randomBytes = incremented;
  } else {
    randomBytes = Array.from(random(10));
  }
  lastTime = time;
  lastRandom = randomBytes;

  return encodeTime(time) + encodeRandom(randomBytes);
}

/** Test helper: reset monotonic state (call between test cases with fixed clocks). */
export function resetUlidState(): void {
  lastTime = 0;
  lastRandom = [];
}

function defaultRandom(byteCount: number): Uint8Array {
  const bytes = new Uint8Array(byteCount);
  globalThis.crypto.getRandomValues(bytes);
  return bytes;
}

/** Increment the 80-bit random value (big-endian byte array). Returns null on overflow. */
function incrementRandom(bytes: number[]): number[] | null {
  const next = [...bytes];
  for (let i = next.length - 1; i >= 0; i--) {
    const value = next[i];
    if (value !== undefined && value < 0xff) {
      next[i] = value + 1;
      return next;
    }
    next[i] = 0;
  }
  return null;
}

/** Encode 48-bit time as 10 Crockford Base32 chars (big-endian, most significant first). */
function encodeTime(time: number): string {
  let out = '';
  for (let i = TIME_LEN - 1; i >= 0; i--) {
    out += ENCODING.charAt(Math.floor(time / 32 ** i) % 32);
  }
  return out;
}

/** Encode 10 random bytes (80 bits) as 16 chars (5 bits per char). */
function encodeRandom(bytes: number[]): string {
  let out = '';
  let bits = 0;
  let acc = 0;
  for (const byte of bytes) {
    acc = (acc << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ENCODING.charAt((acc >>> (bits - 5)) & 31);
      bits -= 5;
    }
  }
  if (out.length !== RANDOM_LEN) {
    throw new Error(`ULID random encoding produced ${out.length} chars, expected ${RANDOM_LEN}`);
  }
  return out;
}
