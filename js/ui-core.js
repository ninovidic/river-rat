/* River Rat - interface basics: building elements, painting sprites, tooltips, dialogs,
   saved games and unlocks. */
(function (root) {
'use strict';
const RR = root.RR, { G, FX, Audio: A } = RR, doc = root.document;
const UI = RR.UI = { run: null, screen: '', speed: 1 };

/* ---------- elements ---------- */
const esc = UI.esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* el('div.card.big', 'text or html' | node | [nodes], {attrs, on...}) */
const el = UI.el = (sel, inner, at) => {
  const [tag, ...cls] = sel.split('.'), e = doc.createElement(tag || 'div');
  if (cls.length) e.className = cls.join(' ');
  if (tag === 'button') e.type = 'button';
  if (inner != null) { if (Array.isArray(inner)) e.append(...inner.filter(x => x != null && x !== false)); else if (inner instanceof root.Node) e.append(inner); else e.innerHTML = inner; }
  if (at) for (const k in at) { if (k.startsWith('on')) e.addEventListener(k.slice(2), at[k]); else if (typeof at[k] === 'boolean' && k.startsWith('aria-')) e.setAttribute(k, String(at[k])); else if (at[k] != null && at[k] !== false) e.setAttribute(k, at[k] === true ? '' : at[k]); }
  return e;
};
UI.$ = (s, r) => (r || doc).querySelector(s);
UI.$$ = (s, r) => Array.from((r || doc).querySelectorAll(s));
const g = UI.g = n => `<i class="g g-${n}" aria-hidden="true"></i>`;

/* {p:+60 Pot} and friends become coloured text, suits become pixel suits. n fills in the current value. */
const TAG = { p: 'tp', m: 'tm', x: 'tx', h: 'th', r: 'tr', b: 'tb', g: 'tg' }, SU = '♠♥♣♦', SN = ['spades', 'hearts', 'clubs', 'diamonds'];
UI.rich = (s, n) => esc(s).replace(/\{(\w):([^}]*)\}/g, (m, k, t) => {
  if (n != null) t = t.replace(/\bN\b/g, RR.fmt(n));
  return k === 'c' ? `<b class="tc">${t}${g('cheddar')}</b>` : `<b class="${TAG[k]}">${t}</b>`;
}).replace(/[♠♥♣♦]/g, c => `<i class="su su${SU.indexOf(c)}" role="img" aria-label="${SN[SU.indexOf(c)]}"></i>`).replace(/(\d) to (\d)/g, '$1\u00a0to\u00a0$2'); /* odds never break over two lines */
UI.plain = (s, n) => String(s).replace(/\{(\w):([^}]*)\}/g, (m, k, t) => (n != null ? t.replace(/\bN\b/g, RR.fmt(n)) : t) + (k === 'c' ? ' cheddar' : ''));

/* ---------- sprites on canvases ---------- */
const scratch = {};
/* draws a Px at a whole-number scale; the page then sizes the canvas freely */
const paint = UI.paint = (cv, px, k) => {
  const W = px.w * k, H = px.h * k; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const key = px.w + 'x' + px.h; let s = scratch[key]; if (!s) { const c = doc.createElement('canvas'); c.width = px.w; c.height = px.h; s = scratch[key] = { c, g: c.getContext('2d') }; }
  s.g.putImageData(new root.ImageData(new Uint8ClampedArray(px.d.buffer), px.w, px.h), 0, 0);
  const c = cv.getContext('2d'); c.imageSmoothingEnabled = false; c.clearRect(0, 0, W, H); c.drawImage(s.c, 0, 0, W, H); return cv;
};
UI.dpr = () => Math.min(3, root.devicePixelRatio || 1);
UI.rem = () => parseFloat(doc.documentElement.style.fontSize) || 10;
/* whole scale that covers `rems` of page width */
UI.scaleFor = (px, rems) => Math.max(1, Math.min(8, Math.ceil(rems * UI.rem() * UI.dpr() / px.w - 0.2)));
UI.sprite = (px, rems, cls) => { const c = el('canvas.' + (cls || 'spr'), null, { 'aria-hidden': 'true' }); paint(c, px, UI.scaleFor(px, rems)); c.style.width = rems + 'rem'; return c; };
UI.icon = (id, kind, rems) => UI.sprite(RR.icon(id, kind), rems || 4.4, 'spr');

