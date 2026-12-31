/* River Rat - playing cards, 46x64. Big corner index, four suit colours, rat court cards,
   an animated finish for every buff, and foil, gems and fire for cards that carry several. */
(function (root) {
'use strict';
const RR = root.RR, { Px, mix, INK, ramp, BAYER, pack, parts, col } = RR;
const CW = RR.CW = 46, CH = RR.CH = 64;
RR.CARD_FRAMES = 12;

const GL = {
  A: ['..#####..', '.#######.', '###...###', '###...###', '###...###', '#########', '#########', '###...###', '###...###', '###...###', '###...###', '###...###'],
  K: ['###...###', '###..####', '###.####.', '#######..', '######...', '#####....', '######...', '#######..', '###.####.', '###..####', '###...###', '###...###'],
  Q: ['..#####..', '.#######.', '###...###', '###...###', '###...###', '###...###', '###...###', '###.#.###', '###.#####', '###..####', '.########', '..####.##'],
  J: ['...######', '...######', '.....###.', '.....###.', '.....###.', '.....###.', '.....###.', '###..###.', '###..###.', '###..###.', '.#######.', '..#####..'],
  10: ['.###..#####.', '####.#######', '####.###.###', '.###.###.###', '.###.###.###', '.###.###.###', '.###.###.###', '.###.###.###', '.###.###.###', '.###.###.###', '.###.#######', '.###..#####.'],
  9: ['..#####..', '.#######.', '###...###', '###...###', '###...###', '.########', '..#######', '......###', '......###', '###...###', '.#######.', '..#####..'],
  8: ['..#####..', '.#######.', '###...###', '###...###', '.#######.', '.#######.', '###...###', '###...###', '###...###', '###...###', '.#######.', '..#####..'],
  7: ['#########', '#########', '......###', '.....###.', '.....###.', '....###..', '....###..', '...###...', '...###...', '..###....', '..###....', '..###....'],
  6: ['..#####..', '.#######.', '###...###', '###......', '#######..', '########.', '###...###', '###...###', '###...###', '###...###', '.#######.', '..#####..'],
  5: ['#########', '#########', '###......', '###......', '#######..', '########.', '......###', '......###', '......###', '###...###', '.#######.', '..#####..'],
  4: ['.....####', '....#####', '...######', '..###.###', '.###..###', '###...###', '#########', '#########', '......###', '......###', '......###', '......###'],
  3: ['..#####..', '.#######.', '###...###', '......###', '...#####.', '...#####.', '......###', '......###', '......###', '###...###', '.#######.', '..#####..'],
  2: ['..#####..', '.#######.', '###...###', '......###', '.....###.', '....###..', '...###...', '..###....', '.###.....', '###......', '#########', '#########']
};
const S9 = [
  ['....#....', '...###...', '..#####..', '.#######.', '#########', '#########', '.##.#.##.', '....#....', '...###...'],
  ['.##...##.', '####.####', '#########', '#########', '#########', '.#######.', '..#####..', '...###...', '....#....'],
  ['...###...', '..#####..', '..#####..', '.#.###.#.', '#########', '#########', '.##.#.##.', '....#....', '...###...'],
  ['....#....', '...###...', '..#####..', '.#######.', '#########', '.#######.', '..#####..', '...###...', '....#....']
];
/* suit colours on paper: spades navy, hearts red, clubs green, diamonds orange */
const SC = ['#2c3587', '#dd2f4b', '#14805f', '#e8761a'];
RR.SUIT9 = S9; RR.SUITPAPER = SC;

const rankKey = r => r === 14 ? 'A' : r === 13 ? 'K' : r === 12 ? 'Q' : r === 11 ? 'J' : r;

/* one big suit, about 21 px */
function bigSuit(p, x, y, s, k, c) {
  k = k || 1; c = c || SC[s];
  if (s === 1) { p.orb(x - 5 * k, y - 3 * k, 5.6 * k, 5.6 * k, c); p.orb(x + 5 * k, y - 3 * k, 5.6 * k, 5.6 * k, c); p.poly([[x - 10.4 * k, y - 1.2 * k], [x + 10.4 * k, y - 1.2 * k], [x, y + 11 * k]], c, { dir: 'v' }); p.poly([[x - 5 * k, y - 3 * k], [x + 5 * k, y - 3 * k], [x + 6 * k, y + 1 * k], [x - 6 * k, y + 1 * k]], c); }
  else if (s === 0) { p.poly([[x, y - 11 * k], [x + 10 * k, y + 2 * k], [x - 10 * k, y + 2 * k]], c, { dir: 'v' }); p.orb(x - 5 * k, y + 2.4 * k, 5.4 * k, 5 * k, c); p.orb(x + 5 * k, y + 2.4 * k, 5.4 * k, 5 * k, c); p.poly([[x, y - 4 * k], [x + 5 * k, y + 3 * k], [x - 5 * k, y + 3 * k]], c); p.poly([[x, y + 2 * k], [x + 4 * k, y + 11 * k], [x - 4 * k, y + 11 * k]], mix(c, INK, 0.2)); }
  else if (s === 2) { p.poly([[x, y + 1 * k], [x + 4 * k, y + 11 * k], [x - 4 * k, y + 11 * k]], mix(c, INK, 0.2)); p.orb(x - 5.4 * k, y + 2.4 * k, 5.2 * k, 5.2 * k, c); p.orb(x + 5.4 * k, y + 2.4 * k, 5.2 * k, 5.2 * k, c); p.orb(x, y - 5.4 * k, 5.4 * k, 5.4 * k, c); p.ell(x, y, 3 * k, 3 * k, c); }
  else { p.poly([[x, y - 11 * k], [x + 9 * k, y], [x, y + 11 * k], [x - 9 * k, y]], c, { dir: 'v' }); p.poly([[x, y - 8 * k], [x, y], [x - 6 * k, y]], mix(c, '#ffffff', 0.3)); }
}

/* court cards: a rat in the suit's colours */
function court(p, r, s) {
  const c = SC[s], X = 28, f = r === 13 ? '#8f8698' : r === 12 ? '#d9b08c' : '#a08c86', c2 = mix(c, '#ffffff', 0.3);
  p.part(q => { q.poly([[13, 64], [16, 54], [23, 50], [33, 50], [40, 54], [43, 64]], c, { dir: 'v' }); });
  if (r === 13) p.part(q => { q.poly([[14, 58], [18, 51], [28, 55], [38, 51], [42, 58], [38, 60], [28, 60], [18, 60]], '#fffaf0', { dir: 'v' }); });
  else if (r === 12) p.part(q => { for (let i = 0; i < 6; i++) q.orb(19 + i * 3.6, 53 + Math.sin(i / 5 * Math.PI) * 2.4, 1.8, 1.8, '#ffe08a'); });
  else p.part(q => { q.poly([[23, 50], [33, 50], [28, 58]], '#fffaf0'); });
  p.part(q => { q.orb(X - 10, 33, 6, 6, f); q.orb(X + 10, 33, 6, 6, f); }); p.ell(X - 10, 33.6, 3.4, 3.4, '#f2a3ab'); p.ell(X + 10, 33.6, 3.4, 3.4, '#f2a3ab');
  p.part(q => { q.orb(X, 38, 9.5, 9, f); q.orb(X, 44, 7, 6, f); });
  p.ell(X, 45.5, 5, 3.6, '#ead9cf');
  for (const d of [-1, 1]) { p.part(q => q.ell(X + d * 4, 37, 2.6, 2.8, '#fffaf0')); p.ell(X + d * 4 + 0.5, 37.4, 1.3, 1.6, INK); }
  p.part(q => q.ell(X, 42, 1.8, 1.4, '#ff8fa3'));
  p.line(X, 45, X, 46, INK); p.rect(X - 1, 47, 1, 2, '#ffffff'); p.rect(X, 47, 1, 2, '#ffffff');
  if (r === 13) { p.part(q => q.poly([[X - 9, 31], [X - 11, 21], [X - 5, 26], [X, 18], [X + 5, 26], [X + 11, 21], [X + 9, 31]], '#ffc93c', { dir: 'v' })); p.ell(X, 28, 1.4, 1.4, c); p.part(q => { q.curve(X - 1, 46, X - 6, 45, X - 8, 49, '#4b3b57', 2.4, 1); q.curve(X + 1, 46, X + 6, 45, X + 8, 49, '#4b3b57', 2.4, 1); }, { line: null }); p.line(X - 6, 33, X - 2, 34, INK, 1.4); p.line(X + 2, 34, X + 6, 33, INK, 1.4); }
  else if (r === 12) { p.part(q => { q.poly([[X - 8, 30], [X - 6, 24], [X - 2, 27], [X, 21], [X + 2, 27], [X + 6, 24], [X + 8, 30]], '#ffe08a', { dir: 'v' }); }); p.ell(X, 26, 1.2, 1.4, c); for (const d of [-1, 1]) { p.line(X + d * 6, 35, X + d * 8, 33, INK); p.line(X + d * 7, 36, X + d * 9, 35, INK); } p.ell(X, 46, 1.8, 1, '#dd2f4b'); p.ell(X - 6, 42, 1.4, 1, PINK); p.ell(X + 6, 42, 1.4, 1, PINK); }
  else { p.part(q => { q.poly([[X - 10, 31], [X - 7, 24], [X + 5, 22], [X + 10, 27], [X + 9, 31]], c, { dir: 'v' }); q.rect(X - 10, 30, 21, 3, c2); }); p.part(q => { q.curve(X + 6, 27, X + 12, 22, X + 11, 16, '#fffaf0', 3, 1.4); }); }
}
const PINK = '#ff9db0';

/* ---------- papers and finishes ---------- */
const inside = (x, y) => { const a = Math.min(x, CW - 1 - x), b = Math.min(y, CH - 1 - y); return !(a + b < 3 || (a === 0 && b < 3) || (b === 0 && a < 3)); };
const edge = (x, y) => inside(x, y) && (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1) || x === 0 || y === 0 || x === CW - 1 || y === CH - 1);
const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const hue = h => { h = ((h % 1) + 1) % 1; const f = n => { const k = (n + h * 6) % 6; return 1 - Math.max(0, Math.min(1, Math.min(k, 4 - k))); }; return pack(Math.round(120 + 135 * f(5)), Math.round(120 + 135 * f(3)), Math.round(120 + 135 * f(1))); };
const TAU = Math.PI * 2;
/* worked out once per pixel: how deep it lies in the card (0 is the outline, 255 is off the card) and where along the rim, 0..RIM */
const RIM = 2 * (CW + CH), DEEP = new Uint8Array(CW * CH).fill(255), ALONG = new Uint8Array(CW * CH);
for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) if (inside(x, y)) {
  let d = 9; for (let k = 0; k < 5; k++) if (d === 9 && (edge(x - k, y) || edge(x + k, y) || edge(x, y - k) || edge(x, y + k))) d = k; DEEP[y * CW + x] = d;
  const m = Math.min(x, y, CW - 1 - x, CH - 1 - y); ALONG[y * CW + x] = m === y ? x : m === CW - 1 - x ? CW + y : m === CH - 1 - y ? CW + CH + CW - 1 - x : 2 * CW + CH + CH - 1 - y;
}

