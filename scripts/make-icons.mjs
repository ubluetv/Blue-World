/**
 * make-icons.mjs — gera os ícones PNG do Blue World sem dependências externas.
 * Escreve PNGs válidos (RGBA) desenhando o logótipo BW com um gradiente.
 *
 * Uso: node scripts/make-icons.mjs
 */
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

/** Cria um buffer PNG a partir de pixels RGBA. */
function png(width, height, pixelFn) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    const row = y * (width * 4 + 1);
    raw[row] = 0; // filtro none
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = pixelFn(x, y, width, height);
      const i = row + 1 + x * 4;
      raw[i] = r; raw[i + 1] = g; raw[i + 2] = b; raw[i + 3] = a;
    }
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const t = Buffer.from(type, 'ascii');
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data])) >>> 0);
    return Buffer.concat([len, t, data, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

let crcTable = null;
function crc32(buf) {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c;
    }
  }
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return c ^ 0xffffffff;
}

/** Logótipo: círculo azul com "BW" branco, cantos arredondados. */
function iconPixel(x, y, size) {
  const cx = size / 2, cy = size / 2;
  const r = size * 0.36;
  const dx = x - cx, dy = y - cy;
  const dist = Math.hypot(dx, dy);

  // Cantos arredondados (raio 18%).
  const pad = size * 0.06;
  const corner = size * 0.18;
  const rx = Math.max(pad, Math.min(x, size - pad));
  const ry = Math.max(pad, Math.min(y, size - pad));
  const cdx = Math.max(pad + corner - rx, 0);
  const cdy = Math.max(pad + corner - ry, 0);
  const outside = Math.hypot(cdx, cdy) > corner;

  if (outside) return [2, 6, 23, 0];

  if (dist < r) {
    const t = (x + y) / (size * 2);
    const red = Math.round(14 + (2 - 14) * t);
    const green = Math.round(165 + (132 - 165) * t);
    const blue = Math.round(233 + (199 - 233) * t);
    return [red, green, blue, 255];
  }

  // Letras "BW" desenhadas com retângulos (pixel art simples).
  const unit = size / 16;
  const inB =
    (x >= size * 0.3 && x <= size * 0.43 && y >= size * 0.37 && y <= size * 0.63) ||
    (x >= size * 0.3 && x <= size * 0.47 && (y >= size * 0.37 && y <= size * 0.42 || y >= size * 0.49 && y <= size * 0.54 || y >= size * 0.58 && y <= size * 0.63)) ||
    (x >= size * 0.44 && x <= size * 0.47 && y >= size * 0.42 && y <= size * 0.49) ||
    (x >= size * 0.44 && x <= size * 0.47 && y >= size * 0.54 && y <= size * 0.58);
  const inW =
    (x >= size * 0.5 && x <= size * 0.54 && y >= size * 0.37 && y <= size * 0.63) ||
    (x >= size * 0.62 && x <= size * 0.66 && y >= size * 0.37 && y <= size * 0.63) ||
    (x >= size * 0.54 && x <= size * 0.62 && y >= size * 0.55 && y <= size * 0.63);
  if ((inB || inW) && dist < r * 0.95) return [255, 255, 255, 255];

  return [2, 6, 23, 255];
}

const out = path.resolve('public/icons');
fs.mkdirSync(out, { recursive: true });
for (const size of [192, 512]) {
  const file = path.join(out, `icon-${size}.png`);
  fs.writeFileSync(file, png(size, size, (x, y, w, h) => iconPixel(x, y, w, h)));
  console.log('ICON', file);
}