/* things that animate at ten pictures a second while they are on the page. They take turns, a sixth of them in every frame, so no frame has to redraw them all */
const live = new Set(), clock = () => root.performance.now(); let beat = 0, turns = 0, began = 0;
UI.live = o => { o.miss = 0; o.turn = turns++ % 6 / 6; o.n = Math.floor(beat * 10 + o.turn); live.add(o); return o; };
FX.each(dt => {
  beat += dt; began = clock(); if (tipFor && !tipFor.isConnected) UI.untip();
  for (const o of live) { const n = Math.floor(beat * 10 + o.turn); if (n === o.n) continue; o.n = n; if (o.el && !o.el.isConnected) { if (o.seen || ++o.miss > 20) live.delete(o); continue; } o.seen = true; if (!FX.calm || o.always) o.draw(n); }
});
/* new pictures of buffed cards take a moment to draw, so a frame makes only what fits in three milliseconds. The rest wait with the picture they have */
UI.frameReady = (c, n) => RR.cardMade(c, n) || clock() - began < 3;
/* small jobs for quiet moments: pictures that will be needed soon */
const jobs = []; let atWork = false;
const later = () => { if (root.requestIdleCallback) root.requestIdleCallback(work, { timeout: 1200 }); else root.setTimeout(work, 30); };
const work = d => { const t0 = clock(); do { try { jobs.shift()(); } catch (e) { root.console.error(e); } } while (jobs.length && clock() - t0 < 4 && (!d || d.timeRemaining() > 4)); if (jobs.length) later(); else atWork = false; };
UI.soon = f => { jobs.push(f); if (!atWork) { atWork = true; later(); } };
/* the fire around a card with two buffs or more. A picture of its own behind the card, so the card keeps its place and size */
UI.flames = (cv, c, n, k) => { const px = c && RR.auraPx(c, n); if (px) paint(cv, px, k); cv.hidden = !px; };
/* an empty card. show(card, frame) draws one on it */
UI.cardBox = (rems, bare) => {
  const fire = el('canvas.aura', null, { 'aria-hidden': 'true' }), face = el('canvas.front', null, { 'aria-hidden': 'true' }), e = el('span.pc', bare ? face : [fire, face]), k = UI.scaleFor({ w: RR.CW }, rems); e.style.width = rems + 'rem'; fire.hidden = true;
  return { el: e, k, px: p => { paint(face, p, k); fire.hidden = true; }, show: (c, n) => { paint(face, RR.cardPx(c, n || 0), k); if (!bare) UI.flames(fire, c, n || 0, k); } };
};
/* a card picture for offers, lists and the deck view. bare: without its fire, where many cards lie close together */
UI.card = (c, rems, down, bare) => {
  const b = UI.cardBox(rems || 6.4, bare); b.el.setAttribute('role', 'img'); b.el.setAttribute('aria-label', down ? 'Face-down card' : UI.cardLabel(c)); if (down) { b.px(RR.backPx(UI.felt())); return b.el; }
  let o = c.b ? Math.floor(Math.random() * 24) : 0; if (o && !RR.cardMade(c, o) && RR.cardMade(c, 0)) o = 0; b.show(c, o); if (c.b) UI.live({ el: b.el, draw: t => { if (UI.frameReady(c, t + o)) b.show(c, t + o); } });
  return b.el;
};
UI.cardLabel = c => RR.RANK_NAMES[c.r] + ' of ' + RR.SUIT_NAMES[c.s] + RR.buffsOn(c).map(b => ', ' + RR.BUFFS[b].name + (c.b[b] > 1 ? ' level ' + c.b[b] : '')).join('');
UI.felt = () => { const r = UI.run; return r ? RR.FLOORS[Math.min(r.floor, 4)].felt : 'drain'; };