/* paint(x, y, t) gives the paper colour, null for none; t runs 0..1 around the loop */
const K = (...l) => l.map(c => col(c)), dith = (x, y) => BAYER[(y & 3) * 4 + (x & 3)] / 16;
const cPlain = K('#eadbc6', '#fffdf6', '#fdf4e3'), cHot = K('#ffe27a', '#ffb347', '#ff7a3a', '#ffd0a8', '#fff1de'), cLoad = K('#ffffff', '#dcecff', '#8fb2dc', '#a9c8ec', '#c5dcf5'), cGild = K('#fffbe0', '#fff0a8', '#dc9a24', '#f5bd3c', '#ffd663'), cLuck = K('#a6e39a', '#b4dfa2', '#d5f5c4');
const cEcho = K('#b9a2f2', '#d6c8fa', '#efe8ff'), cGhost = K('#f3fbff', '#dff0fb'), cMag = K('#f7a9a9', '#ffe3df'), cGoo = K('#ffe08a', '#ffd35c', '#f2a92c', '#ecd9b0', '#fff2d0'), cGlass = K('#ffffffee', '#ffffffcc', '#d8f6ffc8', '#b8e8f8a8'), cCurse = K('#6a2f96', '#43206b', '#2b1449');
const cWild = Array.from({ length: 96 }, (_, i) => mix(hue(i / 96), '#ffffff', 0.42));
const PAPER = {
  '': (x, y) => cPlain[y > 57 ? 0 : x + y < 40 ? 1 : 2],
  hot: (x, y, t) => { const w = 40 + Math.sin(x * 0.42 + t * TAU) * 3 + Math.sin(x * 0.9 - t * TAU * 2) * 2, k = (y - w) / 22 + (dith(x, y) - 0.5) * 0.3; return cHot[k > 0.75 ? 0 : k > 0.42 ? 1 : k > 0.05 ? 2 : k > -0.25 ? 3 : 4]; },
  loaded: (x, y, t) => { const d = (x + y * 0.6 - t * 130 + 260) % 130, b = y / 64 + dith(x, y) * 0.35; return cLoad[d < 5 ? 0 : d < 9 ? 1 : b > 0.75 ? 2 : b > 0.4 ? 3 : 4]; },
  gilded: (x, y, t) => { const d = (x + y * 0.5 - t * 110 + 220) % 110, b = y / 64 + dith(x, y) * 0.4; return cGild[d < 6 ? 0 : d < 11 ? 1 : b > 0.85 ? 2 : b > 0.45 ? 3 : 4]; },
  lucky: (x, y) => { const u = (x + 3) % 14, v = (y + (Math.floor((x + 3) / 14) & 1) * 7) % 14, lf = (a, b) => (u - a) * (u - a) + (v - b) * (v - b) < 5.2; return cLuck[lf(3.6, 4) || lf(8.4, 4) || lf(3.6, 8.4) || lf(8.4, 8.4) || (v > 8 && v < 12 && Math.abs(u - 6 - (v - 8) * 0.4) < 0.7) ? 0 : y > 57 ? 1 : 2]; },
  echo: (x, y, t) => { const k = (Math.hypot(x - 27, y - 40) - t * 9 + 90) % 9; return cEcho[k < 1.6 ? 0 : k < 3 ? 1 : 2]; },
  ghost: (x, y, t) => { const w = Math.sin(x * 0.35 + t * TAU) * 2.5 + Math.sin(x * 0.17 - t * TAU) * 2; return (y - 38 + w) / 26 > dith(x, y) ? null : cGhost[y < 26 ? 0 : 1]; },
  magnet: (x, y, t) => cMag[(Math.hypot((x - 23) * 1.1, y - 70) + t * 8) % 8 < 1.5 ? 0 : 1],
  sticky: (x, y, t) => { const drip = 9 + [3, 7, 4, 11, 6, 3, 8, 13, 7, 4, 9, 5][Math.floor(x / 4) % 12] + Math.sin(t * TAU + x) * 0.8; return cGoo[y < drip ? (y < 3 ? 0 : x % 4 === 1 ? 1 : 2) : y > 57 ? 3 : 4]; },
  wild: (x, y, t) => cWild[Math.floor((x / 92 + y / 128 + t) * 96) % 96],
  glass: (x, y, t) => { const d = ((x * 1.2 + y - t * 100) % 100 + 100) % 100; return cGlass[d < 7 ? 0 : d > 12 && d < 15 ? 1 : (x + y) % 23 < 2 ? 2 : 3]; },
  cursed: (x, y, t) => { const n = Math.sin(x * 0.3 + t * TAU) + Math.sin(y * 0.22 - t * TAU) + Math.sin((x + y) * 0.17 + 1) + dith(x, y); return cCurse[n > 1.9 ? 0 : n > 0.7 ? 1 : 2]; }
};
const EDGE = { hot: '#c2351f', loaded: '#34558c', gilded: '#8a5a14', lucky: '#1f7a45', echo: '#5a3fb0', ghost: '#7fa8c9', magnet: '#a3243c', sticky: '#a8641a', wild: '#3b2a78', glass: '#3f8fb0', cursed: '#c45fe0' };
/* the bright side of every finish: stripes on the frame and the glow around a card with several */
const GLOW = RR.GLOW = { hot: '#ff7a2f', loaded: '#5f9bff', gilded: '#ffd23f', lucky: '#5fdc82', echo: '#b594ff', ghost: '#d8f2ff', magnet: '#ff5c72', sticky: '#ffae2e', wild: '#ff8fd8', glass: '#8fe4ff', cursed: '#c65cf0' };
/* light papers go first, so the index in the corner always stands on one */
const BANDS = ['gilded', 'hot', 'loaded', 'lucky', 'sticky', 'magnet', 'wild', 'echo', 'ghost', 'glass', 'cursed'];

