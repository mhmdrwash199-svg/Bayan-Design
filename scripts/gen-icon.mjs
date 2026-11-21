#!/usr/bin/env node
/**
 * Generates apps/desktop/src-tauri/icons/icon.ico (required by tauri-build for the
 * Windows resource file). Produces a 32x32 PNG-in-ICO: rounded copper square using
 * the accent family from design.md §2 (no emoji, no unicode glyphs).
 * Re-run any time the icon should change: `node scripts/gen-icon.mjs`.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'apps/desktop/src-tauri/icons/icon.ico');

/** CRC32 (PNG chunk checksum). */
function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

/** Build a 32x32 RGBA PNG: copper vertical gradient, rounded-corner alpha. */
function buildPng(size) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

  const top = [0xc5, 0x8a, 0x57]; // --accent-primary (dark)
  const bottom = [0x70, 0x42, 0x25]; // --accent-pressed family
  const radius = Math.floor(size * 0.22);
  const raw = Buffer.alloc(size * (1 + size * 4));
  for (let y = 0; y < size; y++) {
    const rowStart = y * (1 + size * 4);
    raw[rowStart] = 0; // filter none
    const t = y / (size - 1);
    for (let x = 0; x < size; x++) {
      const px = rowStart + 1 + x * 4;
      // rounded-rect alpha
      const dx = Math.min(x, size - 1 - x);
      const dy = Math.min(y, size - 1 - y);
      const outside = dx < radius && dy < radius && Math.hypot(radius - dx, radius - dy) > radius;
      const alpha = outside ? 0 : 255;
      const shade = 0.12 * Math.sin((x / size) * Math.PI); // subtle horizontal sheen
      raw[px] = Math.max(0, Math.min(255, Math.round(top[0] + (bottom[0] - top[0]) * t + 255 * shade)));
      raw[px + 1] = Math.max(0, Math.min(255, Math.round(top[1] + (bottom[1] - top[1]) * t + 255 * shade)));
      raw[px + 2] = Math.max(0, Math.min(255, Math.round(top[2] + (bottom[2] - top[2]) * t + 255 * shade)));
      raw[px + 3] = alpha;
    }
  }

  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

const png = buildPng(32);
// ICO: ICONDIR (6) + ICONDIRENTRY (16) + PNG data
const dir = Buffer.alloc(6);
dir.writeUInt16LE(0, 0); // reserved
dir.writeUInt16LE(1, 2); // type icon
dir.writeUInt16LE(1, 4); // count
const entry = Buffer.alloc(16);
entry[0] = 32; entry[1] = 32; // width, height
entry[2] = 0; entry[3] = 0; // colors, reserved
entry.writeUInt16LE(1, 4); // planes
entry.writeUInt16LE(32, 6); // bpp
entry.writeUInt32LE(png.length, 8);
entry.writeUInt32LE(22, 12); // data offset
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, Buffer.concat([dir, entry, png]));
console.log(`icon written: ${OUT} (${png.length + 22} bytes)`);
