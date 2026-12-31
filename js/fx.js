/* River Rat - effects: the moving carpet behind everything, chunky particles, pixel fire,
   screen shake and the dithered wipe between screens. One animation loop drives it all. */
(function (root) {
'use strict';
const RR = root.RR, { col, parts, BAYER, INK } = RR;
const FX = RR.FX = { calm: false, cell: 3 };
const loops = [];
FX.each = fn => { loops.push(fn); return () => { const i = loops.indexOf(fn); if (i >= 0) loops.splice(i, 1); }; };

/* ---------- themes: five carpet tones, dark to light ---------- */
const THEME = {
  title: ['#0b2a3a', '#0f3b4c', '#155463', '#1f7a7a', '#f0a63c'],
  drain: ['#0a2a2c', '#0f3a3a', '#164e49', '#1f6a5c', '#8fd06a'],
  boat:  ['#33121f', '#4a1a28', '#692735', '#8f3b3f', '#ffb45c'],
  main:  ['#2a123c', '#3d1a52', '#56246b', '#77338a', '#ff7dae'],
  high:  ['#0e1b3d', '#152854', '#1e3a70', '#2c5592', '#7fd8f0'],
  pent:  ['#1c0f1a', '#2f1624', '#4c1c2c', '#702a34', '#ffc93c'],
  shop:  ['#3a1d14', '#542b1a', '#734021', '#96582b', '#ffd76a'],
  lose:  ['#17121f', '#211a2c', '#2d243c', '#3d3150', '#8f7fae'],
  win:   ['#4a2a08', '#6d400c', '#99600f', '#cf8d1c', '#fff0b8']
};
RR.THEME = THEME;
const rgb = c => { const p = parts(col(c)); return [p[0] / 255, p[1] / 255, p[2] / 255]; };

/* ---------- background: rows of river waves laid out like casino carpet ---------- */
const FRAG = `precision mediump float;
uniform vec2 R;uniform float T,P,H;uniform vec3 C[5];
float by(vec2 p){vec2 q=mod(floor(p),4.);float a=mod(q.x+q.y*2.,4.);vec2 h=floor(q/2.);vec2 l=mod(q,2.);
 float f=mod(l.x*2.+l.y*3.,4.);float g=mod(h.x*2.+h.y*3.,4.);return (f*4.+g)/16.+.03;}
float h2(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}
void main(){
 vec2 px=gl_FragCoord.xy;vec2 uv=(px-.5*R)/min(R.x,R.y);
 float t=T;vec2 p=uv*4.6;
 p+=vec2(sin(p.y*.9+t*.31)+.45*sin(p.y*2.1-t*.23),cos(p.x*.8-t*.27)+.45*cos(p.x*1.9+t*.19))*(.3+P*.18);
 p.y-=t*.16;p.x+=sin(t*.07)*.8;
 float r=floor((p.y-1.)*2.)+1.,d=0.;vec2 id=vec2(0.);float hit=0.;
 for(int j=0;j<4;j++){if(hit<.5){float rr=r+float(j);float o=mod(rr,2.);float cx=floor((p.x-o)*.5+.5)*2.+o;float dd=length(p-vec2(cx,rr*.5));if(dd<1.){d=dd;id=vec2(cx,rr);hit=1.;}}}
 float k=d*4.+P*.6;float ring=mod(floor(k),2.);float line=smoothstep(.0,.16,fract(k))*smoothstep(.0,.16,1.-fract(k));
 float tw=h2(id);float glow=.5+.5*sin(t*(.35+tw*.5)+tw*6.28);
 float big=.5+.5*sin(uv.x*2.3+t*.21)*cos(uv.y*2.7-t*.17);
 float v=.6+ring*.7+line*.3+big*1.0+glow*tw*.45+P*.9;
 v-=dot(uv,uv)*.75;
 v+=(by(px)-.5)*.7;
 vec3 c=v<.75?C[0]:v<1.55?C[1]:v<2.45?C[2]:C[3];
 if(tw>.8&&hit>.5&&d>.78&&d<.9)c=mix(c,C[4],.6*step(by(px),.2+glow*.6+P*.3));
 c=mix(c,vec3(.75,.08,.16),H*step(by(px+1.),H*.8));
 gl_FragColor=vec4(c,1.);}`;
let gl, U, bg, bgOK = false, tNow = 0, pal = THEME.title.map(rgb), palTo = pal, pulse = 0, hurt = 0, bgSkip = false, bgWait = 0;
function initBg(cv) {
  bg = cv;
  try {
    gl = cv.getContext('webgl', { antialias: false, alpha: false, depth: false, powerPreference: 'low-power', preserveDrawingBuffer: false });
    if (!gl) throw 0;
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    U = n => gl.getUniformLocation(pr, n); U = { R: U('R'), T: U('T'), P: U('P'), H: U('H'), C: U('C') }; bgOK = true;
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); bgOK = false; });
  } catch (e) { bgOK = false; }
}
function drawBg(dt) {
  if (!bgOK) return;
  let moving = false;
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { const d = palTo[i][j] - pal[i][j]; if (Math.abs(d) > 0.002) { pal[i][j] += d * Math.min(1, dt * 3.4); moving = true; } }
  if (FX.calm && !moving && hurt < 0.02 && !FX.bgDirty) return; FX.bgDirty = false;
  gl.viewport(0, 0, bg.width, bg.height); gl.uniform2f(U.R, bg.width, bg.height); gl.uniform1f(U.T, FX.calm ? 12 : tNow); gl.uniform1f(U.P, FX.calm ? 0 : pulse); gl.uniform1f(U.H, hurt); gl.uniform3fv(U.C, new Float32Array([].concat(...pal))); gl.drawArrays(gl.TRIANGLES, 0, 3);
}
let themeName = 'title';
FX.theme = function (name) { const t = THEME[name] || THEME.title; themeName = name; palTo = t.map(rgb); if (!bgOK && document.body) document.body.style.background = `radial-gradient(circle at 50% 40%, ${t[2]}, ${t[0]})`; };
FX.pulse = v => { pulse = Math.min(1.4, pulse + v); };
FX.hurt = v => { hurt = Math.min(0.8, hurt + v * (FX.calm ? 0.3 : 1)); };