/* Every buff has a gem, 7x7. Up to five sit in a row at the foot of the card, more climb its right edge; gold dots beside a gem show level 2 and 3 */
const GEM = {
  hot: [['...#...', '..##...', '.###.#.', '.#oo##.', '##oo###', '#oowoo#', '.#owo#.'], { '#': '#ff5a2b', o: '#ffc93c', w: '#fff6c9' }],
  loaded: [['.##w##.', '##www##', '#w###w#', 'ww#w#ww', '#w###w#', '##www##', '.##w##.'], { '#': '#4f7fd8', w: '#ffffff' }],
  gilded: [['..###..', '.#ooo#.', '#oowoo#', '#oowoo#', '#oowoo#', '.#ooo#.', '..###..'], { '#': '#d08a1c', o: '#ffd23f', w: '#fffbe0' }],
  lucky: [['.##.##.', '#######', '.##o##.', '..ooo..', '.##o##.', '#######', '.##.##.'], { '#': '#3fc46a', o: '#d2ffc4' }],
  echo: [['..###..', '.#...#.', '#..o..#', '#.ooo.#', '#..o..#', '.#...#.', '..###..'], { '#': '#b9a2f2', o: '#ffffff' }],
  ghost: [['..###..', '.#####.', '##e#e##', '##e#e##', '#######', '#######', '#.#.#.#'], { '#': '#e4f4ff', e: '#2b3a5a' }],
  magnet: [['.#####.', '#######', '##...##', '##...##', '##...##', 'ww...ww', 'ww...ww'], { '#': '#ff4f63', w: '#ffffff' }],
  sticky: [['...#...', '..##...', '..###..', '.#o###.', '.o####.', '.#####.', '..###..'], { '#': '#f2a92c', o: '#fff0c0' }],
  wild: [['...w...', '..rwg..', '.rrwgg.', 'wwwwwww', '.bbwoo.', '..bwo..', '...w...'], { r: '#ff5f7a', g: '#5fe08a', b: '#5fb4ff', o: '#ffc04d', w: '#ffffff' }],
  glass: [['.wwwww.', 'w##w##w', '#######', '.#ww##.', '..#w#..', '..###..', '...#...'], { '#': '#7fd0ee', w: '#ffffff' }],
  cursed: [['..###..', '.#ooo#.', '#ooxoo#', '#ooxoo#', '#ooxoo#', '.#ooo#.', '..###..'], { '#': '#b04fe0', o: '#ffe066', x: '#1a0d2e' }]
};
const cInk = col(INK), cGold = col('#ffd23f'), cPale = col('#fffdf6'), cWhite = col('#ffffff');
function seats(n) {
  const top = CH - (n > 2 ? 18 : 17), row = n < 6 ? n : n < 9 ? 4 : Math.ceil(n / 2), a = Math.min(10, 30 / Math.max(1, row - 1)), up = n - row, b = Math.min(10, 40 / Math.max(1, up)), l = [];
  for (let i = 0; i < row; i++) l.push([Math.round(4 + i * a), top, false]);
  for (let i = 0; i < up; i++) l.push([34, Math.round(top - (i + 1) * b), true]);
  return l;
}
function gem(p, x, y, id, l, side) {
  const [rows, c] = GEM[id]; p.rect(x + 1, y, 7, 9, cInk); p.rect(x, y + 1, 9, 7, cInk);
  for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) if (rows[j][i] !== '.') p.one(x + 1 + i, y + 1 + j, col(c[rows[j][i]]));
  if (l < 2) return; const w = l * 3 - 1, a = Math.floor((9 - w) / 2);
  if (side) p.rect(x - 3, y + a - 1, 4, w + 2, cInk); else p.rect(x + a - 1, y + 8, w + 2, 4, cInk);
  for (let k = 0; k < l; k++) { const u = side ? x - 2 : x + a + k * 3, v = side ? y + a + k * 3 : y + 9; p.rect(u, v, 2, 2, cGold); p.one(u, v, cPale); }
}
/* the same gem as a small picture for lists */
RR.gem = id => { const p = new Px(9, 9); gem(p, 0, 0, id, 1); return p; };