/* a portrait that blinks, talks and winces */
UI.face = (id, rems) => {
  const cv = el('canvas.face', null, { 'aria-hidden': 'true' }), f = { el: cv, id, k: UI.scaleFor({ w: 64 }, rems), mood: 'idle', talk: 0, next: 20 + Math.random() * 30, shown: '' }; cv.style.width = rems + 'rem';
  const show = x => { if (f.shown !== x || f.dirty) { f.shown = x; f.dirty = 0; paint(cv, RR.portrait(f.id, x), f.k); } };
  show('idle');
  UI.live({ el: cv, always: true, draw: () => {
    if (f.hold > 0) { f.hold--; show(f.mood); if (!f.hold) f.mood = 'idle'; return; }
    if (f.talk > 0) { f.talk--; show(f.talk % 2 ? 'talk' : 'idle'); return; }
    f.next--; if (f.next < 0) { show('blink'); if (f.next < -1) f.next = 22 + Math.random() * 34; } else show('idle');
  } });
  /* set('hurt', tenths of a second) */
  f.set = (m, t) => { f.mood = m; f.hold = t || 8; show(m); };
  f.px = () => RR.portrait(f.id, f.shown);
  f.swap = n => { f.id = n; f.dirty = 1; show('idle'); };
  return f;
};

/* ---------- time ---------- */
/* rush: how much faster everything runs while you hurry it. A wait that has already begun hurries up too */
let rush = 1; const naps = new Set(), nap = n => { n.at = clock(); n.id = root.setTimeout(() => { naps.delete(n); n.ok(); }, Math.max(0, n.left) / (UI.meta.speed * rush)); };
UI.wait = ms => new Promise(ok => { const n = { left: ms, ok }; naps.add(n); nap(n); });
Object.defineProperty(UI, 'rush', { get: () => rush, set: v => { if (v === rush) return; const t = clock(); for (const n of naps) { root.clearTimeout(n.id); n.left -= (t - n.at) * UI.meta.speed * rush; } rush = v; for (const n of naps) nap(n); } });
UI.sound = (n, o) => A.hit(n, o);
UI.at = e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, left: r.left, top: r.top }; };
/* restarts a css animation class. Asking which animations run ends the old one, and the page doesn't have to be measured for it */
UI.kick = (e, cls) => { if (!e) return; if (e._kick || e.classList.contains(cls)) { if (e._kick) e.classList.remove(e._kick); e.classList.remove(cls); void (e.getAnimations ? e.getAnimations({ subtree: true }) : e.offsetWidth); } e.classList.add(cls); e._kick = cls; };

/* ---------- buttons ---------- */
/* btn('Deal', fn, 'go big', {sub:'text', key:'Space'}) */
UI.btn = (label, fn, cls, o) => {
  o = o || {};
  const b = el('button.btn' + (cls ? '.' + cls.split(' ').join('.') : ''), `<span>${label}</span>${o.sub ? `<small>${o.sub}</small>` : ''}`, { id: o.id, 'aria-label': o.aria, title: o.title });
  b.addEventListener('click', e => { if (b.getAttribute('aria-disabled') === 'true') { UI.sound('nope'); UI.kick(b, 'no'); if (o.why) UI.tip(b, { text: o.why(), fade: 2600 }); return; } UI.sound(o.sound || 'press'); fn(e, b); });
  if (o.off) b.setAttribute('aria-disabled', 'true');
  return b;
};

/* ---------- info boxes: rest the mouse on something, or tap it to keep the box open ---------- */
/* A box that only hovers never takes the mouse (see .tip in the stylesheet) and never sits on top of what it
   explains, so it can't open and close itself under a still pointer. */
