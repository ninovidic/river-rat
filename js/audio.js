/* River Rat - audio: every sound is synthesised here, and the band is improvised live.
   Nothing plays until the first click, as browsers require. */
(function (root) {
'use strict';
const RR = root.RR;
const A = RR.Audio = { on: false, sfx: 0.8, music: 0.5, heat: 0 };
let ac, master, fxBus, muBus, verb, noiseBuf, clays = [], live = false, lastAt = {};

A.start = function (ctx) {
  if (ac && !ctx) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
  const AC = root.AudioContext || root.webkitAudioContext;
  if (!AC && !ctx) return;
  try { ac = ctx || new AC({ latencyHint: 'interactive' }); } catch (e) { return; }
  master = ac.createGain(); master.gain.value = 2.5;
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 5; comp.attack.value = 0.003; comp.release.value = 0.16;
  const lim = ac.createDynamicsCompressor(); lim.threshold.value = -4; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08;
  const trim = ac.createGain(); trim.gain.value = 0.72;
  master.connect(comp); comp.connect(lim); lim.connect(trim); trim.connect(ac.destination);
  fxBus = ac.createGain(); fxBus.gain.value = A.sfx; fxBus.connect(master);
  muBus = ac.createGain(); muBus.gain.value = A.music * 0.62; muBus.connect(master);
  /* a small dark room */
  verb = ac.createConvolver(); const len = Math.floor(ac.sampleRate * 1.3), ir = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < len; i++) { const x = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); lp += (x - lp) * 0.32; d[i] = lp; } }
  verb.buffer = ir; const wet = ac.createGain(); wet.gain.value = 0.55; verb.connect(wet); wet.connect(master);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const n = noiseBuf.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
  clays = Array.from({ length: 8 }, clayBuffer); line = []; live = !ctx; A.on = true;
  if (!ctx) { ac.resume && ac.resume().catch(() => {}); if (A.want) A.play(A.want); }
};
A.volume = function (sfx, music) {
  A.sfx = sfx; A.music = music;
  if (!ac) return;
  fxBus.gain.setTargetAtTime(sfx, ac.currentTime, 0.03); muBus.gain.setTargetAtTime(music * 0.62, ac.currentTime, 0.05);
};

/* ---------- building blocks ---------- */
const now = () => ac.currentTime;
function env(g, t, a, peak, d, hold) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); if (hold) g.gain.setValueAtTime(peak, t + a + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + a + (hold || 0) + d); }
function out(node, o, bus) { let n = node; if (o.pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = o.pan; n.connect(p); n = p; } n.connect(bus || fxBus); if (o.wet) { const s = ac.createGain(); s.gain.value = o.wet; n.connect(s); s.connect(verb); } }
/* Building a sound takes the page a moment, so only what starts right now is built at once. The rest waits in line and is built in small
   portions shortly before it is due: a shower of coins or a bar of music never holds up a frame. */