/* t runs around the fast loop of the finishes, T around the slow one of the foil */
function draw(c, t, T) {
  const p = new Px(CW, CH), D = p.d, on = RR.buffsOn(c), n = on.length, many = n > 1, solo = n === 1 ? on[0] : '', dark = solo === 'cursed', has = id => on.indexOf(id) >= 0;
  /* the paper: one finish, or a slanted band of each. Four fit, the highest levels win */
  if (!many) { const paper = PAPER[solo]; for (let i = 0; i < D.length; i++) if (DEEP[i] < 255) { const v = paper(i % CW, i / CW | 0, t); if (v !== null) D[i] = v; } }
  else {
    const bands = on.slice().sort((a, b) => c.b[b] - c.b[a]).slice(0, 4).sort((a, b) => BANDS.indexOf(a) - BANDS.indexOf(b)).map(id => PAPER[id]), m = bands.length;
    for (let i = 0; i < D.length; i++) if (DEEP[i] < 255) { const x = i % CW, y = i / CW | 0, q = (x + y * 0.62 + Math.sin(y * 0.3 + t * TAU) * 1.6) / 84 * m + (dith(x, y) - 0.5) * 0.22, v = bands[Math.max(0, Math.min(m - 1, Math.floor(q)))](x, y, t); D[i] = v === null ? cGhost[1] : v; }
  }
  /* the picture. With gems below it, it moves up a little */
  const art = new Px(CW, CH), ink = dark ? ['#a9b4ff', '#ff6d85', '#5fe0a8', '#ffb347'][c.s] : SC[c.s], up = many ? 6 : 0, left = n > 5 ? 3 : 0, line = dark ? '#1a0d2e' : mix(ink, INK, 0.55);
  if (c.r > 10 && c.r < 14) court(art, c.r, c.s);
  else if (has('wild')) { for (const [x, y, s] of (many ? [[19, 33, 0], [34, 33, 1], [19, 47, 3], [34, 47, 2]] : [[19, 33, 0], [34, 33, 1], [19, 50, 3], [34, 50, 2]])) bigSuit(art, x - left, y - up, s, 0.55); if (many) art.outline(INK); }
  else if (c.r === 14) { bigSuit(art, 27 - left, 41 - up, c.s, many ? 1.22 : 1.35, ink); art.outline(line); }
  else { bigSuit(art, 28 - left, 44 - up - (many ? 2 : 0), c.s, many ? 1 : 1.08, ink); art.outline(line); }
  if (many && !(c.r > 10 && c.r < 14)) art.outline(cPale);
  if (has('echo')) { const e = art.clone(), k = Math.round(Math.sin(t * TAU) * 1.5 + 3), v = col('#b9a2f2'); e.map(() => v); clipBlit(p, e, k, -k + 1); }
  if (solo === 'ghost') art.map((v, x, y) => (y - 44 + Math.sin(x * 0.35 + t * TAU) * 2) / 22 > dith(x, y) ? 0 : v);
  clipBlit(p, art, 0, 0);
  /* foil: a streak of light runs across a card with two buffs or more, under the index so that stays clear */
  if (many) for (let i = 0; i < D.length; i++) if (DEEP[i] < 255 && D[i]) { const d = (i % CW + (i / CW | 0) * 0.7 - T * 170 + 340) % 170; if (d < 6) D[i] = mix(D[i], cWhite, 0.62); else if (d > 9 && d < 12) D[i] = mix(D[i], cWhite, 0.36); }
  /* index */
  const g = GL[rankKey(c.r)], wd = g[0].length, gx = 5, gy = 5, idx = new Px(CW, CH);
  idx.text(gx, gy, g, ink); idx.text(gx + (wd > 9 ? 1 : 0), gy + 14, S9[c.s], ink);
  if (n && solo !== 'glass') idx.outline(dark ? '#1a0d2e' : cPale, true);
  clipBlit(p, idx, 0, 0);
  if (has('wild')) { for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) if (S9[c.s][j][i] === '#') p.one(gx + (wd > 9 ? 1 : 0) + i, gy + 14 + j, col(SC[(i + j + Math.floor(t * 12)) % 16 >> 2])); }
  for (const id of on) FX[id] && FX[id](p, t, c.b[id], id === solo);
  /* the edge: a thin line for one buff, running stripes in every buff's colour for more, and gold inside from three on */
  const ed = col(EDGE[solo] || '#cbb79c'), stripe = on.map(id => id === 'wild' ? 0 : col(GLOW[id])), rounds = many ? Math.round(RIM / (n * 9)) : 0;
  for (let i = 0; i < D.length; i++) {
    const d = DEEP[i], x = i % CW, y = i / CW | 0; if (d > 3) continue;
    if (d === 0) { if (!(solo === 'ghost' && y > 52 && (x + y + Math.floor(t * 4)) % 3)) D[i] = cInk; }
    else if (!n) continue;
    else if (!many) { if (d === 1 && !(solo === 'ghost' && y > 46)) D[i] = ed; }
    else if (d < 3) { const s = (ALONG[i] / RIM * rounds + (1 - t)) % 1 * n, v = stripe[s | 0] || cWild[Math.floor((ALONG[i] / RIM + t) * 96) % 96]; D[i] = d === 1 ? v : mix(v, cInk, 0.3); }
    else if (n > 2) { const s = (ALONG[i] / RIM - T + 1) % 1; D[i] = s < 0.06 || s > 0.5 && s < 0.56 ? cWhite : col(s < 0.1 || s > 0.46 && s < 0.6 ? '#ffe98a' : '#e0982a'); }
  }
  if (n > 2) for (const [x, y] of [[2, 2], [CW - 6, 2], [2, CH - 6], [CW - 6, CH - 6]]) { p.rect(x, y, 4, 4, cInk); p.rect(x + 1, y + 1, 2, 2, cGold); p.one(x + 1, y + 1, cPale); }
  /* gems */
  const at = seats(n); on.forEach((id, i) => gem(p, at[i][0], at[i][1], id, c.b[id], at[i][2]));
  if (n > 2) { const u = T * n, i = Math.floor(u); if (u - i < 0.5) star(p, at[i][0] + 7, at[i][1] + 1, u - i > 0.12 && u - i < 0.38 ? 2 : 1, cWhite); }
  if (c.x) { const s = new Px(CW, CH); s.text(many ? gx + wd + 2 : CW - 10, 5, ['..#..', '..#..', '#####', '..#..', '..#..'], '#3f7fd8'); s.outline('#ffffff', true); clipBlit(p, s, 0, 0); }
  return p;
}
function clipBlit(p, q, dx, dy) { const a = q.d, b = p.d; for (let y = 0; y < CH; y++) { const Y = y + dy; if (Y < 0 || Y >= CH) continue; for (let x = 0; x < CW; x++) { const v = a[y * CW + x], X = x + dx; if (v && X >= 0 && X < CW && DEEP[Y * CW + X] < 255) b[Y * CW + X] = v; } } }