let tipEl = null, tipFor = null, tipPinned = false, tipTimer = 0, tipSize = null;
/* The part of the page you can really see: less than all of it when the page sits in a frame that its window cuts off. */
let cut = null;
if (root.IntersectionObserver) new root.IntersectionObserver(l => { const e = l[l.length - 1], r = e.intersectionRect; cut = e.intersectionRatio < 0.99 && r.width > 200 && r.height > 200 ? r : null; }, { threshold: Array.from({ length: 101 }, (_, i) => i / 100) }).observe(doc.getElementById('fx'));
UI.view = () => {
  const w = Math.min(doc.documentElement.clientWidth, root.innerWidth), h = Math.min(doc.documentElement.clientHeight, root.innerHeight);
  return cut ? { l: Math.max(0, cut.left), t: Math.max(0, cut.top), r: Math.min(w, cut.right), b: Math.min(h, cut.bottom) } : { l: 0, t: 0, r: w, b: h };
};
/* closes the box, or only the one that belongs to e */
UI.untip = e => { if (e && tipFor !== e) return; if (tipSize) { tipSize.disconnect(); tipSize = null; } if (tipEl) { tipEl.remove(); tipEl = tipFor = null; tipPinned = false; } root.clearTimeout(tipTimer); };
UI.tipOpen = a => tipFor === a && tipPinned;
UI.tip = (anchor, o, pin) => {
  UI.untip(); tipFor = anchor; tipPinned = !!pin;
  const t = tipEl = el('div.tip' + (pin ? '.pin' : '') + (o.cls ? '.' + o.cls : ''), null, { role: pin ? 'dialog' : 'tooltip' });
  if (o.title) t.append(el('div.tiphead', `<b>${esc(o.title)}</b>${o.rar != null ? `<em class="rar r${o.rar}">${RR.RARITY[o.rar]}${o.kind ? ' charm' : ''}</em>` : o.tag ? `<em class="rar">${esc(o.tag)}</em>` : ''}`));
  if (o.text) t.append(el('p', o.html ? o.text : UI.rich(o.text, o.n)));
  if (o.node) t.append(o.node);
  if (o.note) t.append(el('p.note', UI.rich(o.note)));
  if (pin && o.acts && o.acts.length) t.append(el('div.tipacts', o.acts.map(a => UI.btn(a[0], () => { UI.untip(); a[1](); }, a[2] || 'small', a[3]))));
  doc.body.append(t);
  /* the first side with room for all of it: above, below, right, left. With no such side, the one that hides the least. Never past the edge of the screen,
     and in an open pack not over the new ones either: you want to compare them */
  const own = anchor.closest('.mine'); if (own && !UI.wide) t.classList.add('broad');
  const place = () => {
    const r = anchor.getBoundingClientRect(), w = t.offsetWidth, h = t.offsetHeight, pad = 8, gap = 10, v = UI.view(); if (own) v.b = Math.max(v.t + h + pad * 2, own.getBoundingClientRect().bottom + pad);
    const inX = x => Math.max(v.l + pad, Math.min(v.r - w - pad, x)), inY = y => Math.max(v.t + pad, Math.min(v.b - h - pad, y)), mx = inX(r.left + r.width / 2 - w / 2), my = inY(r.top + r.height / 2 - h / 2);
    const over = ([x, y]) => Math.max(0, Math.min(x + w, r.right) - Math.max(x, r.left)) * Math.max(0, Math.min(y + h, r.bottom) - Math.max(y, r.top));
    const [x, y] = [[mx, r.top - h - gap], [mx, r.bottom + gap], [r.right + gap, my], [r.left - w - gap, my]].map(([a, b]) => [inX(a), inY(b)]).reduce((best, k) => over(k) < over(best) ? k : best);
    t.style.left = x + 'px'; t.style.top = y + 'px';
  };
  place(); if (root.ResizeObserver) { tipSize = new root.ResizeObserver(place); tipSize.observe(t); } /* a box that grows after it opened moves back in */
  if (o.fade) tipTimer = root.setTimeout(() => UI.untip(), o.fade);
  return t;
};
/* gives an element an info box. make(pinned) returns what is in it each time */
UI.hint = (e, make) => {
  e.addEventListener('pointerenter', ev => { if (ev.pointerType === 'mouse' && !tipPinned) { UI.sound('over'); UI.tip(e, make(false)); } });
  e.addEventListener('pointerleave', ev => { if (ev.pointerType === 'mouse' && tipFor === e && !tipPinned) UI.untip(); });
  e.addEventListener('click', () => { if (e._dragged) { e._dragged = false; return; } if (UI.tipOpen(e)) { UI.untip(); return; } UI.sound('select'); UI.tip(e, make(true), true); });
};
doc.addEventListener('pointerdown', e => { if (tipEl && !tipEl.contains(e.target) && !(tipFor && tipFor.contains(e.target))) UI.untip(); }, true);