let line = [], waiting = false;
const clock = () => root.performance.now();
function build(o, make) {
  const t = (o.t || now()) + (o.at || 0); if (!live || t < now() + 0.03) { make(o, t); return; }
  let i = line.length; while (i && line[i - 1][0] > t) i--; line.splice(i, 0, [t, make, o]); if (!waiting) { waiting = true; root.setTimeout(work, 8); }
}
function work() {
  const t0 = clock(), soon = now() + 0.04; waiting = false;
  while (line.length && (line[0][0] < soon || clock() - t0 < 1.5)) { const [t, make, o] = line.shift(); try { make(o, t); } catch (e) { /* a missed sound is no reason to stop the game */ } }
  if (line.length) { waiting = true; root.setTimeout(work, 10); }
}
/* a pitched note: f to f2 over d seconds */
const tone = o => build(o, toneAt), hiss = o => build(o, hissAt), bell = o => build(o, bellAt);
function toneAt(o, t) {
  const os = ac.createOscillator(), g = ac.createGain();
  os.type = o.type || 'sine'; os.frequency.setValueAtTime(o.f, t); if (o.f2) os.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t + (o.slide || o.d));
  if (o.detune) os.detune.value = o.detune;
  if (o.vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = o.vib[0]; lg.gain.value = o.vib[1]; l.connect(lg); lg.connect(os.frequency); l.start(t); l.stop(t + o.d + 0.3 + (o.hold || 0)); }
  env(g, t, o.a || 0.003, o.g == null ? 0.2 : o.g, o.d, o.hold);
  if (o.lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = o.q || 0.8; f.frequency.setValueAtTime(o.lp, t); if (o.lp2) f.frequency.exponentialRampToValueAtTime(o.lp2, t + (o.lpt || o.d)); os.connect(f); f.connect(g); } else os.connect(g);
  out(g, o, o.bus); os.start(t); os.stop(t + (o.a || 0.003) + (o.hold || 0) + o.d + 0.05);
}
/* a filtered burst of noise */
function hissAt(o, t) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; s.loop = true; f.type = o.type || 'bandpass'; f.Q.value = o.q == null ? 1 : o.q; f.frequency.setValueAtTime(o.f, t); if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + (o.slide || o.d));
  env(g, t, o.a || 0.002, o.g == null ? 0.2 : o.g, o.d, o.hold); s.connect(f); f.connect(g); out(g, o, o.bus);
  s.start(t, Math.random() * 1.5); s.stop(t + (o.a || 0.002) + (o.hold || 0) + o.d + 0.05);
}
/* a bell or vibraphone bar */
function bellAt(o, t) {
  const c = ac.createOscillator(), m = ac.createOscillator(), mg = ac.createGain(), g = ac.createGain();
  c.frequency.value = o.f; m.frequency.value = o.f * (o.ratio || 3.99); mg.gain.setValueAtTime(o.f * (o.idx || 0.9), t); mg.gain.exponentialRampToValueAtTime(1, t + (o.md || 0.12));
  m.connect(mg); mg.connect(c.frequency); env(g, t, 0.002, o.g == null ? 0.14 : o.g, o.d || 0.5);
  if (o.trem) { const l = ac.createOscillator(), lg = ac.createGain(), tg = ac.createGain(); l.frequency.value = o.trem; lg.gain.value = 0.28; tg.gain.value = 0.72; l.connect(lg); lg.connect(tg.gain); c.connect(g); g.connect(tg); out(tg, o, o.bus); l.start(t); l.stop(t + (o.d || 0.5) + 0.1); }
  else { c.connect(g); out(g, o, o.bus); }
  c.start(t); m.start(t); c.stop(t + (o.d || 0.5) + 0.1); m.stop(t + (o.d || 0.5) + 0.1);
}
/* one clay chip on another: three short notes and a click. They come by the dozen, so a few are drawn up beforehand and only played */
function clayBuffer() {
  const R = ac.sampleRate, n = Math.ceil(R * 0.052), b = ac.createBuffer(1, n, R), d = b.getChannelData(0), fade = (t, a, len) => t < a ? t / a : Math.pow(0.0015, (t - a) / len);
  for (const [f, a] of [[2650, 1], [4180, 0.6], [6300, 0.35]]) { const w = 2 * Math.PI * f * (0.97 + Math.random() * 0.06) / R; for (let i = 0; i < n; i++) { const t = i / R; if (t < 0.048) d[i] += Math.sin(w * i) * a * fade(t, 0.003, 0.045); } }
  const w = 2 * Math.PI * 5200 / R, q = Math.sin(w) / 1.6, c = -2 * Math.cos(w); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < R * 0.022; i++) { const x = Math.random() * 2 - 1, y = (q * x - q * x2 - c * y1 - (1 - q) * y2) / (1 + q); x2 = x1; x1 = x; y2 = y1; y1 = y; d[i] += y * 1.2 * fade(i / R, 0.002, 0.02); }
  return b;
}
function clayAt(o, t) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = clays[Math.random() * clays.length | 0]; s.playbackRate.value = o.k; g.gain.value = o.g * Math.sqrt(o.k); s.connect(g); g.connect(fxBus); s.start(t); }
const clay = (at, g, k) => build({ at, g, k: k || 1 }, clayAt);
const midi = m => 440 * Math.pow(2, (m - 69) / 12);
/* score notes climb a pentatonic ladder */
const LADDER = [0, 2, 4, 7, 9]; const step = n => { n = Math.max(0, n); const cap = Math.min(n, 21); return 60 + 12 * Math.floor(cap / 5) + LADDER[cap % 5]; };

