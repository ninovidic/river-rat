/* River Rat - effects: the moving carpet behind everything, chunky particles, pixel fire,
   screen shake and the dithered wipe between screens. One animation loop drives it all. */
(function (root) {
'use strict';
const RR = root.RR, { mix, col, parts, pack, BAYER, INK } = RR;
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
let gl, U, bg, bgOK = false, tNow = 0, pal = THEME.title.map(rgb), palTo = pal, pulse = 0, hurt = 0, bgSkip = 0;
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
let cv, g, W = 0, H = 0, P = [], flights = [], wiping = null, dirty = false;
const R = Math.random, C3 = () => FX.cell;
FX.size = function () {
  const c = FX.cell = Math.max(2, Math.round(Math.min(innerWidth, innerHeight) / 150)); W = Math.ceil(innerWidth / c); H = Math.ceil(innerHeight / c);
  if (cv) { cv.width = W; cv.height = H; }
  if (bg) { const k = Math.max(3, Math.round(Math.min(innerWidth, innerHeight) / 130)); bg.width = Math.ceil(innerWidth / k); bg.height = Math.ceil(innerHeight / k); FX.bgDirty = true; }
};
const add = o => { if (P.length < 2600) P.push(o); };
const amount = n => FX.calm ? Math.ceil(n * 0.35) : n;
/* burst('spark', x, y, {n, c:[colours], v:speed, g:gravity, life, up}) with x,y in page pixels */
FX.burst = function (kind, x, y, o) {
  o = o || {}; const c = C3(), n = amount(o.n || 14), cs = o.c || KIND[kind] || ['#ffffff'];
  for (let i = 0; i < n; i++) {
    const a = o.a != null ? o.a + (R() - 0.5) * (o.arc || 1) : R() * Math.PI * 2, v = (o.v || 60) * (0.35 + R() * 0.9) / 3 * (3 / c) * c / 3;
    add({ k: kind, x: x / c + (R() - 0.5) * (o.w || 0) / c, y: y / c + (R() - 0.5) * (o.h || 0) / c, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up || 0) / 3, g: o.g == null ? 60 : o.g / 3, t: -(o.delay || 0) - R() * (o.spread || 0), life: (o.life || 0.7) * (0.6 + R() * 0.7), s: o.s || (1 + (R() * 2 | 0)), c: cs[R() * cs.length | 0], r: R() * 6.28, drag: o.drag || 1.2 });
  }
};
const KIND = {
  spark: ['#fff6c9', '#ffc93c', '#ff8f3a'], ember: ['#ffe27a', '#ff8f3a', '#e8364f'], coin: ['#ffc93c'], chip: ['#e8364f', '#3f8fd0', '#3fae6b', '#ffffff'], smoke: ['#6a5a86', '#4b3b68', '#8a7aa6'], star: ['#ffffff', '#fff0b8', '#ffd23f'],
  shard: ['#ffffff', '#bfeaf7', '#8fd4ea'], goo: ['#f2a92c', '#ffd35c'], gas: ['#8fe06a', '#5fae4a', '#c0f09a'], confetti: ['#ff5f7a', '#ffd23f', '#5fd0c9', '#a98ae0', '#ffffff'], hex: ['#c45fe0', '#7a2fae', '#43206b'], ice: ['#ffffff', '#bfe4f5'], heart: ['#ff7d8f', '#e8364f'], blood: ['#e8364f', '#8a1f3a']
};
/* things that fly from A to B in an arc: coins, chips, sparks. done(i) on each landing */
FX.fly = function (kind, from, to, o) {
  o = o || {}; const n = Math.max(1, Math.min(o.max || 14, o.n || 5)), c = C3();
  for (let i = 0; i < n; i++) flights.push({ k: kind, x0: from.x / c + (R() - 0.5) * (o.w || 24) / c, y0: from.y / c + (R() - 0.5) * (o.h || 14) / c, x1: to.x / c, y1: to.y / c, cx: (from.x + to.x) / 2 / c + (R() - 0.5) * 50, cy: Math.min(from.y, to.y) / c - 8 - R() * 26, t: -i * (o.gap || 0.045), d: (o.d || 0.42) * (0.9 + R() * 0.25), i, n, done: o.done, c: o.c || (KIND[kind] || ['#fff'])[i % (KIND[kind] || [1]).length] });
};
/* breaks a sprite into flying pixels. rect = where it is on the page */
FX.shatter = function (px, rect, o) {
  o = o || {}; const c = C3(), k = rect.width / px.w, st = Math.max(1, Math.round(c / k)), cx = px.w / 2, cy = px.h * 0.55;
  for (let y = 0; y < px.h; y += st) for (let x = 0; x < px.w; x += st) { const v = px.d[y * px.w + x]; if (!v || (FX.calm && R() > 0.3)) continue; const p = parts(v), a = Math.atan2(y - cy, x - cx) + (R() - 0.5) * 0.9, sp = (o.v || 34) * (0.3 + R() * 1.2);
    add({ k: 'px', x: (rect.left + x * k) / c, y: (rect.top + y * k) / c, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.up == null ? 26 : o.up), g: o.g == null ? 95 : o.g, t: -(o.delay || 0), life: (o.life || 1) * (0.7 + R() * 0.8), s: Math.max(1, Math.round(st * k / c)), c: `rgb(${p[0]},${p[1]},${p[2]})`, r: 0, drag: 0.6 }); }
};
FX.ring = (x, y, color, o) => { o = o || {}; add({ k: 'ring', x: x / C3(), y: y / C3(), vx: 0, vy: 0, g: 0, t: -(o.delay || 0), life: o.life || 0.45, s: (o.r || 70) / C3(), c: color || '#fff6c9', r: 0, drag: 0 }); };

