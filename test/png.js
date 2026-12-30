/* Writes sprites to a PNG so they can be looked at without a browser. */
const zlib = require('zlib'), fs = require('fs');
require('../js/pixel.js'); const { Px, col } = globalThis.RR;
const crcT = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = b => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const b = Buffer.concat([Buffer.from(t), d]), c = Buffer.alloc(4); c.writeUInt32BE(crc(b)); return Buffer.concat([l, b, c]); };
exports.write = (px, file, scale) => {
  scale = scale || 1; const W = px.w * scale, H = px.h * scale, raw = Buffer.alloc((W * 4 + 1) * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) raw.writeUInt32LE(px.d[Math.floor(y / scale) * px.w + Math.floor(x / scale)], y * (W * 4 + 1) + 1 + x * 4);
  const h = Buffer.alloc(13); h.writeUInt32BE(W, 0); h.writeUInt32BE(H, 4); h[8] = 8; h[9] = 6;
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', h), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
};
exports.sheet = (list, cols, bg, gap) => {
  gap = gap == null ? 4 : gap; const w = Math.max(...list.map(p => p.w)) + gap, h = Math.max(...list.map(p => p.h)) + gap, s = new Px(w * cols + gap, h * Math.ceil(list.length / cols) + gap);
  s.d.fill(col(bg || '#2f6f62')); list.forEach((p, i) => s.blit(p, gap + (i % cols) * w, gap + Math.floor(i / cols) * h)); return s;
};