/* ---------- particles ---------- */
/* All of it is painted by hand into one small picture, so a thousand bits cost hardly more than ten. Bits are as big as the chunky grid,
   but they move in steps of a third of it: big pixels on smooth paths. */
let cv, g, W = 0, H = 0, N = 1, BW = 0, BH = 0, im = null, buf = null, P = [], flights = [], wiping = null;
const R = Math.random, C3 = () => FX.cell, NONE = [1e9, 1e9, 0, 0];
let now = NONE.slice(), was = NONE.slice(); /* the part of the picture painted in this frame, and in the one before: left, top, right, bottom */
FX.size = function () {
  const c = FX.cell = Math.max(2, Math.round(Math.min(innerWidth, innerHeight) / 150)); W = Math.ceil(innerWidth / c); H = Math.ceil(innerHeight / c);
  N = Math.max(1, Math.min(c, Math.floor(Math.sqrt(420000 / (W * H))))); BW = W * N; BH = H * N;
  if (cv) { cv.width = BW; cv.height = BH; im = g.createImageData(BW, BH); buf = new Uint32Array(im.data.buffer); now = NONE.slice(); was = NONE.slice(); }
  if (bg) { const k = Math.max(3, Math.round(Math.min(innerWidth, innerHeight) / 130)); bg.width = Math.ceil(innerWidth / k); bg.height = Math.ceil(innerHeight / k); FX.bgDirty = true; }
};
const inks = {}, ink = c => typeof c === 'number' ? c : inks[c] || (inks[c] = col(c));
/* a filled box in the picture. Everything is made of these */
function box(x, y, w, h, c) {
  let r = x + w, b = y + h; if (x < 0) x = 0; if (y < 0) y = 0; if (r > BW) r = BW; if (b > BH) b = BH; if (x >= r || y >= b) return;
  if (x < now[0]) now[0] = x; if (y < now[1]) now[1] = y; if (r > now[2]) now[2] = r; if (b > now[3]) now[3] = b;
  for (let i = y * BW; y < b; y++, i += BW) if (r - x > 24) buf.fill(c, i + x, i + r); else for (let k = i + x, e = i + r; k < e; k++) buf[k] = c;
}
/* wipes off what the last frame painted, and hands the changed part of the picture to the page */
function wash() { const o = was; was = now; now = o; now[0] = now[1] = 1e9; now[2] = now[3] = 0; for (let y = was[1]; y < was[3]; y++) buf.fill(0, y * BW + was[0], y * BW + was[2]); }
function show() { const x = Math.min(now[0], was[0]), y = Math.min(now[1], was[1]), w = Math.max(now[2], was[2]) - x, h = Math.max(now[3], was[3]) - y; if (w > 0 && h > 0) g.putImageData(im, 0, 0, x, y, w, h); }

