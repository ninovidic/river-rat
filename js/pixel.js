/* River Rat - pixel: a tiny pixel-art kit. Shapes are drawn at sprite size with one light source,
   hue-shifted colour ramps and automatic outlines, then scaled up. Works without a DOM. */
(function (root) {
'use strict';
const RR = root.RR = root.RR || {};

/* ---------- colour ---------- */
const cache = {};
/* '#rrggbb' or '#rrggbbaa' to the packed form used by image data */
function col(c) {
  if (typeof c === 'number') return c;
  if (cache[c] != null) return cache[c];
  const n = parseInt(c.slice(1, 7), 16), a = c.length > 7 ? parseInt(c.slice(7, 9), 16) : 255;
  return cache[c] = ((a << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0;
}
const parts = v => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, v >>> 24];
const pack = (r, g, b, a) => ((((a == null ? 255 : a) & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)) >>> 0;
function mix(a, b, t) {
  const p = parts(col(a)), q = parts(col(b));
  return pack(Math.round(p[0] + (q[0] - p[0]) * t), Math.round(p[1] + (q[1] - p[1]) * t), Math.round(p[2] + (q[2] - p[2]) * t), Math.round(p[3] + (q[3] - p[3]) * t));
}
const INK = '#20132b', SHADE = '#341552', WARM = '#fff0b8';
const ramps = {};
/* Five tones, dark to light. Shadows lean purple, highlights lean warm. */
function ramp(c) {
  if (Array.isArray(c)) return c;
  if (ramps[c]) return ramps[c];
  return ramps[c] = [mix(c, SHADE, 0.6), mix(c, SHADE, 0.33), col(c), mix(c, WARM, 0.28), mix(c, WARM, 0.55)];
}

/* ---------- canvas of packed pixels ---------- */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const LX = -0.46, LY = -0.66, LZ = 0.59;

class Px {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint32Array(w * h); this.s = false; }
  get(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.d[y * this.w + x]; }
  dot(x, y, c) {
    x = Math.round(x); y = Math.round(y); c = col(c);
    if (y < 0 || y >= this.h) return this;
    if (x >= 0 && x < this.w) this.d[y * this.w + x] = c;
    if (this.s) { const m = this.w - 1 - x; if (m >= 0 && m < this.w) this.d[y * this.w + m] = c; }
    return this;
  }
  one(x, y, c) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; }
  twice(fn) { fn(false); if (this.s) fn(true); }
  rect(x, y, w, h, c) {
    c = col(c);
    this.twice(m => { const x0 = m ? this.w - x - w : x; for (let j = y; j < y + h; j++) for (let i = x0; i < x0 + w; i++) this.one(i, j, c); });
    return this;
  }
  /* flat ellipse */
  ell(cx, cy, rx, ry, c) {
    c = col(c);
    this.twice(m => { const x0 = m ? this.w - 1 - cx : cx;
      for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(x0 - rx); x <= x0 + rx; x++) { const a = (x - x0) / rx, b = (y - cy) / ry; if (a * a + b * b <= 1.02) this.one(x, y, c); } });
    return this;
  }
  /* lit ellipse. o.lift brightens, o.dith sets dithering, o.only paints over existing pixels */
  orb(cx, cy, rx, ry, c, o) {
    const r = ramp(c), n = r.length; o = o || {};
    const lift = o.lift || 0, dith = o.dith == null ? 0.55 : o.dith;
    this.twice(m => { const x0 = m ? this.w - 1 - cx : cx;
      for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(x0 - rx); x <= x0 + rx; x++) {
        const a = (x - x0) / rx, b = (y - cy) / ry, q = a * a + b * b;
        if (q > 1.02 || x < 0 || y < 0 || x >= this.w || y >= this.h) continue;
        if (o.only && !this.d[y * this.w + x]) continue;
        const l = a * LX + b * LY + Math.sqrt(Math.max(0, 1 - q)) * LZ;
        let k = (l * 0.62 + 0.42 + lift) * n + (BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * dith;
        k = k < 0 ? 0 : k >= n ? n - 1 : k | 0;
        this.d[y * this.w + x] = r[k];
      } });
    return this;
  }
  /* polygon; c is one colour, or a ramp source with o.dir = 'v' (light on top) or 'h' (light on the left) */
  poly(pts, c, o) {
    const shaded = o && o.dir, r = shaded ? ramp(c) : null, flat = shaded ? 0 : col(c);
    this.twice(m => {
      const P = m ? pts.map(p => [this.w - 1 - p[0], p[1]]) : pts, ys = P.map(p => p[1]), xs = P.map(p => p[0]);
      const y0 = Math.min(...ys), y1 = Math.max(...ys), x0 = Math.min(...xs), x1 = Math.max(...xs);
      for (let y = Math.floor(y0); y <= y1; y++) {
        const hit = [];
        for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; if ((a[1] <= y + 0.01) !== (b[1] <= y + 0.01)) hit.push(a[0] + (y + 0.01 - a[1]) * (b[0] - a[0]) / (b[1] - a[1])); }
        hit.sort((a, b) => a - b);
        for (let k = 0; k + 1 < hit.length; k += 2) for (let x = Math.round(hit[k]); x <= Math.round(hit[k + 1]); x++) {
          let v = flat;
          if (shaded) { const t = o.dir === 'h' ? (x - x0) / (x1 - x0 || 1) : (y - y0) / (y1 - y0 || 1); let q = (1 - t) * 0.95 * r.length + (BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * 0.8; v = r[q < 0 ? 0 : q >= r.length ? r.length - 1 : q | 0]; }
          this.one(x, y, v);
        }
      }
    });
    return this;
  }
  line(x0, y0, x1, y1, c, t) {
    c = col(c); t = t || 1;
    this.twice(m => { const a = m ? this.w - 1 - x0 : x0, b = m ? this.w - 1 - x1 : x1, n = Math.max(1, Math.ceil(Math.max(Math.abs(b - a), Math.abs(y1 - y0)) * 1.5));
      for (let i = 0; i <= n; i++) this.brush(a + (b - a) * i / n, y0 + (y1 - y0) * i / n, t, c); });
    return this;
  }
  brush(x, y, t, c) {
    if (t <= 1) { this.one(Math.round(x), Math.round(y), c); return; }
    const r = t / 2;
    for (let j = Math.floor(y - r); j <= y + r; j++) for (let i = Math.floor(x - r); i <= x + r; i++) if ((i - x) * (i - x) + (j - y) * (j - y) <= r * r + 0.1) this.one(i, j, c);
  }
  /* curved stroke from (x0,y0) to (x1,y1) bending to (cx,cy); t1 = end thickness for a taper; ramp colours shade it */
  curve(x0, y0, cx, cy, x1, y1, c, t, t1) {
    const r = Array.isArray(c) ? c : null, f = r ? 0 : col(c); t = t || 1; if (t1 == null) t1 = t;
    this.twice(m => { const M = x => m ? this.w - 1 - x : x, n = Math.ceil((Math.abs(x1 - x0) + Math.abs(y1 - y0) + Math.abs(cx - x0) + Math.abs(cy - y0)) * 1.2) + 2;
      for (let pass = 0; pass < (r ? 2 : 1); pass++) for (let i = 0; i <= n; i++) {
        const u = i / n, v = 1 - u, x = v * v * x0 + 2 * u * v * cx + u * u * x1, y = v * v * y0 + 2 * u * v * cy + u * u * y1, w = t + (t1 - t) * u;
        if (!r) this.brush(M(x), y, w, f);
        else if (!pass) this.brush(M(x), y, w, r[1]);
        else this.brush(M(x) - w * 0.12, y - w * 0.16, w * 0.62, r[2]);
      } });
    return this;
  }
  text(x, y, rows, c) { c = col(c); rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] !== ' ' && row[i] !== '.') this.one(x + i, y + j, c); }); return this; }
  /* draws a part on its own layer, outlines it and lays it over the picture */
  part(fn, o) {
    o = o || {};
    const q = new Px(this.w, this.h); q.s = !!o.sym;
    fn(q); q.s = false;
    if (o.line !== null) q.outline(o.line || INK);
    return this.blit(q, 0, 0);
  }
  sym(fn) { const s = this.s; this.s = true; fn(this); this.s = s; return this; }
  outline(c, thick) {
    c = col(c); const { w, h, d } = this, add = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!d[y * w + x]) {
      if (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1) || (thick && (this.get(x - 1, y - 1) || this.get(x + 1, y + 1) || this.get(x + 1, y - 1) || this.get(x - 1, y + 1)))) add.push(y * w + x);
    }
    for (const i of add) d[i] = c;
    return this;
  }
  /* a light edge on pixels whose upper-left neighbour is empty: separates dark sprites from dark walls */
  rim(c, dx, dy) {
    c = col(c); const { w, h } = this, add = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (this.d[y * w + x] && !this.get(x + (dx || 0), y + (dy == null ? -1 : dy))) add.push(y * w + x);
    for (const i of add) this.d[i] = c;
    return this;
  }
  blit(q, x, y, flip) {
    for (let j = 0; j < q.h; j++) for (let i = 0; i < q.w; i++) {
      const c = q.d[j * q.w + (flip ? q.w - 1 - i : i)]; if (!c) continue;
      const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= this.w || Y >= this.h) continue;
      const a = c >>> 24;
      this.d[Y * this.w + X] = a === 255 || !this.d[Y * this.w + X] ? c : mix(this.d[Y * this.w + X], (c | 0xff000000) >>> 0, a / 255);
    }
    return this;
  }
  /* replace every pixel through a function (colour, x, y) => colour */
  map(fn) { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { const i = y * this.w + x; if (this.d[i]) this.d[i] = fn(this.d[i], x, y); } return this; }
  clone() { const q = new Px(this.w, this.h); q.d.set(this.d); return q; }
  toCanvas(scale, canvas) {
    scale = scale || 1;
    const c = canvas || document.createElement('canvas');
    if (c.width !== this.w * scale || c.height !== this.h * scale) { c.width = this.w * scale; c.height = this.h * scale; }
    const g = c.getContext('2d');
    if (scale === 1) { g.putImageData(new ImageData(new Uint8ClampedArray(this.d.buffer.slice(0)), this.w, this.h), 0, 0); return c; }
    const im = g.createImageData(c.width, c.height), out = new Uint32Array(im.data.buffer), W = c.width;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { const v = this.d[y * this.w + x]; if (!v) continue; for (let j = 0; j < scale; j++) out.fill(v, (y * scale + j) * W + x * scale, (y * scale + j) * W + x * scale + scale); }
    g.putImageData(im, 0, 0);
    return c;
  }
}

RR.Px = Px; RR.col = col; RR.mix = mix; RR.ramp = ramp; RR.parts = parts; RR.pack = pack; RR.INK = INK; RR.BAYER = BAYER;
})(typeof window !== 'undefined' ? window : globalThis);