const COIN = [[[1, 0, 3, 1], [0, 1, 5, 3], [1, 4, 3, 1]], [[1, 0, 2, 1], [0, 1, 4, 3], [1, 4, 2, 1]], [[0, 0, 2, 5]], [[1, 0, 2, 1], [0, 1, 4, 3], [1, 4, 2, 1]]];
function drawBit(k, x, y, s, c, r, u) {
  x |= 0; y |= 0;
  if (k === 'coin' || k === 'chip') { const f = COIN[(r | 0) % 4]; g.fillStyle = INK; g.fillRect(x - 3, y - 2, f[f.length > 1 ? 1 : 0][2] + 2, 5); g.fillRect(x - 2, y - 3, Math.max(2, f[0][2]), 7); g.fillStyle = c; for (const q of f) g.fillRect(x - 2 + q[0], y - 2 + q[1], q[2], q[3]); g.fillStyle = k === 'coin' ? '#fff0b8' : '#ffffff'; g.fillRect(x - 1, y - 1, 1, k === 'coin' ? 2 : 3); return; }
  g.fillStyle = c;
  if (k === 'star') { const q = u < 0.25 || u > 0.75 ? 1 : 2; g.fillRect(x - q, y, q * 2 + 1, 1); g.fillRect(x, y - q, 1, q * 2 + 1); }
  else if (k === 'smoke' || k === 'gas') { const q = Math.max(1, Math.round((1 - u) * (s + 2))); g.fillRect(x - q, y - q + 1, q * 2, q * 2 - 1); g.fillRect(x - q + 1, y - q, q * 2 - 2 || 1, q * 2 + 1); }
  else if (k === 'shard') { g.fillRect(x, y, s, 1); g.fillRect(x, y + 1, Math.max(1, s - 1), 1); if (s > 2) g.fillRect(x, y + 2, 1, 1); }
  else if (k === 'heart') { g.fillRect(x - 1, y, 1, 1); g.fillRect(x + 1, y, 1, 1); g.fillRect(x - 1, y + 1, 3, 1); g.fillRect(x, y + 2, 1, 1); }
  else if (k === 'confetti') { const w = 1 + (Math.sin(r * 2) > 0 ? 1 : 0); g.fillRect(x, y, w, 3 - w); }
  else { const q = u > 0.6 ? Math.max(1, s - 1) : s; g.fillRect(x, y, q, q); }
}
function drawFx(dt) {
  const busy = P.length || flights.length || wiping;
  if (!busy && !dirty) return;
  g.clearRect(0, 0, W, H); dirty = !!busy;
  let j = 0;
  for (let i = 0; i < P.length; i++) {
    const p = P[i]; p.t += dt; if (p.t < 0) { P[j++] = p; continue; }
    const u = p.t / p.life; if (u >= 1) continue; P[j++] = p;
    if (p.k === 'ring') { g.fillStyle = p.c; const r = p.s * (1 - (1 - u) * (1 - u)), n = Math.max(12, Math.round(r * 2.2)); for (let a = 0; a < n; a++) if ((a + (u * 10 | 0)) % 3 || u < 0.4) { const w = u < 0.45 ? 2 : 1; g.fillRect(p.x + Math.cos(a / n * 6.283) * r | 0, p.y + Math.sin(a / n * 6.283) * r | 0, w, w); } continue; }
    const dr = Math.max(0, 1 - p.drag * dt); p.vx *= dr; p.vy = p.vy * dr + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 14;
    if (p.k === 'coin' && p.y > H - 3 && p.vy > 0) { p.y = H - 3; p.vy *= -0.45; p.vx *= 0.7; }
    drawBit(p.k, p.x, p.y, p.s, p.c, p.r, u);
  }
  P.length = j; j = 0;
  for (let i = 0; i < flights.length; i++) {
    const p = flights[i]; p.t += dt; if (p.t < 0) { flights[j++] = p; continue; }
    const u = Math.min(1, p.t / p.d), e = u * u * (3 - 2 * u), v = 1 - e, x = v * v * p.x0 + 2 * v * e * p.cx + e * e * p.x1, y = v * v * p.y0 + 2 * v * e * p.cy + e * e * p.y1;
    if (u >= 1) { if (p.done) p.done(p.i, p.n); continue; }
    flights[j++] = p; if (p.k === 'spark') { g.fillStyle = p.c; g.fillRect(x - 1 | 0, y - 1 | 0, 3, 3); g.fillStyle = '#ffffff'; g.fillRect(x | 0, y | 0, 1, 1); if (R() < 0.6) add({ k: 'dot', x, y, vx: 0, vy: 0, g: 10, t: 0, life: 0.25, s: 1, c: p.c, r: 0, drag: 0 }); } else drawBit(p.k, x, y, 2, p.c, p.t * 16 + p.i, 0.5);
  }
  flights.length = j;
  if (wiping) {
    const w = wiping; w.t += dt; const d = w.t < w.a ? w.t / w.a : 1 - (w.t - w.a - 0.05) / w.b;
    if (w.t >= w.a && !w.did) { w.did = true; g.fillStyle = '#170d22'; g.fillRect(0, 0, W, H); try { w.mid(); } finally { w.oks.forEach(f => f()); } }
    else { const q = 4, k = Math.max(0, Math.min(1, d)) * 1.5; g.fillStyle = '#170d22'; for (let y = 0; y < H; y += q) for (let x = 0; x < W; x += q) { const b = (BAYER[((y / q) & 3) * 4 + ((x / q) & 3)] + 0.5) / 16, m = (w.did ? 1 - x / W : x / W) * 0.5; if (b * 0.5 + m < k - 0.001 && k > 0) g.fillRect(x, y, q, q); } }
    if (w.did && w.t > w.a + 0.05 + w.b) { wiping = null; w.end && w.end(); }
  }
}
/* covers the screen, runs mid() while it is dark, then opens again */
FX.wipe = function (mid) {
  return new Promise(ok => {
    if (FX.calm) { wiping = null; dirty = true; mid(); ok(); return; }
    /* still closing over an earlier screen: only the newest one gets shown */
    if (wiping && !wiping.did) { wiping.mid = mid; wiping.oks.push(ok); return; }
    const a = 0.2, open = wiping ? Math.max(0, Math.min(1, 1 - (wiping.t - wiping.a - 0.05) / wiping.b)) : 0;
    wiping = { t: a * open, a, b: 0.24, mid, oks: [ok] };
  });
};
FX.clear = () => { P.length = 0; flights.length = 0; dirty = true; };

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
let shaker = null, trauma = 0, sTime = 0;
FX.shake = v => { if (!FX.calm) trauma = Math.min(1, trauma + v); };
function drawShake(dt) {
  if (!shaker) return;
  if (trauma <= 0) { if (shaker._s) { shaker.style.transform = ''; shaker._s = 0; } return; }
  trauma = Math.max(0, trauma - dt * 1.9); sTime += dt * 38; const k = trauma * trauma, a = Math.sin(sTime * 1.3) * k * 16, b = Math.cos(sTime * 1.7 + 1) * k * 13, r = Math.sin(sTime * 0.9 + 2) * k * 1.5;
  shaker.style.transform = trauma ? `translate(${a.toFixed(1)}px,${b.toFixed(1)}px) rotate(${r.toFixed(2)}deg)` : ''; shaker._s = 1;
}

/* ---------- loop ---------- */
let last = 0, slow = 0;
FX.slow = s => { slow = s; };
function frame(t) {
  root.requestAnimationFrame(frame);
  let dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
  tNow += dt * (1 + pulse * 2); pulse *= Math.pow(0.12, dt); hurt = Math.max(0, hurt - dt * 1.5);
  if (slow > 0) { slow -= dt; dt *= 0.25; }
  for (const f of loops.slice()) f(dt, t);
  if ((bgSkip = (bgSkip + 1) % 2) === 0) drawBg(dt * 2);
  drawShake(dt); drawFx(dt);
}
FX.init = function (bgc, fxc, stage) { initBg(bgc); cv = fxc; g = cv.getContext('2d'); shaker = stage; FX.size(); root.requestAnimationFrame(frame); };
FX.count = () => P.length + flights.length;
})(typeof window !== 'undefined' ? window : globalThis);