const add = o => { if (P.length < 3000) P.push(o); };
const amount = n => FX.calm ? Math.ceil(n * 0.35) : n;
const KIND = {
  spark: ['#fff6c9', '#ffc93c', '#ff8f3a'], ember: ['#ffe27a', '#ff8f3a', '#e8364f'], coin: ['#ffc93c'], chip: ['#e8364f', '#3f8fd0', '#3fae6b', '#ffffff'], smoke: ['#6a5a86', '#4b3b68', '#8a7aa6'], star: ['#ffffff', '#fff0b8', '#ffd23f'],
  shard: ['#ffffff', '#bfeaf7', '#8fd4ea'], goo: ['#f2a92c', '#ffd35c'], gas: ['#8fe06a', '#5fae4a', '#c0f09a'], confetti: ['#ff5f7a', '#ffd23f', '#5fd0c9', '#a98ae0', '#ffffff'], hex: ['#c45fe0', '#7a2fae', '#43206b'], ice: ['#ffffff', '#bfe4f5'], heart: ['#ff7d8f', '#e8364f'], blood: ['#e8364f', '#8a1f3a']
};
/* burst('spark', x, y, {n, c:[colours], v:speed, g:gravity, life, up}) with x,y in page pixels */
FX.burst = function (kind, x, y, o) {
  o = o || {}; const c = C3(), n = amount(o.n || 14), cs = o.c || KIND[kind] || ['#ffffff'];
  for (let i = 0; i < n; i++) {
    const a = o.a != null ? o.a + (R() - 0.5) * (o.arc || 1) : R() * Math.PI * 2, v = (o.v || 60) * (0.35 + R() * 0.9) / 3;
    add({ k: kind, x: x / c + (R() - 0.5) * (o.w || 0) / c, y: y / c + (R() - 0.5) * (o.h || 0) / c, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up || 0) / 3, g: o.g == null ? 60 : o.g / 3, t: -(o.delay || 0) - R() * (o.spread || 0), life: (o.life || 0.7) * (0.6 + R() * 0.7), s: o.s || (1 + (R() * 2 | 0)), c: ink(cs[R() * cs.length | 0]), r: R() * 6.28, drag: o.drag || 1.2 });
  }
};
/* things that fly from A to B in an arc: coins, chips, sparks. done(i) on each landing */
FX.fly = function (kind, from, to, o) {
  o = o || {}; const n = Math.max(1, Math.min(o.max || 14, o.n || 5)), c = C3(), cs = KIND[kind] || ['#ffffff'];
  for (let i = 0; i < n; i++) flights.push({ k: kind, x0: from.x / c + (R() - 0.5) * (o.w || 24) / c, y0: from.y / c + (R() - 0.5) * (o.h || 14) / c, x1: to.x / c, y1: to.y / c, cx: (from.x + to.x) / 2 / c + (R() - 0.5) * 50, cy: Math.min(from.y, to.y) / c - 8 - R() * 26, t: -i * (o.gap || 0.045), d: (o.d || 0.42) * (0.9 + R() * 0.25), i, n, done: o.done, c: ink(o.c || cs[i % cs.length]) });
};
/* breaks a picture into pieces of itself, big ones and small ones. rect = where it is on the page. They burst apart fast, then drop */
FX.shatter = function (px, rect, o) {
  o = o || {}; const c = C3(), k = rect.width / px.w / c, cx = px.w / 2, cy = px.h * 0.55, far = Math.hypot(cx, cy), big = o.n || 4, half = big / 2;
  const piece = (x, y, n) => {
    let full = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (x + i < px.w && y + j < px.h && px.d[(y + j) * px.w + x + i]) full++; if (full < n * n / 3 || (FX.calm && R() > 0.3)) return;
    const dx = x + n / 2 - cx, dy = y + n / 2 - cy, a = Math.atan2(dy, dx) + (R() - 0.5) * 0.7, v = (o.v || 60) * (0.35 + 0.5 * Math.hypot(dx, dy) / far + R() * 0.75) * (n > half ? 0.8 : 1.1);
    add({ k: 'bit', px, sx: x, sy: y, n, s: n * k, x: rect.left / c + (x + n / 2) * k, y: rect.top / c + (y + n / 2) * k, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up == null ? 22 : o.up), g: o.g == null ? 120 : o.g, t: 0, life: (o.life || 0.9) * (0.65 + R() * 0.7), r: 0, drag: o.drag || 2.2 });
  };
  for (let y = 0; y < px.h; y += big) for (let x = 0; x < px.w; x += big) if (R() < 0.42) piece(x, y, big); else for (let i = 0; i < 4; i++) piece(x + (i & 1) * half, y + (i >> 1) * half, half);
};
FX.ring = (x, y, color, o) => { o = o || {}; add({ k: 'ring', x: x / C3(), y: y / C3(), vx: 0, vy: 0, g: 0, t: -(o.delay || 0), life: o.life || 0.45, s: (o.r || 70) / C3(), c: ink(color || '#fff6c9'), r: 0, drag: 0 }); };