/* ---------- the sounds ---------- */
const S = {
  tick: () => { tone({ f: 1250, f2: 900, d: 0.035, g: 0.12, type: 'triangle' }); },
  over: () => { tone({ f: 820, d: 0.02, g: 0.025, type: 'triangle' }); },
  press: () => { tone({ f: 420, f2: 250, d: 0.06, g: 0.16, type: 'triangle' }); hiss({ f: 2500, d: 0.02, g: 0.06 }); },
  nope: () => { tone({ f: 190, f2: 140, d: 0.09, g: 0.16, type: 'square', lp: 900 }); tone({ f: 160, f2: 110, d: 0.12, g: 0.16, type: 'square', lp: 800, at: 0.09 }); },
  open: () => { hiss({ f: 900, f2: 2600, d: 0.12, g: 0.06, q: 0.7 }); tone({ f: 520, f2: 780, d: 0.09, g: 0.05 }); },
  close: () => { hiss({ f: 2400, f2: 800, d: 0.1, g: 0.05, q: 0.7 }); tone({ f: 700, f2: 460, d: 0.08, g: 0.05 }); },
  card: o => { hiss({ f: 2600 + Math.random() * 900, f2: 5200, d: 0.085, a: 0.012, g: 0.3, q: 0.6, pan: o.pan }); hiss({ f: 700, d: 0.03, g: 0.16, q: 1, at: 0.06, pan: o.pan }); },
  flip: o => { hiss({ f: 5200, f2: 1800, d: 0.05, g: 0.2, q: 0.7, pan: o.pan }); tone({ f: 330, f2: 180, d: 0.045, g: 0.14, type: 'triangle', at: 0.03 }); },
  slap: () => { hiss({ f: 1200, d: 0.05, g: 0.34, q: 0.6 }); tone({ f: 150, f2: 70, d: 0.1, g: 0.32 }); },
  select: () => { tone({ f: 620, f2: 880, d: 0.06, g: 0.15, type: 'triangle' }); hiss({ f: 4200, d: 0.025, g: 0.06 }); },
  drop: () => { tone({ f: 760, f2: 520, d: 0.06, g: 0.14, type: 'triangle' }); },
  chip: o => { const n = o.n || 2; for (let i = 0; i < n; i++) clay(i * 0.045 + Math.random() * 0.012, 0.085, 0.92 + Math.random() * 0.16); },
  chips: () => { for (let i = 0; i < 9; i++) clay(i * 0.032 + Math.random() * 0.02, 0.075, 0.85 + Math.random() * 0.3); },
  pot: o => { const m = step(o.n || 0); bell({ f: midi(m), d: 0.24, g: 0.17, idx: 0.7, md: 0.05, wet: 0.12 }); tone({ f: midi(m - 12), d: 0.1, g: 0.12, type: 'triangle' }); },
  mult: o => { const m = step(o.n || 0) + 4; tone({ f: midi(m), d: 0.15, g: 0.11, type: 'square', lp: 3800, lp2: 900 }); tone({ f: midi(m + 7), d: 0.2, g: 0.08, type: 'triangle', at: 0.03, wet: 0.15 }); hiss({ f: 6500, d: 0.03, g: 0.08 }); },
  x: o => { const m = step(o.n || 0) - 12; for (const k of [0, 7, 12, 16]) tone({ f: midi(m + k), d: 0.34, g: 0.085, type: 'sawtooth', lp: 700, lp2: 4200, lpt: 0.09, wet: 0.2 }); tone({ f: 130, f2: 52, d: 0.2, g: 0.42 }); hiss({ f: 3000, f2: 9000, d: 0.16, g: 0.12, q: 0.5 }); },
  money: o => { const k = Math.min(5, o.n || 1); for (let i = 0; i < k; i++) { bell({ f: 1320 * (1 + i * 0.06), ratio: 1.5, idx: 0.4, d: 0.28, g: 0.09, at: i * 0.055 }); bell({ f: 1980 * (1 + i * 0.06), ratio: 1.5, idx: 0.3, d: 0.36, g: 0.07, at: 0.035 + i * 0.055, wet: 0.12 }); } },
  spend: () => { bell({ f: 990, ratio: 1.5, idx: 0.4, d: 0.16, g: 0.08 }); clay(0.04, 0.07); clay(0.09, 0.07); },
  charm: o => { const p = 1 + Math.random() * 0.12; hiss({ f: 7800 * p, d: 0.05, g: 0.1, q: 1.6 }); hiss({ f: 9000 * p, d: 0.06, g: 0.08, q: 1.6, at: 0.06 }); },
  hot: () => { hiss({ f: 500, f2: 3800, d: 0.26, a: 0.03, g: 0.24, q: 0.6 }); },
  ghost: () => { tone({ f: 520, f2: 880, d: 0.4, a: 0.06, g: 0.08, vib: [6, 22], wet: 0.5 }); },
  curse: () => { tone({ f: 92, f2: 60, d: 0.5, a: 0.02, g: 0.26, type: 'sawtooth', lp: 500, wet: 0.4 }); tone({ f: 98, f2: 63, d: 0.5, a: 0.02, g: 0.2, type: 'sawtooth', lp: 420 }); },
  zap: () => { tone({ f: 1600, f2: 180, d: 0.14, g: 0.1, type: 'sawtooth', lp: 3000 }); },
  boing: () => { tone({ f: 190, f2: 420, d: 0.16, g: 0.14, type: 'triangle', vib: [22, 30] }); },
  sparkle: () => { for (let i = 0; i < 6; i++) bell({ f: midi(84 + [0, 4, 7, 11, 14, 19][i]), d: 0.3, g: 0.045, at: i * 0.045, idx: 0.3, wet: 0.35 }); },
  glass: () => { for (let i = 0; i < 12; i++) bell({ f: 2200 + Math.random() * 5200, ratio: 2.7, idx: 0.5, d: 0.12 + Math.random() * 0.25, g: 0.06, at: Math.random() * 0.12, wet: 0.2 }); hiss({ f: 6500, type: 'highpass', d: 0.2, g: 0.28 }); },
  match: () => { hiss({ f: 3800, f2: 7500, d: 0.13, a: 0.02, g: 0.26, q: 0.8 }); hiss({ f: 500, f2: 1500, d: 0.5, a: 0.06, g: 0.2, q: 0.5, at: 0.12 }); for (let i = 0; i < 9; i++) hiss({ f: 2600 + Math.random() * 3000, d: 0.012, g: 0.2, at: 0.16 + Math.random() * 0.42 }); },
  /* n = raise size: bigger raise, bigger slam */
  raise: o => { const n = o.n || 1, big = Math.min(1, n / 6); for (let i = 0; i < 3 + n * 2; i++) clay(i * 0.018 + Math.random() * 0.02, 0.08, 0.8 + Math.random() * 0.3); tone({ f: 170, f2: 46, d: 0.22 + big * 0.2, g: 0.28 + big * 0.14, at: 0.02 }); hiss({ f: 900, d: 0.09, g: 0.24 + big * 0.12, q: 0.5, at: 0.02 }); if (n >= 2) for (const k of n >= 4 ? [0, 3, 7, 10, 14] : [0, 7, 12]) tone({ f: midi(50 + k), d: 0.42, g: 0.07 + big * 0.03, type: 'sawtooth', lp: 500, lp2: 2600, lpt: 0.07, at: 0.04, wet: 0.3 }); },
  stamp: o => { const n = o.n || 1; tone({ f: 120, f2: 42, d: 0.26, g: 0.42 }); hiss({ f: 700, d: 0.1, g: 0.3, q: 0.5 }); for (const k of [0, 7, 12, 15 + (n > 3 ? 1 : 0)]) tone({ f: midi(45 + Math.min(12, n) + k), d: 0.5, g: 0.08, type: 'sawtooth', lp: 600, lp2: 3400, lpt: 0.05, wet: 0.35 }); },
  count: o => { tone({ f: midi(64 + Math.min(30, (o.n || 0))), d: 0.035, g: 0.065, type: 'square', lp: 4000 }); },
  /* k = share of the bankroll taken */
  hit: o => { const k = Math.min(1, o.k || 0.3); tone({ f: 150 - k * 40, f2: 34, d: 0.3 + k * 0.4, g: 0.32 + k * 0.16 }); hiss({ f: 1600, f2: 300, d: 0.16 + k * 0.3, g: 0.24 + k * 0.12, q: 0.4 }); for (let i = 0; i < 5 + k * 14; i++) clay(0.04 + Math.random() * (0.15 + k * 0.5), 0.05, 0.8 + Math.random() * 0.4); },
  boom: () => { tone({ f: 110, f2: 26, d: 1.1, g: 0.5 }); hiss({ f: 1200, f2: 120, d: 0.9, g: 0.34, q: 0.3 }); hiss({ f: 7000, type: 'highpass', d: 1.2, a: 0.01, g: 0.12, wet: 0.3 }); },
  shower: () => { for (let i = 0; i < 44; i++) { const at = 0.05 + Math.pow(Math.random(), 0.7) * 1.5; if (i % 3) clay(at, 0.045, 0.8 + Math.random() * 0.5); else bell({ f: 1200 + Math.random() * 1400, ratio: 1.5, idx: 0.3, d: 0.2, g: 0.035, at }); } },
  win: () => { [0, 4, 7, 12].forEach((k, i) => tone({ f: midi(67 + k), d: 0.2, g: 0.08, type: 'square', lp: 3200, at: i * 0.06, wet: 0.2 })); },
  bust: () => { const L = [[0, 0], [0, 0.11], [0, 0.22], [5, 0.33], [9, 0.55], [5, 0.72], [9, 0.83], [12, 0.94]]; for (const [k, at] of L) for (const [d, g] of [[0, 0.085], [-12, 0.07], [4, 0.05]]) tone({ f: midi(67 + k + d), d: at > 0.9 ? 0.9 : 0.13, g, type: 'sawtooth', lp: 1200, lp2: 4200, lpt: 0.05, at, wet: 0.3 }); },
  fanfare: () => { const L = [[0, 0], [4, 0.14], [7, 0.28], [12, 0.42], [7, 0.62], [12, 0.76], [16, 0.95], [19, 1.3]]; for (const [k, at] of L) for (const d of [0, -12, 7]) tone({ f: midi(62 + k + d), d: at > 1.2 ? 1.6 : 0.2, g: d ? 0.05 : 0.085, type: 'sawtooth', lp: 1300, lp2: 5000, lpt: 0.06, at, wet: 0.4 }); },
  lose: () => { [[58, 0], [57, 0.24], [56, 0.48], [55, 0.72]].forEach(([m, at], i) => tone({ f: midi(m), f2: midi(m - (i === 3 ? 2.4 : 0.6)), d: i === 3 ? 0.75 : 0.2, a: 0.02, g: 0.17, type: 'sawtooth', lp: 1500, lp2: 420, q: 5, at, vib: i === 3 ? [5.5, 7] : null, wet: 0.2 })); },
  thud: () => { tone({ f: 120, f2: 44, d: 0.2, g: 0.45 }); hiss({ f: 380, d: 0.08, g: 0.3 }); },
  losechip: () => { clay(0, 0.09, 0.62); clay(0.07, 0.08, 0.55); tone({ f: 260, f2: 130, d: 0.16, g: 0.14, type: 'triangle' }); },
  fold: () => { hiss({ f: 3000, f2: 900, d: 0.16, a: 0.02, g: 0.2, q: 0.6 }); tone({ f: 300, f2: 190, d: 0.18, g: 0.12, type: 'triangle', at: 0.05 }); },
  push: () => { tone({ f: 392, d: 0.12, g: 0.1, type: 'triangle' }); tone({ f: 392, d: 0.16, g: 0.1, type: 'triangle', at: 0.15 }); },
  ruin: () => { [57, 53, 50, 45, 41].forEach((m, i) => { tone({ f: midi(m), d: i === 4 ? 1.8 : 0.4, a: 0.02, g: 0.16, type: 'sawtooth', lp: 1100, lp2: 300, at: i * 0.3, wet: 0.45 }); tone({ f: midi(m - 12), d: i === 4 ? 1.8 : 0.4, g: 0.16, type: 'triangle', at: i * 0.3 }); }); },
  heart: () => { tone({ f: 74, f2: 42, d: 0.14, g: 0.34 }); tone({ f: 64, f2: 36, d: 0.17, g: 0.27, at: 0.17 }); },
  roll: o => { const d = o.d || 0.9; for (let t = 0; t < d; t += 0.034) hiss({ f: 1900, d: 0.035, g: 0.05 + 0.13 * (t / d), q: 0.6, at: t }); },
  bellring: () => { bell({ f: 1568, d: 0.8, g: 0.13, wet: 0.4 }); bell({ f: 2093, d: 1, g: 0.11, at: 0.14, wet: 0.4 }); },
  buy: () => { bell({ f: 2093, d: 0.5, g: 0.13, wet: 0.2 }); bell({ f: 2637, d: 0.6, g: 0.1, at: 0.06, wet: 0.2 }); hiss({ f: 1500, d: 0.06, g: 0.26, at: 0.12, q: 0.6 }); clay(0.14, 0.09); clay(0.19, 0.08); },
  sell: () => { clay(0, 0.1); clay(0.05, 0.1); bell({ f: 1568, d: 0.35, g: 0.1, at: 0.09 }); },
  reroll: () => { for (let i = 0; i < 9; i++) { tone({ f: 340 + i * 34, d: 0.022, g: 0.12, type: 'square', lp: 2400, at: i * 0.036 }); hiss({ f: 2600, d: 0.014, g: 0.14, at: i * 0.036 }); } },
  rip: () => { hiss({ f: 1500, f2: 7000, d: 0.3, a: 0.01, g: 0.32, q: 0.7 }); for (let i = 0; i < 12; i++) hiss({ f: 3500 + Math.random() * 3000, d: 0.012, g: 0.24, at: i * 0.022 }); },
  reveal: o => { const r = o.n || 0; for (let i = 0; i < 3 + r; i++) bell({ f: midi(72 + r * 2 + LADDER[i % 5] + 12 * Math.floor(i / 5)), d: 0.35, g: 0.06 + r * 0.01, at: i * 0.05, idx: 0.5, wet: 0.3 }); if (r >= 2) tone({ f: 110, f2: 50, d: 0.3, g: 0.4 }); },
  side: () => { [0, 4, 7, 12, 16].forEach((k, i) => { bell({ f: midi(76 + k), d: 0.32, g: 0.09, ratio: 2, idx: 0.5, at: i * 0.055, wet: 0.2 }); }); },
  jackpot: () => { for (let r = 0; r < 4; r++) [0, 4, 7, 12, 7, 4].forEach((k, i) => bell({ f: midi(76 + k + r * 2), d: 0.22, g: 0.085, ratio: 2, idx: 0.6, at: r * 0.36 + i * 0.06, wet: 0.2 })); },
  shut: () => { tone({ f: 240, f2: 120, d: 0.14, g: 0.2, type: 'square', lp: 700 }); hiss({ f: 800, d: 0.1, g: 0.3 }); },
  stink: () => { tone({ f: 95, f2: 70, d: 0.36, g: 0.17, type: 'sawtooth', lp: 600, vib: [26, 22] }); },
  web: () => { for (let i = 0; i < 5; i++) tone({ f: 900 - i * 130, f2: 700 - i * 120, d: 0.05, g: 0.09, type: 'triangle', at: i * 0.035 }); },
  crunch: () => { for (let i = 0; i < 4; i++) { hiss({ f: 1100 + Math.random() * 900, d: 0.05, g: 0.3, q: 0.8, at: i * 0.085 }); tone({ f: 160, f2: 80, d: 0.05, g: 0.24, at: i * 0.085 }); } },
  hiss: () => { hiss({ f: 6200, f2: 3400, d: 0.8, a: 0.05, g: 0.24, q: 0.6 }); tone({ f: 240, f2: 420, d: 0.55, a: 0.08, g: 0.1, type: 'sawtooth', lp: 1700, vib: [11, 40] }); },
  unlock: () => { [0, 7, 12, 16, 19, 24].forEach((k, i) => bell({ f: midi(69 + k), d: 0.7, g: 0.09, at: i * 0.08, wet: 0.5 })); },
  levelup: () => { [0, 5, 9, 12].forEach((k, i) => tone({ f: midi(65 + k), d: 0.2, g: 0.09, type: 'square', lp: 3000, at: i * 0.07, wet: 0.25 })); },
  wipe: () => { hiss({ f: 400, f2: 3000, d: 0.2, a: 0.06, g: 0.1, q: 0.5 }); },
  shuffle: () => { for (let i = 0; i < 16; i++) hiss({ f: 2400 + Math.random() * 1800, d: 0.018, g: 0.14, at: i * 0.022 }); hiss({ f: 1500, d: 0.06, g: 0.2, at: 0.4 }); },
  /* dealer chatter: p = pitch, one blip per syllable */
  voice: o => { const p = o.p || 220, f = p * (0.88 + Math.random() * 0.3); tone({ f, f2: f * (0.85 + Math.random() * 0.35), d: 0.06, g: 0.085, type: o.w || 'square', lp: 700 + p * 3.2, q: 3 }); }
};
const GAP = { over: 40, tick: 25, charm: 40, count: 22, chip: 40, card: 30, flip: 30 };
A.sfxNames = Object.keys(S);
A.hit = function (name, o) {
  if (!A.on || A.sfx <= 0 || !S[name] || (ac.state && ac.state !== 'running' && !A.test)) return;
  const t = Date.now(); if (GAP[name] && t - (lastAt[name] || 0) < GAP[name]) return; lastAt[name] = t;
  try { S[name](o || {}); } catch (e) { /* a missed sound is no reason to stop the game */ }
};

