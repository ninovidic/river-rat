/* River Rat - title lettering (water for "River", cheese for "Rat") and the pixel frames
   that every panel and button is cut from. */
(function (root) {
'use strict';
const RR = root.RR, { Px, mix, ramp, INK, BAYER, col } = RR;
const L = {
  R: ['#########..', '###########', '####...####', '####...####', '####...####', '##########.', '#########..', '####.####..', '####..####.', '####...####', '####...####', '####...####', '####...####'],
  I: ['#######', '#######', '.#####.', '..####.', '..####.', '..####.', '..####.', '..####.', '..####.', '..####.', '.#####.', '#######', '#######'],
  V: ['####...####', '####...####', '####...####', '####...####', '####...####', '####...####', '####...####', '.###...###.', '.####.####.', '..###.###..', '..#######..', '...#####...', '....###....'],
  E: ['###########', '###########', '####.......', '####.......', '####.......', '#########..', '#########..', '####.......', '####.......', '####.......', '####.......', '###########', '###########'],
  A: ['...#####...', '..#######..', '.#########.', '.####.####.', '####...####', '####...####', '####...####', '###########', '###########', '####...####', '####...####', '####...####', '####...####'],
  T: ['###########', '###########', '###########', '...#####...', '...#####...', '...#####...', '...#####...', '...#####...', '...#####...', '...#####...', '...#####...', '...#####...', '...#####...']
};
/* smooth doubling: corners get rounded, straight edges stay straight */
function double(m) {
  const h = m.length, w = m[0].length, at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && m[y][x] === '#', o = [];
  for (let y = 0; y < h; y++) { const a = [], b = []; for (let x = 0; x < w; x++) { const P = at(x, y), A = at(x, y - 1), B = at(x + 1, y), C = at(x - 1, y), D = at(x, y + 1); a.push(C === A && C !== D && A !== B ? A : P, A === B && A !== C && B !== D ? B : P); b.push(D === C && D !== B && C !== A ? C : P, B === D && B !== A && D !== C ? B : P); } o.push(a, b); }
  return o;
}
const cache = {};
/* kind: 'water' | 'cheese'. phase moves the waterline, bite takes a chunk out of the stem */
RR.titleLetter = function (ch, kind, phase, bite) {
  phase = phase || 0; const key = ch + kind + phase + (bite || ''); if (cache[key]) return cache[key];
  const m = double(L[ch]), h = m.length, w = m[0].length, dep = 5, p = new Px(w + 4, h + dep + 4), at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && m[y][x];
  if (bite) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (const [bx, by, r] of [[17.5, 13, 3.1], [18, 18, 4], [17, 22.5, 3]]) if (Math.hypot(x - bx, y - by) < r) m[y][x] = false; }
  const cs = kind === 'water' ? ['#ecfffb', '#a9f1e6', '#5fd6cf', '#2fa9b5', '#1f7d98'] : ['#fff6c4', '#ffe27a', '#ffc93c', '#f7a62b', '#e0801f'], side = kind === 'water' ? ['#155a78', '#0e3f5c'] : ['#9c4a1a', '#6d2d18'];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (at(x, y)) for (let d = 1; d <= dep; d++) p.one(x + 2, y + 2 + d, col(d > dep - 2 ? side[1] : side[0]));
  const holes = kind === 'cheese' ? [[4, 5, 2.2], [17, 9, 1.8], [6, 17, 2.4], [18, 19, 2.6], [11, 13, 1.6], [12, 23, 1.7], [15, 2, 1.4]] : [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (at(x, y)) {
    let v = y / (h - 1) * 3.6 + (BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * 0.8;
    if (kind === 'water') { const line = 11 + Math.sin(x * 0.55 + phase * 0.785) * 1.6; v = y < line - 1 ? y / line * 1.1 : y < line + 0.6 ? 0 : 2.2 + (y - line) / (h - line) * 2.2 + (BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * 0.7; }
    let c = cs[Math.max(0, Math.min(4, Math.round(v)))];
    if (!at(x, y - 1) || !at(x - 1, y)) c = mix(cs[0], '#ffffff', 0.5); else if (!at(x + 1, y)) c = cs[4];
    for (const [hx, hy, r] of holes) { const d = Math.hypot(x - hx, y - hy); if (d < r) c = y < hy ? '#b8571a' : '#d9761f'; else if (d < r + 1 && y > hy && at(x, y + 1)) c = cs[0]; }
    p.one(x + 2, y + 2, col(c));
  }
  p.outline(INK, 1); return cache[key] = p;
};
/* a tail to underline the name with */
RR.titleTail = function () {
  const p = new Px(116, 22), pts = []; for (let i = 0; i <= 200; i++) { const u = i / 200; pts.push([4 + u * 106, 11 + Math.sin(u * 7.2 + 0.4) * 5 * (0.45 + u * 0.7), 2.4 * (1 - u * 0.72)]); }
  for (const [x, y, r] of pts) p.ell(x, y, r, r, '#c9646f'); for (const [x, y, r] of pts) p.ell(x, y - 0.6, Math.max(0.5, r - 0.9), Math.max(0.5, r - 0.9), '#f5a3a0');
  for (let i = 0; i < 190; i += 7) { const [x, y, r] = pts[i]; if (r > 1) p.rect(Math.round(x), Math.round(y - r + 1), 1, Math.round(r * 1.6), '#c9646f'); } p.outline(INK, 1); return p;
};

/* ---------- frames: 16x16 tiles, cut in 5 / 6 / 5 ---------- */
/* face, highlight, shade, base (thick bottom edge) */
const F = {
  panel: ['#38244e', '#543a70', '#2b1a3e', '#1f122e'], dark: ['#251634', '#38244e', '#1d1029', '#170c21'], tile: ['#46305f', '#6b4d88', '#38244e', '#27183a'], tip: ['#2a1a3c', '#e9d7b8', '#2a1a3c', '#b99a6b'],
  red: ['#dd3a50', '#ff7a80', '#b82742', '#7d1534'], blue: ['#2f7fc4', '#6fb9ef', '#2465a5', '#163f73'], green: ['#36a35f', '#7bdc90', '#278049', '#165434'], gold: ['#f5ae2e', '#ffe58a', '#d98a1f', '#8f4f14'], grey: ['#5c4a78', '#8570a6', '#483861', '#2c2041'], cream: ['#f6e7cf', '#ffffff', '#dcc4a3', '#a98560'],
  common: ['#46305f', '#8fa3c0', '#38244e', '#5d6f8c'], uncommon: ['#46305f', '#6fdc8c', '#38244e', '#2f8a52'], rare: ['#46305f', '#e48bff', '#38244e', '#9240b8'], legendary: ['#4e3357', '#fff0a8', '#3d2748', '#d99a1f'], wood: ['#8a4f2c', '#c98549', '#6d3b22', '#4a2417'], glass: ['#1b102799', '#ffffff22', '#1b102799', '#120a1cbb'],
  charm: ['#9a5c16', '#ffc04d', '#ffc04d', '#e0891a'], trick: ['#1c5c9c', '#63c0ff', '#63c0ff', '#2f8fdc'], perk: ['#8a2a6e', '#ff8ad8', '#ff8ad8', '#cf4aa4'], level: ['#1d6f43', '#6fe39a', '#6fe39a', '#33a562']
};
RR.FRAMES = Object.keys(F);
RR.frame = function (name) {
  const [f, hi, lo, base] = F[name], p = new Px(16, 16), flat = name === 'tip' || name === 'glass';
  p.rect(0, 0, 16, 16, f); p.rect(0, 1, 16, 1, hi); p.rect(1, 0, 1, 16, hi); p.rect(14, 0, 1, 16, flat ? hi : lo); p.rect(0, 13, 16, 2, base); if (!flat) p.rect(0, 12, 16, 1, lo); else { p.rect(0, 13, 16, 1, f); p.rect(1, 13, 1, 1, hi); p.rect(14, 13, 1, 1, hi); }
  p.one(2, 2, col(hi)); if (!flat) { p.one(13, 2, col(lo)); }
  /* ink outline with stepped corners */
  const I = col(name === 'glass' ? '#120a1ccc' : INK); for (let i = 0; i < 16; i++) { p.one(i, 0, I); p.one(i, 15, I); p.one(0, i, I); p.one(15, i, I); }
  for (const [x, y] of [[0, 0], [1, 0], [0, 1], [15, 0], [14, 0], [15, 1], [0, 15], [1, 15], [0, 14], [15, 15], [14, 15], [15, 14]]) p.d[y * 16 + x] = 0;
  for (const [x, y] of [[1, 1], [14, 1], [1, 14], [14, 14]]) p.one(x, y, I);
  return p;
};
})(typeof window !== 'undefined' ? window : globalThis);
