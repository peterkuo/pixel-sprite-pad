// Original 16x16 pixel sprout-slime artwork icon for Pixel Art Pad.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n >>> 0);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([u32(data.length), input, u32(crc32(input))]);
}

const sprite = [
  '................',
  '................',
  '.......K..K.....',
  '......KP..MK....',
  '.......KGGK.....',
  '......KKKKKK....',
  '....KKMMMMMMKK..',
  '...KMMGGGGGGMMK.',
  '..KMGGKGGGGKGGMK',
  '..KGGWGGGGGGWGGK',
  '..KGBBGGGGGGGBGK',
  '..KDGGGGGGGGGGDK',
  '...KDDDDDDDDDDK.',
  '....KKKKKKKKKK..',
  '................',
  '................'
];

const colorMap = {
  '.': 0x345747,
  'K': 0x1e2c25,
  'D': 0x4b745d,
  'G': 0x89b796,
  'M': 0xc8e0c9,
  'P': 0xedf5e9,
  'W': 0xfffef9,
  'B': 0xdfae99
};

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const pad = n * 0.14;
  const inner = n - pad * 2;
  for (let y = 0; y < n; y++) {
    const rowStart = y * (n * 3 + 1) + 1;
    for (let x = 0; x < n; x++) {
      let color = 0x345747;
      if (x >= pad && x < n - pad && y >= pad && y < n - pad) {
        const sx = Math.min(15, Math.floor(((x - pad) / inner) * 16));
        const sy = Math.min(15, Math.floor(((y - pad) / inner) * 16));
        color = colorMap[sprite[sy][sx]] ?? 0x345747;
      }
      data.writeUIntBE(color, rowStart + x * 3, 3);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(n), u32(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
console.log('Generated Pixel Art Pad icons (180, 192, 512).');