/* ---------- dialogs ---------- */
const stack = [];
UI.modal = (title, body, o) => {
  o = o || {}; UI.untip();
  const back = doc.activeElement, p = el('div.panel' + (o.cls ? '.' + o.cls : ''), null, { role: 'dialog', 'aria-modal': 'true', 'aria-label': title }), m = el('div.modal', p);
  const M = { el: m, close: () => { const i = stack.indexOf(M); if (i < 0) return; stack.splice(i, 1); m.classList.add('bye'); root.setTimeout(() => m.remove(), FX.calm ? 0 : 140); UI.sound('close'); if (back && back.isConnected) back.focus({ preventScroll: true }); o.done && o.done(); } };
  p.append(el('header', [el('h2', esc(title)), o.fixed ? null : el('button.close', g('close'), { 'aria-label': 'Close', onclick: () => M.close() })]));
  const b = el('div.mbody'); (Array.isArray(body) ? b.append(...body) : b.append(body)); p.append(b);
  if (o.foot) p.append(el('footer', o.foot));
  if (!o.fixed) m.addEventListener('pointerdown', e => { if (e.target === m) M.close(); });
  m.addEventListener('keydown', e => { if (e.key !== 'Tab') return; const f = UI.$$('button,input,select,a[href],[tabindex="0"]', p).filter(x => x.offsetParent); if (!f.length) return; const a = f[0], z = f[f.length - 1]; if (e.shiftKey && doc.activeElement === a) { z.focus(); e.preventDefault(); } else if (!e.shiftKey && doc.activeElement === z) { a.focus(); e.preventDefault(); } });
  stack.push(M); doc.body.append(m); UI.sound('open');
  const f = p.querySelector('[data-focus]') || p.querySelector('footer button') || p.querySelector('.close'); if (f) f.focus({ preventScroll: true });
  return M;
};
UI.topModal = () => stack[stack.length - 1];
UI.closeAll = () => { while (stack.length) stack[stack.length - 1].close(); };

/* ---------- little notices ---------- */
UI.toast = (html, icon, cls) => {
  let box = UI.$('#toasts'); const t = el('div.toast' + (cls ? '.' + cls : ''), [icon || null, el('div', html)], { role: 'status' });
  box.append(t); root.setTimeout(() => t.classList.add('bye'), 3600); root.setTimeout(() => t.remove(), 4000);
};
/* rising text at a point of the page */
UI.pop = (x, y, html, cls, ms) => {
  const p = el('div.pop' + (cls ? '.' + cls : ''), html, { 'aria-hidden': 'true' }), v = UI.view(), guess = p.textContent.length * UI.rem() * 1.6 + 30; UI.$('#pops').append(p);
  /* whole word on the screen, also at the edges and while it still springs (1.3 times as big). Only there does it need measuring */
  if (x - guess < v.l || x + guess > v.r) { const half = Math.min((v.r - v.l) / 2, p.offsetWidth * 0.65 + 4); x = Math.max(v.l + half, Math.min(v.r - half, x)); }
  p.style.left = x + 'px'; p.style.top = Math.max(UI.rem() * 6.2, y) + 'px'; root.setTimeout(() => p.remove(), (ms || 900) / Math.min(2.2, UI.meta.speed)); p.style.animationDuration = (ms || 900) / Math.min(2.2, UI.meta.speed) + 'ms'; return p;
};