/* moving details on top. solo: the only buff on the card, so there is room for its big mark in the corner */
const star = (p, x, y, r, c) => { c = col(c); for (let i = -r; i <= r; i++) { if (inside(x + i, y)) p.one(x + i, y, c); if (inside(x, y + i)) p.one(x, y + i, c); } };
const FX = {
  hot: (p, t) => { for (let i = 0; i < 7; i++) { const u = (t + i * 0.37) % 1, x = Math.round(6 + hash(i, 3) * 34 + Math.sin(u * TAU + i) * 2), y = Math.round(58 - u * 46); if (inside(x, y)) p.one(x, y, col(u > 0.6 ? '#ff7a3a' : '#ffd23f')); } },
  loaded: (p, t, l, solo) => { if (solo) for (const [x, y] of [[3, 3], [CW - 5, 3], [3, CH - 5], [CW - 5, CH - 5]]) { p.rect(x, y, 2, 2, '#34558c'); p.one(x, y, col('#ffffff')); } },
  gilded: (p, t) => { [[38, 9, 0], [36, 22, 0.4], [8, 42, 0.7]].forEach(([x, y, o]) => { const u = (t + o) % 1; if (u < 0.4) star(p, x, y, u < 0.1 || u > 0.3 ? 1 : 2, '#ffffff'); }); },
  lucky: (p, t) => { [[37, 10, 0], [8, 40, 0.33], [40, 56, 0.66]].forEach(([x, y, o]) => { const u = (t + o) % 1; if (u < 0.4) star(p, x, y, u < 0.1 || u > 0.3 ? 1 : 2, '#ffd23f'); }); },
  ghost: (p, t, l, solo) => { if (solo) p.text(33, Math.round(10 + Math.sin(t * TAU) * 1.5), ['.###.', '#####', '#.#.#', '#####', '#####', '#.#.#'], '#9fc4de'); },
  magnet: (p, t, l, solo) => { if (!solo) return; const s = new Px(CW, CH); s.text(33, 5, ['.######.', '########', '###..###', '##....##', '##....##', '##....##'], '#d9304a'); s.rect(33, 11, 2, 2, '#e4e8f2'); s.rect(39, 11, 2, 2, '#e4e8f2'); s.outline(INK); clipBlit(p, s, 0, 0); if (t % 0.5 < 0.25) { p.one(34, 15, col('#d9304a')); p.one(40, 15, col('#d9304a')); p.one(37, 14, col('#d9304a')); } },
  sticky: (p, t) => { const y = Math.round(30 + ((t * 24) % 24)); if (inside(40, y)) { p.rect(39, y, 2, 3, '#f2a92c'); p.one(39, y, col('#ffe08a')); } },
  wild: (p, t) => { const a = t * TAU; star(p, Math.round(26 + Math.cos(a) * 14), Math.round(41 + Math.sin(a) * 16), 1, '#ffffff'); },
  glass: (p, t, l) => { p.line(34, 2, 38, 10, '#ffffff'); p.line(38, 10, 35, 15, '#ffffff'); p.line(38, 10, 44, 13, '#ffffff'); if (l > 1) { p.line(44, 34, 39, 37, '#ffffff'); p.line(39, 37, 41, 44, '#ffffff'); } },
  cursed: (p, t, l, solo) => { if (!solo) return; const o = t < 0.88, s = new Px(CW, CH); if (o) { s.text(32, 6, ['..###..', '.#####.', '#######', '.#####.', '..###..'], '#ffe066'); const k = Math.round(Math.sin(t * TAU) * 1.2); s.rect(35 + k, 7, 1, 3, INK); } else s.rect(32, 8, 7, 1, '#ffe066'); s.outline('#1a0d2e'); clipBlit(p, s, 0, 0); }
};

