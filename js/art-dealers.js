/* River Rat - portraits: every dealer, drawn at 64x64 with five expressions
   (idle, blink, talk, happy, hurt). */
(function (root) {
'use strict';
const RR = root.RR, { Px, mix, INK } = RR;
const ART = RR.ART = {};
const C = 31.5;

/* ---------- shared parts ---------- */
function suit(p, o) {
  o = o || {};
  const s = o.sleeve || '#f3ead8', v = o.vest || '#b3324a', t = o.tie || '#20132b';
  p.part(q => q.poly([[3, 66], [6, 57], [14, 51], [22, 48], [41, 48], [49, 51], [57, 57], [60, 66]], s, { dir: 'v' }));
  p.part(q => { q.poly([[13, 66], [15, 53], [23, 48], [27, 48], [31, 60], [32, 60], [36, 48], [40, 48], [48, 53], [50, 66]], v, { dir: 'v' }); });
  p.poly([[27, 48], [36, 48], [32, 59], [31, 59]], '#fff7e6');
  p.line(27, 49, 31, 60, mix(v, '#ffffff', 0.25)); p.line(36, 49, 32, 60, mix(v, INK, 0.35));
  if (!o.noTie) p.part(q => { q.poly([[23, 47], [30, 50], [30, 52], [23, 56]], t, { dir: 'v' }); q.poly([[40, 47], [33, 50], [33, 52], [40, 56]], t, { dir: 'v' }); q.rect(30, 49, 4, 5, mix(t, '#ffffff', 0.18)); });
}
/* left eye at (x,y), the right one is mirrored */
function eyes(p, x, y, r, e, o) {
  o = o || {};
  const lid = o.lid || INK, ry = o.ry || r;
  if (e === 'blink') { p.sym(q => { q.ell(x, y, r, ry, o.skin || '#00000000'); q.curve(x - r, y, x, y + 2.5, x + r, y, lid, 1.6); }); return; }
  if (e === 'happy') { p.sym(q => q.curve(x - r, y + 1.5, x, y - r * 1.5, x + r, y + 1.5, lid, 2)); return; }
  if (e === 'hurt') { p.sym(q => { q.line(x - r, y - r * 0.8, x + r * 0.7, y, lid, 2); q.line(x - r, y + r * 0.8, x + r * 0.7, y, lid, 2); }); return; }
  p.part(q => q.ell(x, y, r, ry, o.white || '#fffaf0'), { sym: true, line: o.ring || INK });
  const look = o.look || 0, ir = o.ir || r * 0.62;
  p.sym(q => {
    if (o.iris) q.ell(x + look, y + (o.dy || 0), ir + 1, Math.min(ry, ir + 1), o.iris);
    if (o.slit) { const sx = Math.round(x + look), sh = Math.min(ry - 1, ir + 0.5); q.line(sx, y - sh, sx, y + sh, INK, 1); if (ir > 2.8) q.line(sx + 1, y - sh + 1.5, sx + 1, y + sh - 1.5, INK, 1); } else q.ell(x + look, y + (o.dy || 0), ir * (o.iris ? 0.62 : 1), ir * (o.iris ? 0.62 : 1), INK);
  });
  const gl = Math.max(1, Math.round(r / 3.5));
  p.rect(Math.round(x + look - ir * 0.7), Math.round(y - ir * 0.8), gl, gl, '#ffffff'); p.rect(Math.round(63 - x - look - ir * 0.7), Math.round(y - ir * 0.8), gl, gl, '#ffffff');
  if (o.half) p.sym(q => { for (let j = -ry - 1; j < -ry + ry * 2 * o.half; j++) for (let i = -r - 1; i <= r + 1; i++) if ((i * i) / (r * r) + (j * j) / (ry * ry) <= 1.35) q.dot(x + i, y + j, o.skin); q.line(x - r, y - ry + ry * 2 * o.half, x + r, y - ry + ry * 2 * o.half, INK); });
  if (o.brow) p.sym(q => q.line(x - r - 1, y - ry - 2 - (o.sad ? -1.5 : o.angry ? 1 : 0), x + r, y - ry - 2 + (o.angry ? 2.5 : o.sad ? -1.5 : 0), o.brow, o.browT || 2.4));
}
function mouth(p, y, w, e, o) {
  o = o || {}; const x = o.x || C, c = o.c || INK;
  if (e === 'talk') { p.part(q => { q.ell(x, y + 1, w * 0.55, 3.4, '#5b1a33'); q.ell(x, y + 3, w * 0.34, 1.4, '#ff7d8f'); }, { line: c }); }
  else if (e === 'happy') { p.part(q => { q.poly([[x - w, y - 1], [x + w, y - 1], [x + w * 0.6, y + 4], [x - w * 0.6, y + 4]], '#5b1a33'); q.ell(x, y + 3.4, w * 0.5, 1.5, '#ff7d8f'); if (o.teeth !== 0) q.rect(Math.round(x - w * 0.7), Math.round(y - 1), Math.round(w * 1.4), 2, '#fffaf0'); }, { line: c }); }
  else if (e === 'hurt') { for (let i = -w; i < w; i += 3) { p.line(x + i, y + 1 + (i / 3 & 1 ? 1.5 : -0.5), x + i + 3, y + 1 + (i / 3 & 1 ? -0.5 : 1.5), c, 1.4); } }
  else p.curve(x - w, y - 0.5, x + (o.skew || 0), y + (o.dip == null ? 3.5 : o.dip), x + w, y - 0.5 - (o.smirk || 0), c, 1.4);
}
const whisk = (p, x, y, c) => p.sym(q => { q.line(x, y, x - 9, y - 2, c); q.line(x, y + 2, x - 9, y + 3, c); });

/* ---------- regulars ---------- */
ART.fish = (p, e) => {
  const o = '#ff9a3c';
  p.part(q => { q.poly([[26, 3], [33, 0], [40, 5], [40, 14], [24, 14]], '#ffc04d', { dir: 'v' }); q.line(29, 4, 28, 12, '#d9661f'); q.line(34, 3, 34, 12, '#d9661f'); });
  p.part(q => q.poly([[12, 30], [1, 22], [0, 32], [3, 41], [12, 38]], '#ffc04d', { dir: 'v' }), { sym: true });
  p.sym(q => { q.line(2, 27, 11, 32, '#d9661f'); q.line(2, 34, 11, 35, '#d9661f'); });
  suit(p, { vest: '#2d7fb8', tie: '#e63950' });
  p.part(q => { q.orb(C, 29, 21, 20, o); q.orb(C, 38, 13, 9, '#ffe2a8', { lift: 0.1, only: 1 }); });
  for (const [x, y] of [[20, 14], [25, 11], [38, 11], [43, 14], [31, 13]]) p.curve(x - 2, y, x, y + 3, x + 2, y, '#d9661f', 1);
  eyes(p, 17, 24, 8, e, { skin: '#ffb35c', iris: '#37b6c9', ir: 3.6, look: 1.5 });
  p.part(q => { if (e === 'talk' || e === 'happy') { q.ell(C, 41, 5.5, 5, '#ff7d6b'); q.ell(C, 41, 3.2, 3, '#5b1a33'); } else if (e === 'hurt') { q.ell(C, 42, 6, 2.4, '#ff7d6b'); q.rect(28, 42, 8, 1, '#5b1a33'); } else { q.ell(C, 41, 4.5, 3.6, '#ff7d6b'); q.ell(C, 41, 2, 1.4, '#5b1a33'); } });
  p.part(q => q.rect(41, 55, 10, 7, '#fffaf0')); p.rect(43, 57, 6, 1, '#e63950'); p.rect(43, 59, 4, 1, '#8b8194');
  p.part(q => { q.ell(9, 10, 2, 3, '#7fd8f0'); }); p.dot(8, 9, '#ffffff');
};
ART.donkey = (p, e) => {
  const f = '#8d8496';
  p.part(q => q.poly([[15, 22], [6, 14], [4, 2], [8, 0], [16, 7], [23, 16]], f, { dir: 'h' }), { sym: true });
  p.sym(q => q.poly([[15, 18], [9, 12], [7, 4], [13, 9], [19, 16]], '#e3a7ab'));
  suit(p, { vest: '#c96a2b', tie: '#2f7f5f' });
  p.part(q => { q.orb(C, 24, 14, 15, f); q.orb(C, 34, 12, 13, f); });
  p.part(q => q.orb(C, 42, 14, 9.5, '#efe3da'));
  p.part(q => { q.poly([[24, 13], [26, 2], [30, 6], [33, 0], [35, 6], [39, 3], [39, 13], [32, 18]], '#4b3b57', { dir: 'v' }); });
  eyes(p, 23, 24, 5, e, { skin: f, look: 1, half: 0.3, brow: '#4b3b57', sad: 1 });
  p.sym(q => q.ell(26, 39, 1.8, 1.4, '#5b3a52'));
  if (e === 'idle' || e === 'blink') { p.curve(22, 45, C, 48.5, 41, 45, INK, 1.4); p.part(q => { q.rect(28, 46, 4, 5, '#fffaf0'); q.rect(32, 46, 4, 5, '#fffaf0'); }); p.line(31.6, 46, 31.6, 50, INK); }
  else { mouth(p, 45, 7, e); if (e !== 'hurt') { p.rect(29, 44, 3, 3, '#fffaf0'); p.rect(32, 44, 3, 3, '#fff'); p.line(31.6, 44, 31.6, 46, '#8b8194'); } }
};
ART.pigeon = (p, e) => {
  const g = '#8fa3c0';
  suit(p, { vest: '#4d5a86', tie: '#ff8f3a' });
  p.part(q => { q.orb(C, 46, 15, 12, '#5aa88f'); });
  for (let i = 0; i < 5; i++) p.sym(q => q.curve(20 + i * 2, 41 + i, 25, 48 + i, C, 49 + i, i & 1 ? '#8a5fc0' : '#3f8f8a', 1.2));
  p.part(q => q.orb(C, 24, 17, 18, g));
  p.orb(C, 13, 10, 5, mix(g, '#ffffff', 0.25), { only: 1 });
  p.part(q => { q.curve(30, 7, 30, 2, 26, 0, g, 3, 1); q.curve(33, 7, 34, 2, 38, 1, g, 3, 1); });
  eyes(p, 20, 22, 6.5, e, { skin: g, white: '#ff9d2e', ir: 3, look: 1 });
  p.part(q => { q.poly([[25, 28], [38, 28], [40, 33], [32, e === 'talk' || e === 'happy' ? 37 : 41], [23, 33]], '#ffc04d', { dir: 'v' }); });
  if (e === 'talk' || e === 'happy') p.part(q => q.poly([[27, 38], [36, 38], [32, 44]], '#d98a2b', { dir: 'v' }));
  p.part(q => q.ell(28, 28, 4, 2.6, '#fff4e2'), { sym: true });
};
ART.turtle = (p, e) => {
  const g = '#7fb356';
  p.part(q => { q.orb(C, 44, 30, 24, '#8a5a3a'); });
  p.part(q => { q.orb(C, 46, 26, 22, '#b57c46'); }, { line: '#5d3526' });
  p.sym(q => { q.line(24, 25, 12, 33, '#5d3526', 1.4); q.line(12, 33, 15, 44, '#5d3526', 1.4); q.line(12, 33, 7, 36, '#5d3526', 1.4); q.line(15, 44, 6, 50, '#5d3526', 1.4); });
  suit(p, { vest: '#6a4a8a', tie: '#d9a441' });
  p.part(q => { q.orb(C, 26, 16, 18, g); q.orb(C, 34, 17, 10, g); });
  p.orb(C, 38, 11, 6, '#b9d488', { only: 1 });
  for (const [x, y] of [[26, 11], [35, 10], [31, 14], [22, 15], [40, 14]]) p.ell(x, y, 1.6, 1.2, '#5c8a3f');
  eyes(p, 23, 24, 5.6, e, { skin: g, look: 0.5, half: 0.42 });
  if (e !== 'hurt' && e !== 'happy') p.part(q => { q.ell(23, 24.5, 7.6, 7.2, '#d9a441'); q.ell(23, 24.5, 5.8, 5.4, '#00000000'); }, { sym: true, line: null });
  p.part(q => q.poly([[15, 16], [23, 12], [28, 15], [22, 17]], '#fffaf0', { dir: 'v' }), { sym: true });
  p.line(30, 24, 33, 24, '#d9a441', 1.5);
  p.sym(q => q.dot(29, 32, INK));
  mouth(p, 38, 9, e, { dip: 2, teeth: 0 });
  p.sym(q => q.curve(17, 31, 15, 35, 18, 38, '#5c8a3f', 1));
};
ART.raccoon = (p, e) => {
  const f = '#8c8a99';
  p.part(q => { q.curve(50, 58, 66, 44, 56, 26, f, 12, 8); });
  for (const [x, y, a] of [[57, 46, 5], [59, 38, 5], [58, 31, 4]]) p.line(x - a, y, x + a, y - 2, '#3b3148', 3);
  p.part(q => { q.poly([[13, 20], [11, 5], [15, 3], [26, 11]], f, { dir: 'v' }); }, { sym: true });
  p.sym(q => q.poly([[15, 16], [14, 8], [21, 12]], '#3b3148'));
  suit(p, { vest: '#3f6b57', tie: '#ffc04d' });
  p.part(q => { q.orb(C, 26, 19, 16, f); q.orb(C, 34, 17, 10, '#e8e4ea'); });
  p.orb(C, 14, 5, 6, '#e8e4ea', { only: 1 });
  p.sym(q => q.poly([[12, 24], [20, 18], [30, 23], [28, 31], [18, 32], [11, 30]], '#3b3148'));
  p.sym(q => q.curve(13, 20, 20, 14, 29, 20, '#e8e4ea', 2.2));
  eyes(p, 21.5, 25, 4.6, e, { skin: '#3b3148', look: 1, lid: '#e8e4ea', iris: '#d9a441', ir: 2.6 });
  p.part(q => q.orb(C, 34, 9, 6.5, '#fffaf0')); p.part(q => q.ell(C, 31, 3.4, 2.4, INK)); p.dot(30, 30, '#8b8194');
  mouth(p, 37, 5, e, { smirk: 1.5 });
  whisk(p, 20, 34, '#fffaf0');
};
ART.armadillo = (p, e) => {
  const s = '#a98f9a', k = '#e3b49c', d = '#5f4766';
  p.part(q => q.poly([[17, 20], [6, 13], [3, 3], [8, 0], [18, 4], [25, 14]], k, { dir: 'v' }), { sym: true });
  p.sym(q => q.poly([[17, 16], [9, 10], [8, 4], [15, 6], [21, 13]], '#c9808a'));
  suit(p, { vest: '#d08a35', tie: '#3a4f8a' });
  p.part(q => { q.orb(C, 27, 16, 14, k); });
  p.part(q => { q.orb(C, 18, 19, 14, s); q.rect(8, 21, 48, 14, '#00000000'); q.poly([[13, 21], [50, 21], [45, 24], [C, 26], [18, 24]], s, { dir: 'h' }); });
  for (let i = 0; i < 4; i++) p.curve(14 + i * 1.4, 20 - i * 4.2, C, 25 - i * 4.4, 49 - i * 1.4, 20 - i * 4.2, d, 1.2);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 6 - (r > 2 ? 2 : 0); i++) { const x = (r > 2 ? 22 : 16.5) + i * 6 + (r & 1) * 3; if (x < 47 - r) p.dot(x, 20 - r * 4.3 + 2.2 - Math.abs(x - C) * 0.09, mix(s, '#fff0b8', 0.55)); }
  eyes(p, 21.5, 29, 4.6, e, { skin: k, look: 1 });
  p.part(q => { q.poly([[25, 30], [38, 30], [36, 45], [C, 48], [27, 45]], k, { dir: 'h' }); q.orb(C, 44, 5.4, 4.4, k); });
  p.part(q => q.orb(C, 44, 3.2, 2.4, '#4b2f3b')); p.dot(30, 43, '#ffffff');
  for (let i = 0; i < 3; i++) p.line(28, 34 + i * 3, 35, 34 + i * 3, mix(k, '#341552', 0.3));
  if (e === 'talk' || e === 'happy') p.part(q => { q.ell(C, 49, 3.6, 2.2, '#5b1a33'); }); else if (e === 'hurt') p.curve(27, 50, C, 47, 36, 50, INK, 1.4);
};
ART.goat = (p, e) => {
  const w = '#f1e9dd';
  p.part(q => { q.curve(24, 13, 20, 0, 6, 2, RR.ramp('#a98d6a'), 7, 3); q.curve(6, 2, 0, 6, 4, 13, RR.ramp('#a98d6a'), 4, 1.6); }, { sym: true });
  p.sym(q => { for (const [a, b, c, d] of [[21, 5, 25, 7], [18, 2, 19, 6], [14, 1, 14, 4], [10, 1, 10, 4], [6, 1, 7, 4]]) q.line(a, b, c, d, '#7a5a48'); });
  p.part(q => q.poly([[17, 22], [4, 20], [1, 26], [7, 29], [17, 28]], w, { dir: 'v' }), { sym: true });
  p.sym(q => q.line(6, 25, 15, 25, '#e3a7ab', 2));
  suit(p, { vest: '#3f7f8a', tie: '#e0567a' });
  p.part(q => { q.orb(C, 24, 14, 14, w); q.orb(C, 35, 11, 12, w); });
  p.part(q => q.poly([[25, 45], [38, 45], [35, 55], [32, 59], [29, 55]], '#d8ccc0', { dir: 'v' }));
  p.part(q => { q.orb(C, 13, 7, 5, w); q.orb(27, 15, 4, 4, w); q.orb(36, 15, 4, 4, w); });
  eyes(p, 22, 25, 5, e, { skin: w, white: '#ffd76a', ir: 0.1, ry: 4.4 });
  if (e === 'idle' || e === 'talk') p.sym(q => q.rect(19, 24, 7, 3, INK));
  p.poly([[27, 36], [36, 36], [32, 40]], '#e08a94'); p.line(31.6, 39, 31.6, 41, INK);
  mouth(p, 42, 5, e, { teeth: 0 });
  p.part(q => q.poly([[37, 40], [50, 36], [53, 45], [40, 48]], '#fffaf0', { dir: 'v' })); p.line(42, 42, 49, 40, '#8b8194'); p.line(43, 45, 48, 43, '#8b8194');
};
ART.fox = (p, e) => {
  const o = '#f07c2e';
  p.part(q => q.poly([[12, 24], [9, 2], [13, 1], [27, 14]], o, { dir: 'v' }), { sym: true });
  p.sym(q => q.poly([[14, 17], [12, 6], [21, 13]], '#3b2440'));
  suit(p, { vest: '#2f3a6b', tie: '#ffc93c', sleeve: '#d9dcea' });
  p.part(q => { q.orb(C, 25, 19, 15, o); q.poly([[13, 28], [50, 28], [38, 45], [25, 45]], o, { dir: 'v' }); });
  p.part(q => { q.poly([[12, 28], [24, 30], [30, 40], [27, 45], [18, 38]], '#fff4e2', { dir: 'v' }); q.poly([[51, 28], [39, 30], [33, 40], [36, 45], [45, 38]], '#fff4e2', { dir: 'v' }); }, { line: null });
  p.part(q => { q.poly([[25, 36], [38, 36], [35, 45], [28, 45]], '#fff4e2', { dir: 'v' }); }, { line: null });
  eyes(p, 22, 26, 5.4, e, { skin: o, ry: 3.4, iris: '#7fd06a', slit: 1, ir: 2.6, look: 1, brow: '#8a3a1e', angry: 1, browT: 2 });
  p.part(q => q.ell(C, 37, 3, 2.2, INK)); p.dot(30, 36, '#8b8194');
  mouth(p, 42, 5, e, { skew: 4, smirk: 2.5 });
  whisk(p, 21, 37, '#a34f1e');
};
ART.hyena = (p, e) => {
  const t = '#c9a06a';
  p.part(q => { q.orb(12, 13, 8, 9, t); }, { sym: true }); p.sym(q => q.ell(12, 14, 4.6, 5.6, '#5b3a3f'));
  p.part(q => q.poly([[20, 12], [23, 3], [26, 7], [29, 0], [32, 5], [35, 0], [38, 6], [41, 3], [43, 12], [36, 17], [27, 17]], '#4b2f3b', { dir: 'v' }));
  suit(p, { vest: '#8a2f52', tie: '#3fb39a' });
  p.part(q => { q.orb(C, 24, 18, 15, t); q.orb(C, 34, 15, 12, t); });
  for (const [x, y] of [[17, 17], [45, 17], [21, 13], [42, 13], [15, 23], [48, 23], [49, 30], [14, 30]]) p.ell(x, y, 1.7, 1.5, '#7a4f3a');
  p.part(q => q.orb(C, 36, 14, 10, '#5b3a3f'));
  eyes(p, 22, 23, 5, e, { skin: t, iris: '#ffd24a', ir: 2.4, look: 1, brow: '#4b2f3b', angry: 0 });
  p.part(q => q.ell(C, 30, 4, 2.8, INK)); p.dot(30, 29, '#8b8194');
  if (e === 'hurt') mouth(p, 38, 8, e, { c: '#fffaf0' });
  else { const d = e === 'talk' || e === 'happy' ? 9 : 6; p.part(q => { q.poly([[19, 34], [44, 34], [40, 34 + d], [C, 37 + d], [23, 34 + d]], '#5b1022'); q.ell(C, 34 + d, 6, 2.4, '#ff7d8f'); });
    for (let i = 0; i < 6; i++) p.poly([[20 + i * 4, 34], [23 + i * 4, 34], [21.5 + i * 4, 37.5]], '#fffaf0'); }
};
ART.magpie = (p, e) => {
  const k = '#2b2b4a';
  suit(p, { vest: '#234f8f', tie: '#ffffff', noTie: 1 });
  p.part(q => q.orb(C, 47, 16, 11, '#f6f3ee'));
  p.part(q => { q.orb(C, 24, 17, 18, k); q.orb(26, 15, 8, 5, '#3f66b0', { only: 1 }); q.rim('#6f8fe0'); });
  p.part(q => { q.curve(31, 7, 32, 1, 40, 0, k, 3, 1); q.curve(29, 8, 27, 2, 21, 2, k, 3, 1); });
  eyes(p, 21, 23, 5.6, e, { skin: k, lid: '#f6f3ee', iris: '#7fe0d0', ir: 3, look: 1.5, ring: '#6f8fe0' });
  p.part(q => q.poly([[25, 28], [38, 28], [37, 33], [32, e === 'talk' || e === 'happy' ? 37 : 43], [26, 33]], '#565678', { dir: 'v' }));
  if (e === 'talk' || e === 'happy') p.part(q => q.poly([[28, 38], [35, 38], [32, 44]], '#3f3f5c', { dir: 'v' }));
  /* stolen jewels */
  p.sym(q => { q.curve(17, 44, 22, 54, C, 55, '#ffc93c', 2.4); });
  p.part(q => q.poly([[27, 53], [31, 51], [36, 53], [32, 60]], '#ff4d6d', { dir: 'v' })); p.dot(30, 54, '#ffffff');
  p.part(q => q.poly([[20, 50], [23, 49], [25, 52], [22, 55]], '#5fe0b0', { dir: 'v' }), { sym: true });
};
ART.owl = (p, e) => {
  const b = '#9a6a45';
  p.part(q => q.poly([[14, 16], [8, 1], [20, 5], [29, 12]], b, { dir: 'v' }), { sym: true });
  suit(p, { vest: '#4a3f6b', tie: '#d9a441' });
  p.part(q => q.orb(C, 27, 22, 20, b));
  p.part(q => q.orb(20, 25, 11, 11.5, '#ead2ac'), { sym: true, line: '#6b4430' });
  p.sym(q => { for (let a = 0; a < 12; a++) { const t = a * Math.PI / 6; q.line(20 + Math.cos(t) * 7.6, 25 + Math.sin(t) * 8, 20 + Math.cos(t) * 10, 25 + Math.sin(t) * 10.4, '#c49a6c'); } });
  eyes(p, 20, 25, 7.2, e, { skin: '#ead2ac', white: '#ffcf3f', ir: 4.2 });
  p.part(q => q.poly([[28, 30], [35, 30], [32, e === 'talk' || e === 'happy' ? 36 : 39]], '#f0a03c', { dir: 'v' }));
  if (e === 'talk' || e === 'happy') p.part(q => q.poly([[29, 38], [34, 38], [32, 42]], '#c9782b', { dir: 'v' }));
  p.sym(q => { for (let i = 0; i < 3; i++) q.curve(23 + i * 4, 44 - i * 0.5, 25 + i * 4, 47 - i * 0.5, 27 + i * 4, 44 - i * 0.5, '#6b4430', 1); });
  p.part(q => { q.ell(43, 25, 10.6, 10.6, '#c98a2f'); q.ell(43, 25, 9.8, 9.8, '#ffc93c'); q.ell(43, 25, 8.2, 8.2, '#00000000'); }, { line: null }); p.curve(51, 30, 58, 40, 54, 52, '#ffc93c', 1.2);
};

ART.bat = (p, e) => {
  const v = '#6d5a8c';
  p.part(q => q.poly([[2, 66], [4, 44], [0, 34], [12, 42], [22, 46], [18, 66]], '#3a2352', { dir: 'v' }), { sym: true });
  p.part(q => q.poly([[17, 20], [4, 6], [6, 0], [20, 3], [29, 14]], v, { dir: 'v' }), { sym: true });
  p.sym(q => q.poly([[17, 15], [8, 6], [19, 6], [25, 13]], '#d98aa5'));
  suit(p, { vest: '#7a1631', tie: '#20132b' });
  p.part(q => q.poly([[8, 58], [12, 40], [24, 48], [20, 56]], '#c22a45', { dir: 'v' }), { sym: true });
  p.part(q => { q.orb(C, 26, 16, 16, v); });
  p.part(q => q.poly([[17, 14], [C, 20], [46, 14], [42, 8], [C, 6], [21, 8]], '#20132b', { dir: 'v' }));
  eyes(p, 23, 25, 5.4, e, { skin: v, white: '#fff1a8', iris: '#e8364f', ir: 2.6, look: 1, brow: '#20132b', angry: 1, browT: 2 });
  p.part(q => { q.orb(28.5, 32.5, 2.6, 2.2, '#b77a9c'); q.orb(34.5, 32.5, 2.6, 2.2, '#b77a9c'); }); 
  mouth(p, 37, 6, e, { teeth: 0 });
  if (e !== 'hurt') p.sym(q => q.poly([[26, 38], [29, 38], [27.5, 43]], '#ffffff'));
};
ART.porcupine = (p, e) => {
  const b = '#8a6248';
  p.part(q => { for (let i = 0; i <= 16; i++) { const a = Math.PI * (1.12 - i / 16 * 1.24), r = 29 + (i & 1) * 3; q.line(C + Math.cos(a) * 12, 30 - Math.sin(a) * 12, C + Math.cos(a) * r, 33 - Math.sin(a) * r, i & 1 ? '#e9dcc4' : '#5b4150', 3); q.line(C + Math.cos(a) * 12, 30 - Math.sin(a) * 12, C + Math.cos(a) * (r - 7), 33 - Math.sin(a) * (r - 7), i & 1 ? '#a88d74' : '#3d2a3c', 3); } });
  suit(p, { vest: '#33454f', tie: '#e8364f' });
  p.part(q => { q.orb(C, 27, 14, 13, b); q.orb(C, 36, 11, 9, '#e0bf97'); });
  p.part(q => q.poly([[18, 20], [22, 11], [26, 15], [29, 8], [32, 13], [36, 8], [38, 15], [42, 11], [45, 20], [C, 19]], '#5b4150', { dir: 'v' }));
  eyes(p, 24, 27, 4.6, e, { skin: b, look: 1, brow: '#3d2a3c', angry: 1, browT: 2.4 });
  p.part(q => q.orb(C, 34, 4, 3, '#4b2f3b')); p.dot(30, 33, '#ffffff');
  if (e === 'idle' || e === 'blink') p.curve(26, 42.5, C, 39, 37, 42.5, INK, 1.4); else mouth(p, 40, 5, e);
};
ART.skunk = (p, e) => {
  const k = '#3b3350';
  p.part(q => { q.curve(50, 60, 68, 30, 50, 6, k, 14, 12); q.curve(52, 58, 66, 32, 51, 10, '#f6f3ee', 5, 5); });
  p.part(q => q.orb(15, 12, 6, 6, k), { sym: true }); p.sym(q => q.ell(15, 13, 3, 3, '#d98aa5'));
  suit(p, { vest: '#c2478a', tie: '#3fb39a' });
  p.part(q => { q.orb(C, 26, 18, 17, k); q.rim('#7d70a0'); });
  p.part(q => q.poly([[28, 8], [35, 8], [37, 22], [32, 28], [26, 22]], '#f6f3ee', { dir: 'v' }), { line: null });
  p.part(q => q.orb(C, 36, 11, 7.5, '#f6f3ee'));
  eyes(p, 21.5, 25, 5.6, e, { skin: k, lid: '#f6f3ee', iris: '#8fe06a', ir: 3, look: 1, half: e === 'talk' ? 0 : 0.25 });
  p.sym(q => { q.line(16, 21, 13, 18, INK, 1.4); q.line(18, 19, 16, 15, INK, 1.4); });
  p.part(q => q.ell(C, 32, 3, 2.2, '#e8567a')); p.dot(30, 31, '#ffffff');
  mouth(p, 38, 5, e);
  p.part(q => { for (let i = 0; i < 5; i++) { const a = i * 1.257; q.ell(49 + Math.cos(a) * 3.4, 12 + Math.sin(a) * 3.4, 2.4, 2.4, '#ffb3cf'); } q.ell(49, 12, 1.8, 1.8, '#ffc93c'); });
};
ART.snake = (p, e) => {
  const g = '#6fae4f';
  p.part(q => { q.orb(C, 57, 28, 10, g); }); p.part(q => q.orb(C, 48, 22, 9, g));
  for (let i = 0; i < 6; i++) { p.part(q => q.orb(7 + i * 10, 57, 3.4, 3, '#d9c04a'), { line: '#3f6b33' }); if (i < 5) p.part(q => q.orb(13 + i * 9.4, 48, 3, 2.6, '#d9c04a'), { line: '#3f6b33' }); }
  p.part(q => { q.orb(C, 40, 9, 10, g); q.rect(27, 34, 10, 14, '#e9e2a8'); }); for (let i = 0; i < 4; i++) p.line(27, 37 + i * 3, 36, 37 + i * 3, '#b9b06a');
  p.part(q => { q.orb(C, 25, 18, 13, g); q.orb(C, 31, 16, 9, g); });
  p.sym(q => { q.ell(19, 32, 2, 1.4, '#3f6b33'); q.ell(16, 28, 1.6, 1.2, '#3f6b33'); });
  /* bowler hat */
  p.part(q => { q.orb(C, 10, 12, 9, '#4a3f5c'); q.rect(18, 11, 28, 4, '#8a2f52'); }); p.part(q => q.orb(C, 16, 19, 3, '#4a3f5c'));
  eyes(p, 21, 25, 5, e, { skin: g, white: '#ffe066', slit: 1, ir: 3, look: 1 });
  p.sym(q => q.dot(29, 30, INK));
  mouth(p, 35, 9, e, { teeth: 0, dip: 3 });
  if (e !== 'hurt') { p.line(C, 37, C, 43, '#e8364f', 2); p.sym(q => q.line(31, 43, 28, 47, '#e8364f', 1.6)); }
  p.part(q => { q.poly([[25, 47], [31, 50], [25, 54]], '#e8364f', { dir: 'v' }); q.poly([[38, 47], [32, 50], [38, 54]], '#e8364f', { dir: 'v' }); });
};
ART.chameleon = (p, e) => {
  const g = '#46b98a';
  p.part(q => { q.curve(48, 60, 66, 54, 58, 40, RR.ramp(g), 7, 5); q.curve(58, 40, 48, 32, 52, 44, RR.ramp(g), 5, 2); });
  suit(p, { vest: '#e0567a', tie: '#ffc93c' });
  p.part(q => { q.poly([[14, 22], [C, 0], [49, 22]], '#2f9f9a', { dir: 'v' }); });
  for (let i = 0; i < 4; i++) p.line(C, 4 + i, C - 12 + i * 8, 20, '#1f6f73', 1);
  p.part(q => { q.orb(C, 28, 18, 13, g); q.orb(C, 36, 15, 8, g); });
  for (const [x, y, c] of [[24, 18, '#ffc93c'], [38, 17, '#ffc93c'], [31, 15, '#ff8f5a'], [28, 22, '#8fe0b0'], [35, 23, '#8fe0b0'], [31, 27, '#ffc93c']]) p.ell(x, y, 1.8, 1.4, c);
  const L = e === 'blink' || e === 'hurt' || e === 'happy';
  p.part(q => q.orb(15, 25, 9, 9, '#7fd06a')); p.part(q => q.orb(48, 25, 9, 9, '#7fd06a'));
  if (L) eyes(p, 15, 25, 5, e, { skin: '#7fd06a' });
  else { p.part(q => q.ell(12, 23, 4, 4, '#fffaf0')); p.ell(11, 22, 2, 2, INK); p.part(q => q.ell(50, 28, 4, 4, '#fffaf0')); p.ell(51, 29, 2, 2, INK); }
  p.sym(q => q.dot(28, 33, INK));
  mouth(p, 38, 12, e, { teeth: 0, dip: 4 });
  p.sym(q => q.curve(19, 38, 17, 41, 21, 43, '#2f9f9a', 1));
};
ART.weasels = (p, e) => {
  const a = '#c98548', b = '#a8683c';
  suit(p, { vest: '#5a3f8a', tie: '#ff8f3a', noTie: 1 });
  const one = (x, c, ex, look, dy) => {
    p.part(q => { q.orb(x - 8, 14 + dy, 4.4, 4.4, c); q.orb(x + 8, 14 + dy, 4.4, 4.4, c); });
    p.part(q => { q.orb(x, 36 + dy, 7, 14, c); });
    p.part(q => { q.orb(x, 24 + dy, 12, 11.5, c); }); 
    p.part(q => { q.orb(x, 31 + dy, 8, 6, '#fff4e2'); }, { line: null }); p.part(q => q.orb(x, 42 + dy, 5, 6, '#fff4e2'), { line: null });
    const E = [[x - 5, 22 + dy], [x + 5, 22 + dy]];
    E.forEach(([X, Y], i) => {
      const wink = ex === 'idle' && i === (look > 0 ? 0 : 1) && look === 2;
      if (ex === 'blink' || wink) p.curve(X - 3, Y, X, Y + 2, X + 3, Y, INK, 1.4);
      else if (ex === 'happy') p.curve(X - 3, Y + 1, X, Y - 4, X + 3, Y + 1, INK, 1.8);
      else if (ex === 'hurt') { p.line(X - 2, Y - 2, X + 2, Y + 2, INK, 1.6); p.line(X + 2, Y - 2, X - 2, Y + 2, INK, 1.6); }
      else { p.part(q => q.ell(X, Y, 3.4, 3.8, '#fffaf0')); p.ell(X + (look > 0 ? 1 : -1), Y, 1.7, 2, INK); }
    });
    p.part(q => q.ell(x, 28 + dy, 2.2, 1.6, '#4b2f3b'));
    mouth(p, 32 + dy, 3.4, ex, { x, teeth: 0 });
  };
  one(18, a, e, 2, 0); one(45, b, e === 'talk' ? 'idle' : e, -1, 3);
  for (const x of [18, 45]) p.part(q => { const y = x === 18 ? 50 : 53; q.poly([[x - 7, y - 3], [x, y], [x - 7, y + 4]], '#ff8f3a', { dir: 'v' }); q.poly([[x + 7, y - 3], [x, y], [x + 7, y + 4]], '#ff8f3a', { dir: 'v' }); });
};
ART.bull = (p, e) => {
  const r = '#8f3b3b';
  p.part(q => { q.curve(17, 17, 2, 18, 4, 2, RR.ramp('#efe0c0'), 8, 2.4); }, { sym: true });
  p.part(q => q.poly([[17, 22], [5, 21], [2, 27], [8, 30], [18, 28]], r, { dir: 'v' }), { sym: true });
  suit(p, { vest: '#1f1a2e', tie: '#ffc93c', sleeve: '#c22a45' });
  p.part(q => { q.orb(C, 24, 17, 16, r); q.orb(C, 34, 13, 12, r); });
  p.part(q => { q.orb(C, 12, 9, 6, '#4b2230'); q.orb(26, 15, 4, 4, '#4b2230'); q.orb(37, 15, 4, 4, '#4b2230'); });
  eyes(p, 21.5, 25, 4.8, e, { skin: r, white: '#fff1a8', ir: 2.4, look: 1.6, brow: '#3a1524', angry: 1, browT: 3 });
  p.part(q => q.orb(C, 39, 13.5, 8, '#e0a48a'));
  p.sym(q => q.ell(25.5, 37, 2.6, 2.2, '#5b1a2a'));
  p.part(q => { q.ell(C, 43, 5, 4.4, '#ffc93c'); q.ell(C, 42.4, 3, 2.6, '#00000000'); }, { line: null }); p.rect(28, 38, 8, 2, '#e0a48a');
  if (e === 'talk' || e === 'happy') mouth(p, 44, 5, e); else p.curve(24, 46, C, 44, 39, 46, INK, 1.3);
  if (e !== 'blink') p.sym(q => { q.ell(14, 41, 3, 2, '#ffffff'); q.ell(9, 39, 3.4, 2.4, '#e4e8f2'); });
};
ART.mole = (p, e) => {
  const m = '#5b4a5f';
  p.part(q => { q.orb(9, 55, 9, 7, '#e9a7a0'); for (let i = 0; i < 4; i++) q.poly([[1 + i * 4.4, 57], [4 + i * 4.4, 57], [2 + i * 4.2, 63]], '#fff4e2'); }, { sym: true });
  suit(p, { vest: '#c98a2f', tie: '#7a1631' });
  p.part(q => { q.orb(C, 27, 18, 18, m); });
  p.part(q => { q.orb(C, 12, 17, 9, '#ffc93c'); q.rect(14, 13, 36, 4, '#ffc93c'); q.rect(14, 16, 36, 1, '#c98a2f'); });
  p.part(q => { q.ell(C, 10, 5, 5, '#8b8194'); q.ell(C, 10, 3.4, 3.4, '#fffbd8'); });
  if (e === 'hurt' || e === 'blink' || e === 'happy') eyes(p, 22, 25, 4.4, e, { skin: m, lid: '#fff4e2' });
  else { p.part(q => { q.ell(22, 25, 6.4, 6, '#cfe6ea'); }, { sym: true }); p.sym(q => { q.ell(22, 25, 1.4, 1.4, INK); q.line(18, 23, 21, 21, '#ffffff', 1.4); }); }
  p.line(28, 25, 35, 25, INK, 1.4);
  p.part(q => q.orb(C, 34, 5.5, 4, '#ff8fa3')); for (let i = 0; i < 6; i++) p.line(C, 34, C + Math.cos(i * 1.05) * 7, 34 + Math.sin(i * 1.05) * 5, '#ff8fa3', 1.6); p.ell(C, 34, 2, 1.6, '#e8567a');
  mouth(p, 41, 5, e);
  whisk(p, 20, 36, '#a99bb0');
};
ART.hippo = (p, e) => {
  const h = '#8d7fa8';
  p.part(q => q.orb(15, 10, 5.4, 5.4, h), { sym: true }); p.sym(q => q.ell(15, 10.5, 2.8, 3, '#d98aa5'));
  suit(p, { vest: '#2f6f6a', tie: '#ff8fa3' });
  p.part(q => { q.orb(C, 22, 17, 14, h); });
  p.part(q => { q.orb(C, 38, 23, 13, mix(h, '#ffffff', 0.08)); });
  eyes(p, 23, 19, 4.6, e, { skin: h, look: 1, half: 0.3 });
  p.part(q => q.ell(22, 32, 3, 2.2, '#4b3a63'), { sym: true, line: null });
  if (e === 'talk' || e === 'happy') { p.part(q => { q.poly([[13, 39], [50, 39], [44, 50], [19, 50]], '#5b1a33', {}); q.ell(C, 48, 10, 3, '#ff7d8f'); }); p.part(q => { q.rect(17, 39, 5, 6, '#fff4e2'); }, { sym: true }); p.part(q => q.rect(27, 39, 3, 4, '#fff4e2'), { sym: true }); }
  else { p.curve(12, 41, C, e === 'hurt' ? 36 : 48, 51, 41, INK, 1.6); p.part(q => q.rect(19, 43, 4, 5, '#fff4e2'), { sym: true }); }
  for (const x of [16, 19, 44, 47]) p.dot(x, 37, '#5b4a78');
};

/* ---------- bosses ---------- */
ART.octopus = (p, e) => {
  const o = '#d9527f';
  for (const [x0, cx, cy, x1, y1] of [[24, 4, 60, 5, 38], [20, 2, 66, 14, 62]]) p.part(q => { q.curve(x0, 46, cx, cy, x1, y1, RR.ramp(o), 8, 4); }, { sym: true });
  p.part(q => { q.poly([[0, 24], [9, 21], [13, 35], [4, 38]], '#fffaf0'); }); p.part(q => { q.poly([[50, 35], [54, 21], [63, 24], [59, 38]], '#fffaf0'); });
  p.ell(5, 27, 1.6, 1.6, '#e8364f'); p.ell(57, 27, 1.6, 1.6, '#20132b');
  suit(p, { vest: '#25306b', tie: '#ffc93c', sleeve: o });
  p.part(q => { q.orb(C, 21, 20, 20, o); q.orb(C, 33, 14, 9, o); });
  for (const [x, y, r] of [[20, 9, 2.6], [27, 5, 1.8], [44, 13, 2.2], [39, 7, 1.6], [16, 17, 1.6]]) p.ell(x, y, r, r * 0.8, '#f59ab0');
  p.part(q => { q.poly([[17, 5], [46, 5], [43, -1], [20, -1]], '#fffaf0'); q.rect(16, 4, 32, 4, '#25306b'); }); p.ell(C, 6, 1.6, 1.4, '#ffc93c');
  eyes(p, 22, 25, 6.6, e, { skin: o, iris: '#ffc93c', slit: 0, ir: 3.2, look: 1, half: 0.22 });
  mouth(p, 37, 6, e, { teeth: 0 });
  p.sym(q => { for (let i = 0; i < 3; i++) q.ell(11 - i * 2, 58 - i * 6, 1.4, 1.4, '#ffd0dc'); });
};
ART.peacock = (p, e) => {
  const b = '#2f6fd0';
  p.part(q => { for (let i = 0; i <= 10; i++) { const a = Math.PI * (1.1 - i / 10 * 1.2); q.curve(C, 44, C + Math.cos(a) * 18, 40 - Math.sin(a) * 18, C + Math.cos(a) * 27, 36 - Math.sin(a) * 31, i & 1 ? '#1f9f7f' : '#2fb58c', 8, 9); } });
  for (let i = 0; i <= 10; i++) { const a = Math.PI * (1.1 - i / 10 * 1.2), x = C + Math.cos(a) * 26, y = 36 - Math.sin(a) * 30; p.ell(x, y, 3.6, 3.6, '#ffc93c'); p.ell(x, y, 2.4, 2.4, '#25b8c9'); p.ell(x, y, 1.2, 1.2, '#2b1f6b'); }
  suit(p, { vest: '#5a2a8a', tie: '#ffc93c', noTie: 1, sleeve: '#cfe0ff' });
  p.part(q => { q.orb(C, 45, 9, 12, b); });
  p.part(q => { for (const [x, y] of [[24, 6], [31.5, 3], [39, 6]]) { q.line(C, 16, x, y, '#1f4f9f', 1.4); q.ell(x, y, 2.2, 2.2, '#25d0c9'); } });
  p.part(q => { q.orb(C, 25, 13, 13, b); });
  p.sym(q => q.ell(24.5, 25, 6, 6.6, '#f6f3ee'));
  eyes(p, 25, 25, 4.6, e, { skin: '#f6f3ee', iris: '#8a4fd0', ir: 2.6, look: 0.5, half: 0.35 });
  p.sym(q => { q.line(21, 21, 17, 18, INK, 1.4); q.line(20, 23, 16, 21, INK, 1.4); });
  p.part(q => q.poly([[28, 28], [35, 28], [32, e === 'talk' || e === 'happy' ? 33 : 36]], '#ffb03c', { dir: 'v' }));
  if (e === 'talk' || e === 'happy') p.part(q => q.poly([[29, 34], [34, 34], [32, 38]], '#d98a2b', { dir: 'v' }));
  p.part(q => { for (let i = 0; i < 7; i++) q.orb(22.5 + i * 3, 46 + Math.sin(i / 6 * Math.PI) * 4, 2, 2, '#fff4ea'); });
};
ART.vulture = (p, e) => {
  const s = '#e39a94';
  suit(p, { vest: '#2b2438', tie: '#7a1631', sleeve: '#5b5068' });
  p.part(q => { for (let i = 0; i < 9; i++) q.orb(9 + i * 5.7, 49 - Math.sin(i / 8 * Math.PI) * 3, 6, 6.5, '#efe6df'); });
  p.part(q => { q.orb(C, 38, 6, 11, s); }); p.line(29, 36, 34, 38, '#a35a68'); p.line(29, 41, 34, 42, '#a35a68');
  p.part(q => { q.orb(C, 24, 14, 13, s); });
  p.curve(22, 15, C, 12, 41, 15, '#c4746f', 1); p.curve(24, 18, C, 15.5, 39, 18, '#c4746f', 1);
  p.part(q => { q.poly([[20, 12], [21, -2], [42, -2], [43, 12]], '#2b2438', { dir: 'h' }); q.rect(20, 8, 24, 3, '#7a1631'); }); p.part(q => q.orb(C, 12, 18, 2.6, '#2b2438'));
  eyes(p, 23, 23, 4.8, e, { skin: s, white: '#ffe9a0', ir: 1.8, look: 1.4, half: 0.35, brow: '#7a3a4a', sad: 1 });
  const open = e === 'talk' || e === 'happy';
  p.part(q => { q.poly([[27, 26], [37, 26], [38, 33], [35, open ? 36 : 41], [32, open ? 39 : 45], [31, 36], [26, 32]], '#e8c06a', { dir: 'v' }); }); p.dot(30, 29, INK); p.dot(34, 29, INK);
  if (open) p.part(q => q.poly([[28, 37], [35, 37], [31, 43]], '#c4903a', { dir: 'v' }));
};
ART.monkey = (p, e) => {
  const b = '#8a5636', t = '#f0c79a';
  p.part(q => q.orb(9, 26, 8, 8.5, b), { sym: true }); p.sym(q => q.ell(9.5, 26.5, 4.6, 5.2, '#e0a07a'));
  suit(p, { vest: '#c22a45', tie: '#ffc93c', noTie: 1 }); p.sym(q => { for (let i = 0; i < 3; i++) q.ell(26, 52 + i * 4, 1.2, 1.2, '#ffc93c'); });
  p.part(q => { q.orb(C, 25, 19, 17, b); });
  p.part(q => { q.orb(24, 23, 9, 9, t); q.orb(39, 23, 9, 9, t); q.orb(C, 34, 14, 10, t); });
  p.part(q => { q.poly([[22, 9], [25, -1], [38, -1], [41, 9]], '#c22a45', { dir: 'h' }); }); p.line(C, 0, 43, 1, '#ffc93c', 1.4); p.part(q => q.poly([[42, 1], [45, 1], [46, 8], [41, 8]], '#ffc93c', { dir: 'v' }));
  eyes(p, 23.5, 22, 5.6, e, { skin: t, ir: e === 'idle' ? 1.6 : 2.6, look: 0.4 });
  p.sym(q => q.dot(30, 29, '#7a3f2b'));
  if (e === 'idle' || e === 'blink') { p.part(q => { q.poly([[20, 34], [43, 34], [39, 41], [24, 41]], '#fffaf0'); }); p.line(21, 37, 42, 37, INK); for (let i = 0; i < 5; i++) p.line(24 + i * 4, 34, 24 + i * 4, 41, '#b9aebf'); }
  else mouth(p, 35, 9, e);
};
ART.raven = (p, e) => {
  const k = '#3a3766';
  suit(p, { vest: '#3b1f45', tie: '#f6f3ee', noTie: 1, sleeve: '#4a4668' });
  p.part(q => { q.poly([[13, 30], [7, 26], [14, 22], [9, 15], [18, 15], [18, 6], [26, 9], [33, 1], [36, 8], [44, 6], [46, 15], [54, 16], [49, 23], [56, 27], [50, 31], [C, 46]], k, { dir: 'v' }); q.orb(C, 25, 17, 17, k); q.orb(C, 37, 11, 10, k); q.rim('#7f86c9'); });
  p.part(q => { q.poly([[19, 46], [26, 43], [31, 50], [37, 43], [44, 46], [39, 60], [32, 55], [24, 60]], '#fffaf0', { dir: 'v' }); }); p.part(q => q.poly([[29, 47], [34, 47], [35, 53], [28, 53]], '#c22a45', { dir: 'v' }));
  p.orb(24, 13, 8, 5, '#5f69c0', { only: 1 }); p.orb(40, 12, 5, 3, '#4d55a0', { only: 1 });
  p.sym(q => { q.curve(16, 33, 19, 38, 24, 41, '#6a72bd', 1); q.curve(19, 31, 22, 35, 26, 37, '#6a72bd', 1); });
  eyes(p, 21, 23, 5.6, e, { skin: k, lid: '#c9c4ea', white: '#ff4d5e', ir: 2.2, look: 1.4, ring: INK, half: 0.22 });
  const open = e === 'talk' || e === 'happy';
  if (open) p.part(q => q.poly([[27, 34], [36, 34], [32, 46]], '#4d4a6b', { dir: 'v' }));
  p.part(q => { q.poly([[26, 23], [31, 19], [37, 23], [39, 30], [35, 36], [32, open ? 40 : 47], [29, 36], [24, 30]], '#8d88b0', { dir: 'h' }); });
  p.line(31, 20, 32, open ? 38 : 45, '#c9c4ea', 1); p.sym(q => q.line(27, 28, 29, 27, INK, 1));
};
ART.elephant = (p, e) => {
  const g = '#93a0b5';
  p.part(q => { q.orb(9, 26, 12, 17, g); }, { sym: true }); p.part(q => q.orb(10, 27, 7.6, 12, '#d9a0ac'), { sym: true, line: null });
  suit(p, { vest: '#7a4a9a', tie: '#ffc93c', noTie: 1, sleeve: '#efe0ff' });
  p.part(q => { q.orb(C, 21, 16, 17, g); });
  eyes(p, 22, 23, 4.8, e, { skin: g, look: 1, iris: '#4a7fc0', ir: 2.4, half: 0.25 });
  p.sym(q => q.line(17, 19, 14, 16, INK, 1.4));
  p.part(q => { q.curve(24, 34, 18, 46, 24, 49, RR.ramp('#fff4e2'), 5, 2.4); }, { sym: true });
  p.part(q => { q.curve(C, 28, 29, 46, 36, 56, RR.ramp(g), 13, 7); q.curve(36, 56, 42, 60, 45, 53, RR.ramp(g), 7, 5); });
  for (let i = 0; i < 5; i++) p.curve(26 + i * 0.5, 33 + i * 4.4, 31 + i * 0.6, 35 + i * 4.4, 36 + i * 0.4, 33 + i * 4.2, '#66718c', 1);
  /* little hat and pearls */
  p.part(q => { q.orb(C, 6, 12, 6, '#b3476b'); }); p.part(q => q.orb(C, 9, 17, 2.6, '#b3476b')); p.part(q => { q.ell(41, 5, 3, 3, '#ffc93c'); q.curve(41, 4, 47, -2, 50, 4, '#fffaf0', 2.4, 1); });
  if (e === 'talk' || e === 'happy') p.part(q => q.ell(23, 42, 4, 3, '#5b1a33'));
  p.part(q => { for (let i = 0; i < 4; i++) q.orb(14 + i * 3.4, 49 + i * 2, 2.2, 2.2, '#fff4ea'); }, { sym: true });
};
ART.spider = (p, e) => {
  const k = '#4a3a6b';
  for (const [y, a, b] of [[22, 0, 8], [30, -2, 26], [40, 0, 46]]) p.part(q => { q.curve(18, y + 6, 8, y - 12, a + 2, b + 8, RR.ramp(k), 5, 2.4); }, { sym: true });
  p.line(C, 0, C, 8, '#e4e8f2', 1);
  suit(p, { vest: '#8a1f4f', tie: '#e4e8f2', sleeve: '#c9bfe0' });
  p.part(q => { q.orb(C, 26, 19, 18, k); q.rim('#8f7dc0'); });
  p.part(q => { q.poly([[29, 6], [34, 6], [37, 14], [32, 18], [26, 14]], '#e8364f', { dir: 'v' }); }, { line: null });
  if (e === 'blink' || e === 'happy' || e === 'hurt') eyes(p, 23, 26, 6, e, { skin: k, lid: '#ff9db0' });
  else { eyes(p, 23.5, 27, 6.4, e, { white: '#ff4d6d', ir: 2.6, look: 1, ring: '#1a1026' }); }
  for (const [x, y, r] of [[15, 20, 3], [22, 16, 2.6], [15, 31, 2]]) { p.part(q => q.ell(x, y, r, r, e === 'blink' ? '#6b1f3f' : '#ff4d6d'), { sym: true, line: '#1a1026' }); p.dot(x, y - 1, '#ffffff'); p.dot(63 - x, y - 1, '#ffffff'); }
  if (e === 'talk' || e === 'happy') p.part(q => q.ell(C, 40, 6, 3, '#5b1a33'));
  p.part(q => { q.curve(26, 37, 24, 43, 28, 46, RR.ramp('#efe6df'), 4, 1.6); }, { sym: true });
};
ART.whale = (p, e) => {
  const b = '#3f7fc0';
  p.part(q => { q.curve(29, 12, 26, 2, 16, 4, '#bfeaf7', 3, 2); q.curve(34, 12, 37, 2, 47, 4, '#bfeaf7', 3, 2); q.curve(31, 12, 31, 4, 31, 1, '#eafaff', 3, 2); }, { line: '#3f7fc0' });
  suit(p, { vest: '#1f1a2e', tie: '#ffffff', sleeve: b });
  p.part(q => { q.orb(C, 31, 28, 22, b); });
  p.part(q => { q.orb(C, 44, 23, 10, '#eaf2f5'); q.rect(6, 30, 52, 7, '#00000000'); }, { line: null });
  p.curve(6, 37, C, 44, 57, 37, INK, 1.6);
  for (let i = 0; i < 7; i++) p.line(14 + i * 6, 43 + Math.sin(i / 6 * Math.PI) * 1.5, 15 + i * 5.6, 51, '#a9bfcc', 1);
  eyes(p, 15, 30, 5, e, { skin: b, look: 1.4, half: 0.25 });
  p.part(q => { q.poly([[21, 14], [22, -2], [41, -2], [42, 14]], '#2b2438', { dir: 'h' }); q.rect(21, 9, 22, 3, '#ffc93c'); }); p.part(q => q.orb(C, 14, 17, 2.8, '#2b2438'));
  p.part(q => { q.ell(48, 30, 7.6, 7.6, '#ffc93c'); q.ell(48, 30, 6, 6, '#00000000'); }, { line: null }); p.curve(54, 35, 60, 44, 55, 54, '#ffc93c', 1.2);
  if (e === 'talk' || e === 'happy') p.part(q => { q.ell(C, 43, 9, 4.6, '#5b1a33'); q.ell(C, 46, 6, 2, '#ff7d8f'); });
  if (e === 'hurt') p.curve(22, 45, C, 40, 41, 45, INK, 1.6);
};
ART.croc = (p, e) => {
  const g = '#4f9a57';
  p.part(q => { for (let i = 0; i < 5; i++) q.poly([[17 + i * 6, 14], [20 + i * 6, 5 - (i === 2 ? 3 : 0)], [23 + i * 6, 14]], '#2f6b45', { dir: 'v' }); });
  suit(p, { vest: '#d9a441', tie: '#20132b', noTie: 1, sleeve: '#4a3f6b' });
  p.part(q => { q.orb(C, 24, 19, 13, g); });
  p.part(q => q.orb(20, 16, 7.5, 7.5, g), { sym: true });
  eyes(p, 20, 16, 5, e, { skin: g, white: '#ffe066', slit: 1, ir: 3, look: 0.6, half: 0.2 });
  const open = e === 'talk' || e === 'happy', d = open ? 5 : 0;
  if (open) p.part(q => q.orb(C, 46, 15, 6, '#8a2f52'));
  p.part(q => { q.orb(C, 38 - d * 0.4, 18, 11, g); });
  p.part(q => q.orb(26, 30 - d * 0.4, 3.6, 3, g), { sym: true }); p.sym(q => q.ell(26, 30 - d * 0.4, 1.4, 1, INK));
  for (const [x, y] of [[20, 34], [43, 34], [31, 35], [25, 38], [38, 38]]) p.ell(x, y - d * 0.4, 1.4, 1, '#3a7a48');
  if (open) p.part(q => q.orb(C, 52, 15, 5, '#a8c97a'));
  for (let i = 0; i < 8; i++) { const x = 15.5 + i * 4.3, y = 43 - d * 0.4 + Math.sin(i / 7 * Math.PI) * 4; p.poly([[x, y], [x + 3.4, y], [x + 1.7, y + 4]], '#fffaf0'); if (open) p.poly([[x + 1, 50], [x + 3.4, 50], [x + 2.2, 46]], '#fffaf0'); }
  if (!open) p.curve(13, 41, C, e === 'hurt' ? 46 : 53, 50, 41, INK, 1.3);
  p.part(q => { for (let i = 0; i < 6; i++) q.orb(14 + i * 3.2, 50 + i * 1.6, 1.9, 1.9, '#ffc93c'); }, { sym: true }); 
};
ART.shark = (p, e) => {
  const b = '#6f8aa8';
  p.part(q => q.poly([[24, 12], [C, -2], [37, 1], [40, 13]], b, { dir: 'v' }));
  suit(p, { vest: '#2b2b44', tie: '#e8364f', sleeve: '#3f3f5f' });
  for (let i = 0; i < 9; i++) if (i < 3 || i > 5) p.line(8 + i * 6, 54, 8 + i * 6, 64, '#6b6b8f');
  p.part(q => { q.orb(C, 29, 21, 19, b); });
  p.part(q => { q.orb(C, 40, 16, 10, '#eaf0f2'); }, { line: null });
  /* fedora */
  p.part(q => { q.poly([[17, 13], [20, 1], [27, 3], [32, 1], [37, 3], [43, 1], [46, 13]], '#4a3f5c', { dir: 'v' }); q.rect(17, 9, 30, 4, '#c22a45'); }); p.part(q => q.orb(C, 14, 25, 3.2, '#4a3f5c'));
  eyes(p, 19, 25, 4.8, e, { skin: b, white: '#fffaf0', ir: 2.2, look: 1.8, brow: '#2b2b44', angry: 1, browT: 2.6 });
  p.part(q => q.poly([[27, 27], [36, 27], [34, 33], [29, 33]], b, { dir: 'v' }), { line: null }); p.sym(q => q.dot(29, 31, INK));
  p.sym(q => { q.curve(12, 32, 14, 35, 12, 39, '#4f6680', 1.2); q.curve(15, 33, 17, 36, 15, 40, '#4f6680', 1.2); });
  const h = e === 'talk' || e === 'happy' ? 9 : 5;
  if (e === 'hurt') mouth(p, 41, 9, e);
  else { p.part(q => { q.poly([[17, 37], [46, 37], [41, 37 + h], [22, 37 + h]], '#5b1022'); }); for (let i = 0; i < 7; i++) { p.poly([[18 + i * 4, 37], [21 + i * 4, 37], [19.5 + i * 4, 41]], i === 4 ? '#ffc93c' : '#fffaf0'); if (h > 6 && i > 0 && i < 6) p.poly([[18 + i * 4, 37 + h], [21 + i * 4, 37 + h], [19.5 + i * 4, 33 + h]], '#fffaf0'); } }
};
ART.cat = (p, e) => {
  const k = '#37304f';
  p.part(q => { q.curve(52, 62, 70, 40, 56, 22, RR.ramp(k), 9, 6); }); 
  p.part(q => q.poly([[12, 24], [8, 2], [13, 0], [28, 12]], k, { dir: 'v' }), { sym: true }); p.sym(q => q.poly([[14, 17], [12, 6], [22, 12]], '#e0708a'));
  p.part(q => { q.poly([[2, 66], [6, 55], [18, 47], [45, 47], [57, 55], [61, 66]], k, { dir: 'v' }); q.rim('#8478b8'); });
  p.part(q => q.poly([[21, 47], [42, 47], [38, 66], [25, 66]], '#fffaf0', { dir: 'v' }), { line: null });
  p.part(q => { q.orb(C, 27, 21, 18, k); q.rim('#8478b8'); });
  p.part(q => { q.orb(25, 36, 8.5, 7, '#fffaf0'); q.orb(38, 36, 8.5, 7, '#fffaf0'); q.orb(C, 41, 6, 4, '#fffaf0'); }, { line: null });
  p.poly([[31, 12], [32, 12], [35, 30], [28, 30]], '#fffaf0');
  eyes(p, 20.5, 25, 6.8, e, { skin: k, lid: '#fffaf0', white: '#ffd23f', slit: 1, ir: e === 'happy' ? 5 : 4, half: e === 'talk' ? 0.12 : 0.28, look: 0.4 });
  p.part(q => q.poly([[28.5, 31], [34.5, 31], [31.5, 34]], '#ff8fa3')); 
  if (e === 'talk' || e === 'happy') { p.part(q => { q.ell(C, 40, 5, 3.6, '#5b1a33'); q.ell(C, 42, 3, 1.4, '#ff7d8f'); }); p.sym(q => q.poly([[27, 37], [29, 37], [28, 40]], '#ffffff')); }
  else if (e === 'hurt') mouth(p, 38, 6, e);
  else { p.curve(C, 35, 31, 40, 25, 38, INK, 1.4); p.curve(C, 35, 32, 40, 38, 38, INK, 1.4); }
  p.sym(q => { q.line(19, 35, 4, 32, '#e4e0f2', 1); q.line(19, 38, 4, 39, '#e4e0f2', 1); q.dot(24, 36, '#b9aebf'); q.dot(22, 38, '#b9aebf'); });
  p.part(q => { q.poly([[21, 46], [30, 50], [30, 53], [21, 58]], '#e8364f', { dir: 'v' }); q.poly([[42, 46], [33, 50], [33, 53], [42, 58]], '#e8364f', { dir: 'v' }); }); p.part(q => q.orb(C, 53, 4, 4, '#ffc93c')); p.line(29, 54, 34, 54, '#8a5a1f');
  /* a crown shaped like a little house */
  p.part(q => { q.poly([[23, 9], [23, 3], [C, -3], [40, 3], [40, 9]], '#ffc93c', { dir: 'v' }); }); p.rect(30, 5, 4, 5, '#8a2f52'); p.rect(25, 5, 3, 3, '#fffbd8'); p.rect(36, 5, 3, 3, '#fffbd8');
};

/* ---------- the rats ---------- */
/* o: hat colour, fur, vest */
function rat(p, e, o) {
  o = o || {}; const f = o.fur || '#a08c86';
  p.part(q => q.orb(11, 16, 10.5, 10.5, f), { sym: true }); p.part(q => q.orb(11.5, 17, 6.8, 7, '#f2a3ab'), { sym: true, line: null });
  suit(p, { vest: o.vest || '#2f7f5f', tie: o.tie || '#e8364f', noTie: o.noTie });
  p.part(q => { q.orb(C, 26, 16, 15, f); q.orb(C, 34, 12, 10, f); });
  p.part(q => { q.orb(C, 37, 9, 7, '#ead9cf'); }, { line: null });
  if (o.hat) { p.part(q => { q.orb(C, 14, 15, 7.5, o.hat); q.rect(15, 13, 34, 9, '#00000000'); }); p.part(q => q.poly([[13, 15], [50, 15], [53, 20], [10, 20]], o.hat, { dir: 'v' })); p.line(16, 14, 47, 14, mix(o.hat, INK, 0.4), 1.6); }
  eyes(p, 22.5, 26, 5.2, e, { skin: f, look: 1, ir: 3.4 });
  p.part(q => q.orb(C, 33, 4, 3.2, '#ff8fa3')); p.dot(30, 32, '#ffffff');
  if (e === 'hurt') mouth(p, 41, 5, e);
  else { p.curve(25, 39, 28, 42, C, 39, INK, 1.4); p.curve(38, 39, 35, 42, C, 39, INK, 1.4); if (e === 'talk' || e === 'happy') p.part(q => { q.ell(C, 43, 4.5, 3.4, '#5b1a33'); }); p.part(q => { q.rect(29, 40, 3, 5, '#fffaf0'); q.rect(32, 40, 3, 5, '#fffaf0'); }); p.line(31.6, 40, 31.6, 44, '#b9aebf'); }
  whisk(p, 21, 36, '#5b4a58');
}
ART.rat = (p, e) => rat(p, e, { hat: '#3f9a6b' });
ART.rat_river = (p, e) => rat(p, e, { hat: '#3f9a6b' });
ART.rat_lab = (p, e) => { rat(p, e, { fur: '#ece6ee', vest: '#eaf2f5', tie: '#3fb3c9' }); p.part(q => { q.ell(22.5, 26, 8, 7.4, '#3fb3c9'); q.ell(22.5, 26, 6, 5.6, '#00000000'); }, { sym: true, line: null }); p.line(29, 26, 34, 26, '#3fb3c9', 2); p.line(7, 23, 15, 25, '#3fb3c9', 2); p.line(56, 23, 48, 25, '#3fb3c9', 2); };
ART.rat_mall = (p, e) => { rat(p, e, { fur: '#c9a27a', vest: '#d04f9a', tie: '#ffc93c', noTie: 1 }); p.part(q => { q.poly([[13, 15], [20, 6], [43, 6], [50, 15], [C, 12]], '#ffc93c', { dir: 'v' }); }); p.part(q => { q.poly([[46, 46], [60, 46], [62, 64], [44, 64]], '#5fd0c9', { dir: 'v' }); q.curve(49, 46, 53, 39, 57, 46, '#fffaf0', 1.6); }); };
ART.rat_gym = (p, e) => { rat(p, e, { fur: '#8f7a78', vest: '#e86f2f', noTie: 1, }); p.part(q => { q.poly([[14, 14], [49, 14], [49, 19], [14, 19]], '#e8364f', { dir: 'v' }); }); p.line(15, 16, 48, 16, '#fffaf0', 1); p.part(q => { q.orb(8, 56, 8, 8, '#8f7a78'); }, { sym: true }); };
ART.rat_pack = (p, e) => { p.part(q => { q.orb(C, 32, 28, 26, '#a8683c'); q.rect(4, 12, 10, 14, '#c98548'); q.rect(49, 10, 11, 14, '#5f8fc0'); }); p.part(q => q.rect(18, 1, 28, 9, '#c22a45')); rat(p, e, { fur: '#a9764f', vest: '#7a5a3a', tie: '#ffc93c' }); p.part(q => { q.ell(24, 15, 6, 5, '#ffc93c'); q.ell(24, 15, 4, 3.4, '#bfeaf7'); }, { sym: true }); p.line(28, 14, 35, 14, '#7a5a3a', 2); };
ART.rat_king = (p, e) => { rat(p, e, { fur: '#8a7f9a', vest: '#7a1631', tie: '#fffaf0' }); p.part(q => { q.poly([[16, 15], [13, 2], [22, 9], [C, -1], [41, 9], [50, 2], [47, 15]], '#ffc93c', { dir: 'v' }); }); p.rect(16, 13, 32, 2, '#c98a2f'); p.ell(C, 10, 2, 2, '#e8364f'); p.sym(q => q.ell(21, 11, 1.4, 1.4, '#3fb3c9')); };
ART.packrat = ART.rat_pack;

RR.artParts = { suit, eyes, mouth, whisk };
/* Finished portraits are cached per dealer and expression. */
const done = {}, low = {};
/* hats that reach the top edge would look sliced off: those sit two pixels lower, with a closed outline */
const settle = (p, id) => {
  if (low[id] == null) { let n = 0; for (let x = 0; x < 64; x++) if (p.d[x] >>> 24) n++; low[id] = n > 8; }
  if (low[id]) { p.d.copyWithin(128, 0, 62 * 64); p.d.fill(0, 0, 128); for (let x = 0; x < 64; x++) if (p.d[128 + x] >>> 24) p.d[64 + x] = RR.col(INK); }
  return p;
};
RR.portrait = function (id, e) {
  const k = id + '/' + (e || 'idle');
  if (done[k]) return done[k];
  const p = new Px(64, 64); (ART[id] || ART.fish)(p, e || 'idle');
  return done[k] = settle(p, id);
};
})(typeof window !== 'undefined' ? window : globalThis);