const COIN = [[[1, 0, 3, 1], [0, 1, 5, 3], [1, 4, 3, 1]], [[1, 0, 2, 1], [0, 1, 4, 3], [1, 4, 2, 1]], [[0, 0, 2, 5]], [[1, 0, 2, 1], [0, 1, 4, 3], [1, 4, 2, 1]]], DARK = col(INK), WHITE = col('#ffffff'), CREAM = col('#fff0b8'), NIGHT = col('#170d22');
/* one bit with its middle at x,y (in cells). u runs from 0 to 1 over its life: they all shrink away at the end */
function drawBit(p, x, y, u) {
  const k = p.k, c = p.c, n = N; x = Math.round(x * n); y = Math.round(y * n); const end = u > 0.6 ? 1 - (u - 0.6) * 2.2 : 1;
  if (k === 'coin' || k === 'chip') {
    const f = COIN[(p.r | 0) & 3], w = f[f.length > 1 ? 1 : 0][2]; box(x - 3 * n, y - 2 * n, (w + 2) * n, 5 * n, DARK); box(x - 2 * n, y - 3 * n, Math.max(2, f[0][2]) * n, 7 * n, DARK);
    for (const q of f) box(x + (q[0] - 2) * n, y + (q[1] - 2) * n, q[2] * n, q[3] * n, c); box(x - n, y - n, n, (k === 'coin' ? 2 : 3) * n, k === 'coin' ? CREAM : WHITE); return;
  }
  if (k === 'bit') { /* a piece of a picture */
    const S = Math.max(1, Math.round(p.s * n * end)), d = p.px.d, w = p.px.w, q = p.n / S, x0 = x - (S >> 1), y0 = y - (S >> 1); if (x0 >= BW || y0 >= BH || x0 + S <= 0 || y0 + S <= 0) return;
    if (x0 < now[0]) now[0] = Math.max(0, x0); if (y0 < now[1]) now[1] = Math.max(0, y0); if (x0 + S > now[2]) now[2] = Math.min(BW, x0 + S); if (y0 + S > now[3]) now[3] = Math.min(BH, y0 + S);
    for (let j = 0; j < S; j++) { const Y = y0 + j; if (Y < 0 || Y >= BH) continue; const row = (p.sy + (j * q | 0)) * w + p.sx, at = Y * BW; for (let i = 0; i < S; i++) { const X = x0 + i, v = d[row + (i * q | 0)]; if (v && X >= 0 && X < BW) buf[at + X] = v; } } return;
  }
  if (k === 'star') { const a = Math.round((0.5 + 1.9 * Math.sin(Math.min(1, u * 1.15) * Math.PI)) * n), h = n >> 1; box(x - a, y - h, a * 2 + 1, n, c); box(x - h, y - a, n, a * 2 + 1, c); }
  else if (k === 'smoke' || k === 'gas') { const q = Math.max(1, Math.round((1 - u) * (p.s + 2) * n)), e = Math.min(q, n); box(x - q, y - q + e, q * 2, q * 2 - e, c); box(x - q + e, y - q, Math.max(1, q * 2 - e * 2), q * 2 + e, c); }
  else if (k === 'shard') { const q = Math.max(1, Math.round(p.s * n * end)); box(x, y, q, n, c); box(x, y + n, Math.max(1, q - n), n, c); if (p.s > 2) box(x, y + 2 * n, n, n, c); }
  else if (k === 'heart') { box(x - n, y, n, n, c); box(x + n, y, n, n, c); box(x - n, y + n, 3 * n, n, c); box(x, y + 2 * n, n, n, c); }
  else if (k === 'confetti') { const w = Math.max(1, Math.round(Math.abs(Math.cos(p.r * 0.7)) * 2 * n * end)); box(x - (w >> 1), y - n, w, Math.max(1, Math.round(2 * n * end)), c); }
  else { const q = Math.max(1, Math.round(p.s * n * end)); box(x - (q >> 1), y - (q >> 1), q, q, c); }
}
function drawRing(p, u) {
  const e = 1 - (1 - u) * (1 - u) * (1 - u), r = p.s * e * N, th = Math.max(1, Math.round((1 - u) * 2.4 * N)), x = p.x * N, y = p.y * N, m = Math.max(16, Math.ceil(r * 6.284 / Math.max(1, th * 0.7)));
  for (let a = 0; a < m; a++) { const w = a / m * 6.28319; box(Math.round(x + Math.cos(w) * r - th / 2), Math.round(y + Math.sin(w) * r - th / 2), th, th, p.c); }
}
function drawFx(dt) {
  if (!P.length && !flights.length && !wiping && now[2] <= now[0]) return;
  wash(); let j = 0;
  for (let i = 0; i < P.length; i++) {
    const p = P[i]; p.t += dt; if (p.t < 0) { P[j++] = p; continue; }
    const u = p.t / p.life; if (u >= 1) continue; P[j++] = p;
    if (p.k === 'ring') { drawRing(p, u); continue; }
    const dr = Math.exp(-p.drag * dt); p.vx *= dr; p.vy = p.vy * dr + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 14;
    if (p.k === 'coin' && p.y > H - 3 && p.vy > 0) { p.y = H - 3; p.vy *= -0.45; p.vx *= 0.7; }
    drawBit(p, p.x, p.y, u);
  }
  P.length = j; j = 0; const land = [];
  for (let i = 0; i < flights.length; i++) {
    const p = flights[i]; p.t += dt; if (p.t < 0) { flights[j++] = p; continue; }
    const u = Math.min(1, p.t / p.d), e = u * u * (3 - 2 * u), v = 1 - e, x = v * v * p.x0 + 2 * v * e * p.cx + e * e * p.x1, y = v * v * p.y0 + 2 * v * e * p.cy + e * e * p.y1;
    if (u >= 1) { if (p.done) land.push(p); continue; }
    flights[j++] = p; if (p.k === 'spark') { const X = Math.round(x * N), Y = Math.round(y * N); box(X - N, Y - N, 3 * N, 3 * N, p.c); box(X, Y, N, N, WHITE); if (R() < 0.6) add({ k: 'dot', x, y, vx: 0, vy: 0, g: 10, t: 0, life: 0.25, s: 1, c: p.c, r: 0, drag: 0 }); } else { p.r = p.t * 16 + p.i; p.s = 2; drawBit(p, x, y, 0.5); }
  }
  flights.length = j; for (const p of land) p.done(p.i, p.n);
  if (wiping) {
    const w = wiping; w.t += dt; const d = w.t < w.a ? w.t / w.a : 1 - (w.t - w.a - 0.05) / w.b;
    if (w.t >= w.a && !w.did) { w.did = true; box(0, 0, BW, BH, NIGHT); try { w.mid(); } finally { w.oks.forEach(f => f()); } }
    else { const q = 4, z = q * N, k = Math.max(0, Math.min(1, d)) * 1.5; if (k > 0) for (let y = 0; y < H; y += q) for (let x = 0; x < W; x += q) { const b = (BAYER[((y / q) & 3) * 4 + ((x / q) & 3)] + 0.5) / 16, m = (w.did ? 1 - x / W : x / W) * 0.5; if (b * 0.5 + m < k - 0.001) box(x * N, y * N, z, z, NIGHT); } }
    if (w.did && w.t > w.a + 0.05 + w.b) { wiping = null; w.end && w.end(); }
  }
  show();
}
/* covers the screen, runs mid() while it is dark, then opens again */
FX.wipe = function (mid) {
  return new Promise(ok => {
    if (FX.calm) { wiping = null; mid(); ok(); return; }
    /* still closing over an earlier screen: only the newest one gets shown */
    if (wiping && !wiping.did) { wiping.mid = mid; wiping.oks.push(ok); return; }
    const a = 0.2, open = wiping ? Math.max(0, Math.min(1, 1 - (wiping.t - wiping.a - 0.05) / wiping.b)) : 0;
    wiping = { t: a * open, a, b: 0.24, mid, oks: [ok] };
  });
};
FX.clear = () => { P.length = 0; flights.length = 0; };

