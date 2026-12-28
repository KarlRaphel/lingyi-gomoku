// Pure Node zlib PNG icon generator for Roguelike Gomoku (no external deps).
// Draws a dark jade tile with golden grid hairlines and twin yin-yang/stone circles.
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';

function crc32(buf) {
  let table = crc32.table;
  if (!table) {
    table = crc32.table = [];
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
  }
  let c = 0xffffffff;
  for (const b of buf) c = table[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function makePng(size) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  let o = 0;
  const r = size * 0.22;
  const g1 = size * 0.35;
  const g2 = size * 0.65;
  const stoneR = size * 0.16;

  for (let y = 0; y < size; y++) {
    raw[o++] = 0;
    for (let x = 0; x < size; x++) {
      const inCorner = (x < r || x > size - r) && (y < r || y > size - r);
      const dx = inCorner ? Math.min(Math.abs(x - r), Math.abs(x - (size - r))) : 0;
      const dy = inCorner ? Math.min(Math.abs(y - r), Math.abs(y - (size - r))) : 0;
      if (Math.hypot(dx, dy) > r * 0.94) {
        raw[o++] = 0; raw[o++] = 0; raw[o++] = 0; raw[o++] = 0;
        continue;
      }

      const t = (x + y) / (2 * size);
      let R = Math.round(12 + 16 * t);
      let G = Math.round(32 + 24 * t);
      let B = Math.round(25 + 18 * t);
      const A = 255;

      // Subtle gold grid lines
      const nearGrid =
        Math.abs(x - g1) < size * 0.012 ||
        Math.abs(x - g2) < size * 0.012 ||
        Math.abs(y - g1) < size * 0.012 ||
        Math.abs(y - g2) < size * 0.012;
      if (nearGrid && x > size * 0.14 && x < size * 0.86 && y > size * 0.14 && y < size * 0.86) {
        R = 196; G = 162; B = 84;
      }

      // Outer gold hairline
      const edge = Math.min(x, y, size - x, size - y);
      if (edge < size * 0.032) {
        R = 201; G = 169; B = 89;
      }

      // Black stone with gold rim at (g1, g1)
      const dBlack = Math.hypot(x - g1, y - g1);
      if (dBlack < stoneR) {
        const hi = Math.hypot(x - (g1 - stoneR * 0.3), y - (g1 - stoneR * 0.3)) / stoneR;
        const v = Math.max(18, Math.round(78 * Math.max(0, 1 - hi)));
        R = v; G = v + 4; B = v + 6;
        if (dBlack > stoneR * 0.86) { R = 212; G = 178; B = 96; }
      }

      // Ivory stone with jade accent at (g2, g2)
      const dWhite = Math.hypot(x - g2, y - g2);
      if (dWhite < stoneR) {
        const hi = Math.hypot(x - (g2 - stoneR * 0.25), y - (g2 - stoneR * 0.25)) / stoneR;
        const v = Math.min(252, Math.round(220 + 32 * Math.max(0, 1 - hi)));
        R = v; G = v - 4; B = v - 12;
        if (dWhite < stoneR * 0.34) { R = 48; G = 162; B = 132; }
      }

      // Crimson burst stone at (g2, g1)
      const dBurst = Math.hypot(x - g2, y - g1);
      if (dBurst < stoneR * 0.82) {
        R = 208; G = 78; B = 64;
        if (dBurst < stoneR * 0.34) { R = 250; G = 216; B = 128; }
      }

      raw[o++] = R; raw[o++] = G; raw[o++] = B; raw[o++] = A;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync('public', { recursive: true });
writeFileSync('public/apple-touch-icon.png', makePng(180));
writeFileSync('public/pwa-192x192.png', makePng(192));
writeFileSync('public/pwa-512x512.png', makePng(512));
writeFileSync(
  'public/favicon.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="#0d211a" stroke="#c9a959" stroke-width="2.5"/>
  <path d="M22 12v40M42 12v40M12 22h40M12 42h40" stroke="#c9a959" stroke-opacity="0.45" stroke-width="1.5"/>
  <circle cx="22" cy="22" r="9" fill="#1b2421" stroke="#e3c97e" stroke-width="1.5"/>
  <circle cx="42" cy="42" r="9" fill="#f7f1e3" stroke="#3fae8f" stroke-width="1.5"/>
  <circle cx="42" cy="22" r="7" fill="#d45242"/>
</svg>\n`
);
console.log('icons written to public/');