const cache = new Map(), keep = (key, make) => { let p = cache.get(key); if (p) return p; if (cache.size > 2600) for (const k of cache.keys()) { cache.delete(k); if (cache.size < 2400) break; } p = make(); cache.set(key, p); return p; };
const mark = c => { let s = ''; if (c.b) for (const id of RR.buffsOn(c)) s += id[0] + id[1] + c.b[id]; return s; };
/* how many pictures a card has: plain ones stand still, foil needs twice the time to go round */
const frames = c => { let n = 0; for (const id in c.b) if (++n > 1) break; return n > 1 ? RR.CARD_FRAMES * 2 : n ? RR.CARD_FRAMES : 1; };
const auraKey = (on, n) => 'aura|' + on.join() + '|' + (n || 0) % RR.CARD_FRAMES;
const cardKey = (c, f) => c.r + '|' + c.s + '|' + mark(c) + '|' + (c.x ? 1 : 0) + '|' + f;
/* the card's picture for frame n */
RR.cardPx = (c, n) => { const F = frames(c), f = (n || 0) % F; return keep(cardKey(c, f), () => draw(c, f % RR.CARD_FRAMES / RR.CARD_FRAMES, f / F)); };
/* has frame n been drawn already? A new one takes a few milliseconds, so a screen full of cards makes only some at a time */
RR.cardMade = (c, n) => { const F = frames(c); return cache.has(cardKey(c, (n || 0) % F)) && (F <= RR.CARD_FRAMES || cache.has(auraKey(RR.buffsOn(c), n))); };