/* ---------- the band ---------- */
/* chord: root (midi, low), intervals. Each tune is a loop of bars; the bass walks between the roots,
   the vibes play a short motif and answer it. */
const CH = { m6: [0, 3, 7, 9], m7: [0, 3, 7, 10], d7: [0, 4, 7, 10], M7: [0, 4, 7, 11], h7: [0, 3, 6, 10], o7: [0, 3, 6, 9], d9: [0, 4, 10, 14] };
const TUNES = {
  title: { bpm: 92, swing: 0.64, bars: [[45, 'm6'], [45, 'm6'], [50, 'm7'], [40, 'd7'], [45, 'm6'], [41, 'd7'], [40, 'd7'], [45, 'm6']], kit: 0.45, mel: 0.75, scale: [69, 72, 74, 75, 76, 79, 81, 84], comp: 0.35 },
  table: { bpm: 108, swing: 0.65, bars: [[45, 'm6'], [45, 'm6'], [45, 'm7'], [45, 'm6'], [50, 'm7'], [50, 'm7'], [45, 'm6'], [45, 'm6'], [40, 'd7'], [41, 'd7'], [45, 'm6'], [40, 'd7']], kit: 0.8, mel: 0.42, scale: [69, 72, 74, 75, 76, 79, 81], comp: 0.4 },
  boss: { bpm: 128, swing: 0.6, bars: [[38, 'm6'], [38, 'm6'], [39, 'd7'], [38, 'm6'], [43, 'm7'], [43, 'm7'], [45, 'd7'], [44, 'o7']], kit: 1, mel: 0.4, scale: [62, 65, 67, 68, 69, 72, 74, 77], comp: 0.7, stab: 1, tom: 1 },
  cat: { bpm: 138, swing: 0.58, bars: [[36, 'm6'], [36, 'm6'], [37, 'd7'], [36, 'm6'], [44, 'd7'], [43, 'd7'], [36, 'm6'], [37, 'o7']], kit: 1, mel: 0.55, scale: [60, 63, 65, 66, 67, 70, 72, 75], comp: 0.8, stab: 1, tom: 1 },
  shop: { bpm: 98, swing: 0.5, bars: [[41, 'M7'], [50, 'm7'], [43, 'm7'], [36, 'd7'], [41, 'M7'], [47, 'h7'], [40, 'd7'], [45, 'm7']], kit: 0.4, mel: 0.6, scale: [65, 67, 69, 72, 74, 76, 77, 81], comp: 0.8, bossa: 1 }
};
let tune = null, bar = 0, beat = 0, nextT = 0, timer = 0, motif = [], bassAt = 45;
const rnd = Math.random, rpick = l => l[Math.floor(rnd() * l.length)];
function bass(t, m, g) { const f = midi(m); tone({ t, f, d: 0.36, a: 0.006, g: 0.4 * g, type: 'triangle', lp: 900, lp2: 260, bus: muBus }); tone({ t, f: f * 2, d: 0.1, g: 0.06 * g, bus: muBus }); hiss({ t, f: 1100, d: 0.014, g: 0.05 * g, bus: muBus }); }
function snap(t, g) { for (const [a, k] of [[0, 0.5], [0.011, 1]]) hiss({ t: t + a, f: 2300, q: 3, d: 0.05, g: 0.3 * g * k, bus: muBus, wet: 0.25, pan: 0.25 }); }
function brush(t, g, long) { hiss({ t, f: 7800, q: 0.6, d: long ? 0.13 : 0.045, a: long ? 0.03 : 0.003, g: 0.085 * g, bus: muBus, pan: -0.25 }); }
function kick(t, g) { tone({ t, f: 105, f2: 44, d: 0.14, g: 0.4 * g, bus: muBus }); }
function tom(t, m, g) { tone({ t, f: midi(m), f2: midi(m - 7), d: 0.22, g: 0.3 * g, bus: muBus, wet: 0.2 }); }
function vibe(t, m, g, d) { bell({ t, f: midi(m), d: d || 0.7, g: 0.13 * g, idx: 0.5, md: 0.05, trem: 5.4, bus: muBus, wet: 0.4, pan: 0.12 }); }
function comp(t, c, g, d) { CH[c[1]].forEach((k, i) => { const m = 57 + ((c[0] + k - 57) % 12 + 12) % 12; tone({ t: t + i * 0.006, f: midi(m), d: d || 0.16, g: 0.042 * g, type: 'triangle', lp: 1900, bus: muBus, wet: 0.2, pan: -0.3 }); tone({ t: t + i * 0.006, f: midi(m) * 2.001, d: (d || 0.16) * 0.7, g: 0.014 * g, type: 'square', lp: 1700, bus: muBus, pan: -0.3 }); }); }
function stab(t, c, g) { CH[c[1]].forEach(k => { const m = 45 + ((c[0] + k - 45) % 12 + 12) % 12; tone({ t, f: midi(m), d: 0.2, a: 0.012, g: 0.075 * g, type: 'sawtooth', lp: 500, lp2: 1900, lpt: 0.06, bus: muBus, wet: 0.3 }); }); }
function newMotif(T) { const m = []; let i = 2 + Math.floor(rnd() * 3); for (const p of rpick([[0, 0.5, 1, 2.5], [0.5, 1, 1.5, 3], [0, 1.5, 2, 2.5, 3.5], [1, 1.5, 2.5], [0, 0.5, 1.5, 2]])) { i = Math.max(0, Math.min(T.scale.length - 1, i + rpick([-2, -1, -1, 0, 1, 1, 2]))); m.push([p, i]); } return m; }