/* ---------- fire that burns on top of a panel ---------- */
const FIRE = ['#00000000', '#3b124d00', '#4a1650', '#7a1f4a', '#a82a3c', '#d9432f', '#f0682a', '#ff932e', '#ffbe3d', '#ffe27a', '#fff8d9'].map(col);
FX.fire = function (canvas, w, h) {
  const d = new Float32Array(w * h); canvas.width = w; canvas.height = h;
  const c = canvas.getContext('2d'), im = c.createImageData(w, h), o = new Uint32Array(im.data.buffer); let acc = 0, cold = true;
  const f = { heat: 0, now: 0, step(dt) {
    f.now += (f.heat - f.now) * Math.min(1, dt * 5); acc += dt;
    if (acc < 0.045) return; acc = 0;
    if (f.now < 0.02 && f.heat === 0) { if (!cold) { cold = true; d.fill(0); c.clearRect(0, 0, w, h); } return; } cold = false;
    for (let x = 0; x < w; x++) d[(h - 1) * w + x] = f.now * (0.72 + R() * 0.45);
    for (let y = 0; y < h - 1; y++) for (let x = 0; x < w; x++) { const s = (x + (R() * 3 | 0) - 1 + w) % w; d[y * w + x] = Math.max(0, d[(y + 1) * w + s] - R() * 0.115 * (1.3 - f.now * 0.45)); }
    for (let i = 0; i < d.length; i++) { const k = Math.min(FIRE.length - 1, d[i] * FIRE.length | 0); o[i] = k < 2 ? 0 : FIRE[k]; }
    c.putImageData(im, 0, 0);
  } };
  return f;
};