/* the fire around a card with two buffs or more, in all their colours. It reaches AURA pixels past the card on every side */
const AU = RR.AURA = 10, AW = CW + AU * 2, AH = CH + AU * 2;
const smooth = (x, y, per) => { const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), h = (i, j) => hash(i, ((j % per) + per) % per); return (h(X, Y) * (1 - a) + h(X + 1, Y) * a) * (1 - b) + (h(X, Y + 1) * (1 - a) + h(X + 1, Y + 1) * a) * b; };
RR.auraPx = (c, n) => {
  const on = RR.buffsOn(c), m = on.length; if (m < 2) return null; const f = (n || 0) % RR.CARD_FRAMES;
  return keep(auraKey(on, f), () => {
    const p = new Px(AW, AH), t = f / RR.CARD_FRAMES, reach = [0, 0, 5, 7.5, 9.5][Math.min(4, m)], tone = on.map(id => { const g = col(GLOW[id]); return [mix(g, cInk, 0.45), g, mix(g, cWhite, 0.55)]; });
    for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) {
      const cx = x - AU, cy = y - AU, dx = Math.max(-cx, 0, cx - CW + 1), dy = Math.max(-cy, 0, cy - CH + 1); if (!dx && !dy && cx > 2 && cx < CW - 3 && cy > 2 && cy < CH - 3) continue;
      const d = Math.hypot(dx, dy), far = reach * (1.12 - 0.5 * cy / CH); if (d > far + 1) continue;
      const v = smooth(x / 5, (y + t * 40) / 5, 8) * 0.62 + smooth(x / 2.5 + 40, (y + t * 40) / 2.5, 16) * 0.38, k = v * 1.3 + 0.14 - d / far; if (k < 0.1 + dith(x, y) * 0.16) continue;
      const a = Math.atan2(cy - CH / 2, (cx - CW / 2) * 1.35) / TAU, i = Math.floor((((a + t / 2) * 2) % 1 + 1) % 1 * m), T = on[i] === 'wild' ? null : tone[i], q = k > 0.72 ? 2 : k > 0.36 ? 1 : 0;
      p.d[y * AW + x] = T ? T[q] : mix(cWild[Math.floor((((a + t) % 1 + 1) % 1) * 96) % 96], q ? cWhite : cInk, q ? q * 0.2 : 0.35);
    }
    return p;
  });
};