function playBeat(T, t, spb) {
  const c = T.bars[bar % T.bars.length], nx = T.bars[(bar + 1) % T.bars.length], ch = CH[c[1]], off = spb * T.swing, h = A.heat;
  if (T.bossa) {
    if (beat === 0) { bass(t, c[0], 0.9); comp(t, c, T.comp, 0.3); } if (beat === 1) { bass(t + spb * 0.5, c[0] + 7 > 52 ? c[0] - 5 : c[0] + 7, 0.6); comp(t + spb * 0.5, c, T.comp * 0.8, 0.2); }
    if (beat === 2) bass(t, c[0] + 7 > 52 ? c[0] - 5 : c[0] + 7, 0.85); if (beat === 3) { bass(t + spb * 0.5, nx[0], 0.55); comp(t, c, T.comp * 0.8, 0.25); }
    brush(t, 0.7); brush(t + spb * 0.5, 0.45); if ((bar & 1) ? beat === 1 || beat === 2 : beat === 0 || beat === 3) snap(t + ((bar & 1) && beat === 2 ? spb * 0.5 : 0), 0.4);
  } else {
    /* walking bass: root, chord tone, chord tone, step into the next root */
    let m = beat === 0 ? c[0] : beat === 3 ? nx[0] + (rnd() < 0.5 ? 1 : -1) : c[0] + (beat === 1 ? rpick([ch[1], ch[2], 12]) : rpick([ch[2], ch[3], ch[1]]));
    while (m > 55) m -= 12; while (m < 33) m += 12; bassAt = m;
    bass(t, m, beat === 0 ? 1 : 0.82); if (rnd() < 0.1) bass(t + off, m, 0.4);
    if (beat === 1 || beat === 3) snap(t, T.kit); brush(t, (beat & 1 ? 1 : 0.7) * T.kit); if (beat & 1 || rnd() < 0.3 + h * 0.6) brush(t + off, 0.6 * T.kit);
    if (T.kit > 0.7 && beat === 0) kick(t, 0.5 + h * 0.4); if (h > 0.4 && beat === 2) kick(t + off, 0.5);
    if (rnd() < T.comp * 0.35 + h * 0.15) comp(t + off, c, 0.9); if (T.stab && beat === 0 && bar % 4 === 0) stab(t, c, 1); if (T.stab && beat === 2 && bar % 4 === 3) { stab(t, nx, 0.8); stab(t + off, nx, 0.9); }
    if (T.tom && beat === 3 && bar % 4 === 3) [0, 1, 2].forEach(i => tom(t + spb * i / 3, 50 - i * 3, 0.8));
    if (h > 0.6 && beat & 1) tom(t + off, 45, 0.5);
  }
  /* vibes: two bars of motif, two bars of answer, then rest */
  const phase = bar % 8;
  if (beat === 0 && (phase === 0 || (phase === 4 && rnd() < 0.5))) motif = newMotif(T);
  if ((phase === 0 || phase === 2 || phase === 4 || phase === 5) && motif.length) for (const [p, i] of motif) if (Math.floor(p) === beat && rnd() < T.mel + 0.25) { const up = phase === 2 ? 1 : phase === 5 ? -1 : 0, n = T.scale[Math.max(0, Math.min(T.scale.length - 1, i + up))]; vibe(t + (p % 1 ? off : 0), n, T.mel, 0.8); if (rnd() < 0.15) vibe(t + (p % 1 ? off : 0), n - 5, T.mel * 0.6, 0.6); }
  beat++; if (beat === 4) { beat = 0; bar++; }
}
function pump() {
  if (!tune || !A.on) return;
  if (ac.state === 'suspended') return;
  if (nextT < now() - 0.5) nextT = now() + 0.06;
  const T = TUNES[tune], spb = 60 / (T.bpm * (1 + A.heat * 0.04));
  while (nextT < now() + 0.22) { if (A.music > 0) playBeat(T, nextT, spb); else { beat++; if (beat === 4) { beat = 0; bar++; } } nextT += spb; }
}
/* switch tunes; the old one ends at the next beat */
A.play = function (name) {
  A.want = name; if (!A.on || tune === name) return;
  tune = TUNES[name] ? name : null; bar = 0; beat = 0; motif = []; nextT = Math.max(nextT, now() + 0.12);
  if (!timer) timer = root.setInterval(pump, 60);
};
A.hush = function (v) { if (ac) muBus.gain.setTargetAtTime(A.music * 0.62 * (v == null ? 1 : v), now(), 0.08); };
A.pause = function (p) { if (!ac || !ac.suspend) return; (p ? ac.suspend() : ac.resume()).catch(() => {}); };
/* renders a stretch of music for the level check in test/ */
A.bounce = function (ctx, name, secs) { A.start(ctx); tune = name; bar = 0; beat = 0; const T = TUNES[name], spb = 60 / T.bpm; for (let t = 0.05; t < secs; t += spb) playBeat(T, t, spb); };
})(typeof window !== 'undefined' ? window : globalThis);