/* ---------- saved data ---------- */
const KEY = 'riverrat.', mem = {}, lost = {};
const store = {
  text(k) { if (!lost[k]) try { return root.localStorage.getItem(KEY + k); } catch (e) { /* blocked: fall through */ } return mem[k] || null; },
  get(k) { try { return JSON.parse(store.text(k)); } catch (e) { return null; } },
  set(k, v) { const t = v == null ? null : JSON.stringify(v); mem[k] = t; try { if (t === null) root.localStorage.removeItem(KEY + k); else root.localStorage.setItem(KEY + k, t); lost[k] = false; } catch (e) { lost[k] = true; /* private window or full: it lives in memory */ } }
};
UI.store = store;
UI.blankMeta = () => ({ v: 1, sfx: 0.8, music: 0.5, speed: 1, calm: null, crt: true, odds: true, unlocked: [], rats: ['river'], stake: 0, stats: {}, seen: {}, hints: {}, best: { score: 0, name: '', depth: 0 }, runs: 0, wins: 0, daily: {}, last: { rat: 'river', stake: 0 }, met: {} });
UI.meta = Object.assign(UI.blankMeta(), store.get('meta') || {});
UI.saveMeta = () => store.set('meta', UI.meta);
UI.saveRun = () => { if (UI.run) store.set('run', UI.run); };
UI.dropRun = () => { store.set('run', null); };
UI.discover = (kind, id) => { const k = kind + ':' + id; if (!UI.meta.seen[k]) { UI.meta.seen[k] = 1; return true; } return false; };

/* lifetime numbers: most add up, records keep the best */
const RECORD = ['floor', 'cheddar', 'buffed', 'stakeWon', 'spent', 'best', 'fullCharms'];
UI.lifetime = run => {
  const a = Object.assign({}, UI.meta.stats), s = run && !run.merged ? run.stats : null;
  if (s) for (const k in s) if (typeof s[k] === 'number') a[k] = RECORD.indexOf(k) >= 0 ? Math.max(a[k] || 0, s[k]) : (a[k] || 0) + s[k];
  for (const k of ['w72', 'wHigh', 'wA8', 'wNuts', 'lPre', 'wPre', 'floor', 'wFlush', 'wStr', 'burned', 'twoSides', 'busted', 'wRiver', 'cheddar', 'runsWon', 'stakeWon', 'buffed', 'spent', 'oneShot', 'fullCharms']) a[k] = a[k] || 0;
  return a;
};
UI.endRun = run => { if (run.merged) return; UI.meta.stats = UI.lifetime(run); run.merged = true; UI.meta.runs++; UI.saveMeta(); };
/* everything newly earned, as [kind, id] */
UI.checkUnlocks = run => {
  const m = UI.meta, a = UI.lifetime(run), out = [];
  if (run && run.stats.runsWon && !a.wonStake0) a.wonStake0 = 1;
  for (const id in RR.LOCKED) if (m.unlocked.indexOf(id) < 0 && RR.LOCKED[id].test(run ? run.stats : {}, a)) { m.unlocked.push(id); out.push(['charm', id]); }
  for (const id in RR.RAT_TEST) if (m.rats.indexOf(id) < 0 && RR.RAT_TEST[id](run ? run.stats : {}, a)) { m.rats.push(id); out.push(['rat', id]); }
  if (run && run.won && m.stake <= run.stake && run.stake + 1 < RR.STAKES.length) { m.stake = run.stake + 1; out.push(['stake', m.stake]); }
  if (out.length) { UI.saveMeta(); UI.fresh = (UI.fresh || []).concat(out); out.forEach((o, i) => root.setTimeout(() => {
    UI.sound('unlock');
    if (o[0] === 'charm') UI.toast(`<b>New charm: ${esc(RR.CHARMS[o[1]].name)}</b><span>${UI.plain(RR.LOCKED[o[1]].text)}</span>`, UI.tile(o[1], '', 4.6), 'gold');
    else if (o[0] === 'rat') UI.toast(`<b>New rat: ${esc(RR.RATS[o[1]].name)}</b><span>${UI.plain(RR.RATS[o[1]].unlock)}</span>`, UI.sprite(RR.portrait('rat_' + o[1], 'happy'), 4.4), 'gold');
    else UI.toast(`<b>${RR.STAKES[o[1]].name} open</b><span>${RR.STAKES[o[1]].text}</span>`, UI.icon('p_buyin', '', 4), 'gold');
  }, 500 + i * 900)); }
  return out;
};
UI.pool = () => RR.CHARM_IDS.filter(id => !RR.LOCKED[id] || UI.meta.unlocked.indexOf(id) >= 0);