/* card backs, one per floor */
const BACKS = { drain: ['#1f6f6a', '#2f9f8f', '#bfe0a0'], boat: ['#8a2f3f', '#c24a55', '#ffd9a0'], main: ['#5a2a8a', '#8a4fc0', '#ffd23f'], high: ['#1f3f7a', '#3568b0', '#e4e8f2'], pent: ['#20132b', '#4a2f6b', '#ffc93c'] };
RR.backPx = floor => {
  const key = 'back:' + floor; if (cache.has(key)) return cache.get(key);
  const [a, b, g] = BACKS[floor] || BACKS.drain, p = new Px(CW, CH);
  for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) if (inside(x, y)) {
    const m = Math.min(x, y, CW - 1 - x, CH - 1 - y); let c = '#fdf4e3';
    if (m >= 3) { const u = (x + y) % 8, v = (x - y + 64) % 8; c = u === 0 || v === 0 ? b : a; if (m === 3) c = mix(a, INK, 0.3); }
    p.one(x, y, col(c));
  }
  p.part(q => { q.orb(22.5, 32, 11, 11, b, { dith: 0.4 }); }, { line: mix(a, INK, 0.5) });
  p.part(q => { q.poly([[14, 33], [30, 26], [32, 32], [32, 33]], mix(g, '#ffffff', 0.4)); q.poly([[14, 33], [32, 33], [32, 39], [14, 39]], g, { dir: 'v' }); }); p.ell(19, 36, 1.4, 1.2, mix(g, INK, 0.45)); p.ell(26, 36, 1.8, 1.4, mix(g, INK, 0.45)); p.dot(27, 30, mix(g, INK, 0.35));
  for (const [x, y] of [[6, 6], [CW - 9, 6], [6, CH - 9], [CW - 9, CH - 9]]) { p.rect(x, y, 3, 3, g); p.one(x + 1, y + 1, col(a)); }
  for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) if (edge(x, y)) p.one(x, y, col(INK));
  cache.set(key, p); return p;
};
/* a card with an unknown face: "?" on paper, used for face-down cards you own */
RR.shadePx = () => { if (cache.has('shade')) return cache.get('shade'); const p = new Px(CW, CH); for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) if (inside(x, y)) p.one(x, y, col(edge(x, y) ? INK : '#000000')); cache.set('shade', p); return p; };

/* burn away: k goes 0..1, fire eats the card from the bottom corner */
RR.burnPx = (src, k) => {
  const p = new Px(src.w, src.h);
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
    const v = src.d[y * src.w + x]; if (!v) continue;
    const n = hash(x >> 1, y >> 1) * 0.28 + hash(x >> 3, y >> 3) * 0.3, d = (src.h - y) / src.h * 0.62 + (x / src.w) * 0.18 + n - k * 1.62 + 0.12;
    if (d < 0) continue;
    p.d[y * p.w + x] = d < 0.035 ? col('#fff6c9') : d < 0.08 ? col('#ffc93c') : d < 0.14 ? col('#ff6a2b') : d < 0.22 ? mix(v, '#3b1420', 0.75) : d < 0.32 ? mix(v, '#5b2a20', 0.35) : v;
  }
  return p;
};
/* teeth marks for the croc */
RR.bitePx = (src, n) => { const p = src.clone(), B = [[40, 8, 12], [4, 30, 13], [42, 44, 14], [16, 60, 15], [22, 24, 20]]; for (let i = 0; i < n && i < B.length; i++) { const [bx, by, r] = B[i]; for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const a = Math.atan2(y - by, x - bx), d = Math.hypot(x - bx, y - by); if (d < r + Math.abs(Math.sin(a * 4)) * 3) p.d[y * p.w + x] = 0; } } return p; };
})(typeof window !== 'undefined' ? window : globalThis);