/* ---------- shake ---------- */
/* It moves by whole pixels of the screen and never tilts: the page stays sharp while it shakes. */
let shaker = null, trauma = 0, sTime = 0, moved = '';
FX.shake = v => { if (!FX.calm) trauma = Math.min(1, trauma + v); };
function drawShake(dt) {
  if (!shaker || (!trauma && !moved)) return;
  trauma = Math.max(0, trauma - dt * 1.9); sTime += dt * 38; const d = root.devicePixelRatio || 1, k = trauma * trauma * d, a = Math.round(Math.sin(sTime * 1.3) * k * 16) / d, b = Math.round(Math.cos(sTime * 1.7 + 1) * k * 13) / d, to = a || b ? `translate(${a}px,${b}px)` : '';
  if (to !== moved) shaker.style.transform = moved = to;
}

/* ---------- loop ---------- */
let last = 0;
function frame(t) {
  root.requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0, (t - last) / 1000) || 0.016); last = t;
  tNow += dt * (1 + pulse * 2); pulse *= Math.pow(0.12, dt); hurt = Math.max(0, hurt - dt * 1.5);
  for (const f of loops.slice()) f(dt, t);
  /* the carpet drifts slowly: every other frame will do, except while it surges */
  bgWait += dt; if ((bgSkip = !bgSkip) || pulse > 0.05 || hurt > 0.02) { drawBg(bgWait); bgWait = 0; }
  drawShake(dt); drawFx(dt);
}
FX.init = function (bgc, fxc, stage) { initBg(bgc); cv = fxc; g = cv.getContext('2d'); shaker = stage; FX.size(); root.requestAnimationFrame(frame); };
FX.count = () => P.length + flights.length;
})(typeof window !== 'undefined' ? window : globalThis);