/* ---------- screens ---------- */
const DESIGN = { tall: [360, 680], wide: [1120, 680], side: [960, 526] };
UI.layout = () => {
  /* side: a phone lying on its side, wide but very low */
  const w = root.innerWidth, h = root.innerHeight, side = h < 500 && w / h >= 1.3 && w >= 540, wide = side || w / h >= 1.18 && w >= 740, d = DESIGN[side ? 'side' : wide ? 'wide' : 'tall'];
  const k = Math.max(side ? 0.62 : wide ? 0.74 : 0.8, Math.min(2.2, Math.min(w / d[0], h / d[1])));
  UI.base = k * 10; doc.documentElement.style.fontSize = (k * 10).toFixed(3) + 'px'; doc.body.dataset.mode = wide ? 'wide' : 'tall';
  UI.W = w / k / 10; UI.H = h / k / 10; UI.wide = wide; UI.side = side; doc.body.classList.toggle('side-on', side); doc.body.classList.toggle('roomy', !wide && UI.W > 56);
};
/* a screen that is slightly too tall shrinks to fit, so its last line never hides below the edge */
UI.fit = box => {
  if (!box && (UI.screen === 'table' || UI.screen === 'collection')) return; const a = box || UI.$('#app'); let k = UI.rem();
  for (let i = 0; i < 10 && a.scrollHeight - a.clientHeight > 1 && k > UI.base * 0.86; i++) { k *= 0.983; doc.documentElement.style.fontSize = k.toFixed(3) + 'px'; }
};
UI.keys = null;
/* swaps the screen behind a wipe. build(app) fills it */
UI.go = (name, build, o) => {
  UI.untip(); UI.closeAll(); UI.$$('.opening').forEach(e => e.remove()); const app = UI.$('#app'); /* an open pack waits in the saved run */
  if (UI.leave) { UI.leave(); UI.leave = null; }
  const swap = () => { UI.moving = false; UI.rush = 1; UI.$('#pops').textContent = ''; app.textContent = ''; app.className = 's-' + name; UI.screen = name; UI.keys = null; app.scrollTop = 0; UI.layout(); build(app); UI.fit(); };
  if (o && o.quick) { swap(); return Promise.resolve(); }
  UI.moving = true; UI.keys = null; UI.sound('wipe'); return FX.wipe(swap);
};
/* the old screen is on its way out: a second tap on it must not count */
doc.addEventListener('click', e => { if (UI.moving && UI.$('#app').contains(e.target)) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
doc.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape') { if (tipEl) { UI.untip(); return; } const m = UI.topModal(); if (m) { if (m.el.querySelector('.close')) m.close(); } else if (UI.menu) UI.menu(); e.preventDefault(); return; }
  if (UI.moving || UI.topModal() || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  const k = e.key === ' ' ? 'Space' : e.key.length === 1 ? e.key.toUpperCase() : e.key; if (!UI.keys) return;
  if ((k === 'Space' || k === 'Enter') && e.target.tagName === 'BUTTON' && !(k === 'Space' && e.target.closest('.act, .bets'))) return;
  const f = UI.keys[k]; if (f && !e.repeat) { e.preventDefault(); f(); }
});
doc.addEventListener('pointerdown', () => A.start(), true); doc.addEventListener('keydown', () => A.start(), true);
doc.addEventListener('visibilitychange', () => A.pause(doc.hidden));

/* ---------- boot-time css: interface marks as images ---------- */
UI.boot = () => {
  const css = [], put = (cls, px, k) => { const c = doc.createElement('canvas'); paint(c, px, k); css.push(`${cls}{background-image:url(${c.toDataURL()})}`); };
  for (const id in RR.GLYPHS) put('.g-' + id, RR.glyph(id), 4);
  const S = RR.SUIT9; for (let i = 0; i < 4; i++) { const p = new RR.Px(9, 9); p.text(0, 0, S[i], ['#8f9bff', RR.SUITPAPER[1], '#3fd09c', RR.SUITPAPER[3]][i]); put('.su' + i, p, 5); const q = new RR.Px(9, 9); q.text(0, 0, S[i], RR.SUITPAPER[i]); put('.bubble .su' + i, q, 5); /* words are light on dark, except in a speech bubble */ }
  const ring = (name, c, chip) => { const p = new RR.Px(26, 26), I = RR.INK; if (chip) { p.ell(13, 13.6, 11.5, 11.5, I); p.ell(12.5, 12.5, 10.6, 10.6, c); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; p.rect(Math.round(11.5 + Math.cos(a) * 9), Math.round(11.5 + Math.sin(a) * 9), 3, 3, '#fff4e2'); } p.ell(12.5, 12.5, 7.6, 7.6, RR.mix(c, I, 0.35)); p.ell(12.5, 12.5, 6.6, 6.6, RR.mix(c, '#ffffff', 0.12)); } else for (let y = 0; y < 26; y++) for (let x = 0; x < 26; x++) { const d = Math.hypot(x - 12.5, y - 12.5); if (d < 12.3 && d > 10.6) p.one(x, y, RR.col(c)); else if (d <= 10.6) p.one(x, y, RR.col('#0c051438')); } const cv = doc.createElement('canvas'); paint(cv, p, 5); return `--${name}:url(${cv.toDataURL()})`; };
  const COL = { ante: '#fff4e2', blind: '#7fe6d6', play: '#ff8f3a', trips: '#ff5f7a', pockets: '#4fa8f0', flop: '#4fc97a', bad: '#c77dff', jackpot: '#ffc93c' }, rings = []; for (const k in COL) rings.push(ring('ring-' + k, COL[k]), ring('chip-' + k, k === 'ante' ? '#4b3b68' : k === 'blind' ? '#1f8a86' : COL[k], true)); rings.push(ring('ring-held', '#ffd23f')); for (const [v, c] of [[1, '#efe3cf'], [5, '#e8364f'], [25, '#2f9e5f'], [100, '#3a2a52']]) rings.push(ring('chip-' + v, c, true)); for (const b of RR.BUFF_IDS) { const cv = doc.createElement('canvas'); paint(cv, RR.gem(b), 5); rings.push(`--gem-${b}:url(${cv.toDataURL()})`); } css.push(`:root{${rings.join(';')}}`);
  /* felt: a woven two-tone tile, tinted per floor in the stylesheet */
  const t = new RR.Px(32, 32); for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const n = ((x * 7 + y * 13) ^ (x * y)) & 7; if (n === 0) t.d[y * 32 + x] = RR.col('#ffffff10'); else if (n === 3) t.d[y * 32 + x] = RR.col('#00000016'); } put('.weave', t, 2);
  const vars = RR.FRAMES.map(n => { const c = doc.createElement('canvas'); paint(c, RR.frame(n), 6); return `--f-${n}:url(${c.toDataURL()})`; }); css.push(`:root{${vars.join(';')}}`);
  doc.head.append(el('style', css.join('\n')));
};
})(typeof window !== 'undefined' ? window : globalThis);
