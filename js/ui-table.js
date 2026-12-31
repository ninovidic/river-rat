/* River Rat - the table. The engine decides everything first and hands over a list of events;
   this file deals the cards and plays those events back with motion, sound and sparks. */
(function (root) {
'use strict';
const RR = root.RR, { G, FX, Audio: A, UI, H } = RR, { el, g, rich, sound, at, esc } = UI, doc = root.document;
const T = UI.table = {};
let run, f, D, box, q, cards, sel, face, busy, fire, slots, base = 78, oddsJob, dead = true, view, arming, step, hot, sayId = 0, stopLoop, shownOdds, settled, laid = false, held = 1, combo, rest = [], gone, dust, bite;
const wait = ms => dead ? Promise.resolve() : UI.wait(ms);
/* lets the browser show a picture before the next piece of work */
const nextPic = () => new Promise(ok => root.setTimeout(ok, 20));
const pickOne = l => l[Math.floor(Math.random() * l.length)];
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

/* "Pair of Nines", "Kings full of Fours" */
T.describe = key => {
  const cat = RR.keyCat(key), a = Math.floor(key / 65536) % 16, b = Math.floor(key / 4096) % 16, N = RR.RANK_NAMES, S = RR.RANK_PLURAL;
  switch (cat) {
    case H.HC: return N[a] + ' high'; case H.PAIR: return 'Pair of ' + S[a]; case H.TWOP: return S[a] + ' and ' + S[b]; case H.TRIPS: return 'Three ' + S[a];
    case H.STR: return N[a] + '-high Straight'; case H.FLU: return N[a] + '-high Flush'; case H.FULL: return S[a] + ' full of ' + S[b]; case H.QUADS: return 'Four ' + S[a];
    case H.SF: return N[a] + '-high Straight Flush'; case H.FIVE: return 'Five ' + S[a]; default: return RR.HANDS[cat];
  }
};

/* ---------- building the screen ---------- */
T.open = (r, o) => UI.go('table', app => build(app, r), o);
function build(app, r) {
  run = UI.run = r; f = run.fight; D = RR.DEALERS[f.d]; cards = new Map(); sel = new Set(); busy = false; dead = false; laid = false; gone = false; dust = bite = null; rest = []; arming = null; shownOdds = null; oddsJob = null; UI.rush = 1;
  view = { stack: f.stack, bank: f.bank, max: f.bankMax, cheddar: run.cheddar, burns: f.burns, score: 0 };
  FX.theme(UI.felt()); A.heat = 0; A.play(D.final ? 'cat' : D.boss ? 'boss' : 'table'); UI.meta.met[f.d] = 1;
  q = { circ: {} };
  box = el('section.table', null, { 'data-felt': UI.felt() });
  face = UI.face(f.d, UI.wide ? 20 : 15);
  q.top = UI.topbar(run, { place: true }); q.purse = q.top.purse;
  q.scene = el('div.scene', [el('div.halo'), face.el, el('div.edge')]);
  q.who = el('div.who', `<h1>${esc(D.name)} <small>${esc(D.kind)}</small></h1><p class="rule">${rich(ruleText())}</p>`); q.who.dataset.long = ruleText().length > 58 ? 1 : 0;
  q.bubble = el('div.bubble', el('span'), { hidden: true, 'aria-live': 'polite' });
  q.dealer = el('div.slots.dslots'); q.dtag = el('div.tag.dtag', '', { hidden: true });
  q.bank = el('div.bank' + (D.lives ? '.lives' : ''), `<i class="ghost"></i><i class="fill"></i><b></b><span>${bankName()}</span>`);
  q.charms = el('div.rack'); q.tricks = el('div.pocket');
  q.board = el('div.slots.board', Array.from({ length: 5 }, () => el('i.slot')));
  q.flames = el('canvas.flames', null, { 'aria-hidden': 'true' }); fire = FX.fire(q.flames, UI.wide ? 96 : 108, 22);
  q.name = el('b.hname'); q.lvl = el('small.lvl'); q.pot = el('b.pot'); q.mult = el('b.mult'); q.rz = el('b.rz'); q.total = el('b.total', '0');
  q.score = el('div.score', [q.flames, el('div.line', [q.name, q.lvl]), el('div.sum', [el('span.cell', [q.pot, el('small', 'Pot')]), el('i', '×'), el('span.cell', [q.mult, el('small', 'Mult')]), el('i', '×'), el('span.cell.rc', [q.rz, el('small', 'Chips')]), el('i', '='), el('span.cell.tc2', [q.total, el('small', 'Damage')])])], { 'aria-live': 'off' });
  q.bets = el('div.bets'); q.hole = el('div.slots.hole');
  q.stackPic = el('canvas.pile', null, { 'aria-hidden': 'true' }); q.stackN = el('b'); q.stack = el('div.stack', [q.stackPic, el('div', [q.stackN, el('small', 'chips')])]);
  q.burns = el('div.burns'); q.left = el('div.side.left', [q.stack, q.burns]);
  q.oddsN = el('b', '–'); q.oddsBar = el('i'); q.odds = el('div.odds', [q.oddsL = el('small', 'Win chance'), q.oddsN, el('div.obar', q.oddsBar)]);
  q.shoe = el('button.shoe', `${g('deck')}<b></b><small>in the shoe</small>`, { 'aria-label': 'Look at the deck', onclick: () => { sound('press'); UI.deckView(run); } }); q.right = el('div.side.right', [q.odds, q.shoe]);
  q.act = el('div.act'); q.layer = el('div.cards'); q.banner = el('div.banner', null, { hidden: true, role: 'status' });
  q.racks = UI.row(q.charms, q.tricks);
  box.append(el('div.felt', el('i.weave')), el('div.sidebar', [q.top, q.scene, q.who, q.bubble, q.bank, q.score]), el('div.main', [q.racks, q.dealer, q.dtag, q.board, q.bets, q.left, q.hole, q.right, q.act]), q.layer, q.banner);
  app.append(box);
  stopLoop = FX.each(loop); UI.leave = () => { dead = true; stopLoop(); A.heat = 0; };
  UI.menu = () => UI.gameMenu(run);
  for (const e of [face.el, q.bubble]) e.addEventListener('click', () => { if (!q.bubble.hidden) { hush(); sound('drop'); } });
  T.resize(true); charms(); circles(); paintNumbers(); sync(true); controls(); keys(); for (const m of ['hurt', 'talk', 'happy', 'blink']) UI.soon(() => RR.portrait(f.d, m));
  if (f.over || run.phase !== 'table') { finish(); return; }
  if (!f.hand) { UI.kick(face.el, 'enter'); root.setTimeout(() => { if (!dead) say(introLine(), true); }, 420); }
}
const introLine = () => run.tutorial && f.d === 'fish' && !UI.meta.hints.done ? 'Hi! I\'m Finn. First week. Put chips on the Ante, as many as you like, and the {b:Blind} matches it. Then deal!' : pickOne(D.hello);
const bankName = () => D.lives ? ['7th of 9 lives', '8th of 9 lives', 'last life'][f.life] : 'bankroll';
const ruleText = () => { const d = RR.DEALERS[f.d]; return d.phases ? d.phases[f.life].text : d.text; };

T.resize = first => {
  if (dead || !box) return;
  const tall = !UI.wide, extra = UI.H - 68;
  const more = Math.max(0, extra), set = (k, v) => box.style.setProperty(k, v.toFixed(2) + 'rem');
  set('--hw', tall ? Math.min(10.4, 7.4 + more * 0.2) : Math.min(13, 10.6 + more * 0.14));
  set('--cw', tall ? Math.min(8.4, (Math.min(UI.W, 54) - 3.8) / 5, 6.6 + more * 0.13) : Math.min(11.8, 9.6 + more * 0.13));
  set('--dw', tall ? Math.min(7.6, 5 + more * 0.14) : Math.min(9.6, 7.6 + more * 0.12));
  if (UI.side) { set('--hw', 9); set('--cw', Math.min(8.6, (UI.W - 40) / 5.6)); set('--dw', 6.6); }
  const fw = tall ? Math.min(22, 13.6 + more * 0.45, Math.min(UI.W, 54) * 0.46) : UI.side ? Math.max(12, Math.min(22, UI.H - 35)) : Math.min(29, 27 + more * 0.2); set('--fw', fw); face.k = UI.scaleFor({ w: 64 }, fw); face.dirty = 1; face.el.style.width = '';
  if (first === true) return; measure(); for (const c of cards.values()) { c.k = 0; seat(c, true); }
};
function measure() {
  if (!box) return; const o = box.getBoundingClientRect(); slots = { dealer: [], board: [], hole: [] };
  for (const p in slots) for (const s of q[p].children) { const r = s.getBoundingClientRect(); slots[p].push({ x: r.left - o.left + r.width / 2, y: r.top - o.top + r.height / 2, w: r.width }); }
  if (slots.hole[0]) base = slots.hole[0].w; box.style.setProperty('--base', base + 'px'); const b = q.board.getBoundingClientRect(); box.style.setProperty('--by', b.top - o.top + 'px'); box.style.setProperty('--bx', b.left - o.left + b.width / 2 + 'px');
}
function setSlots(p, n) { const s = q[p]; while (s.children.length < n) s.append(el('i.slot')); while (s.children.length > n) s.lastChild.remove(); s.dataset.n = n; }
const spot = e => { const r = e.getBoundingClientRect(), o = box.getBoundingClientRect(); return { x: r.left - o.left + r.width / 2, y: r.top - o.top + r.height / 2 }; };

/* ---------- cards on springs ---------- */
function make(id, place, i, up, from) {
  const d = Object.assign({}, G.anyCard(run, id) || { id, r: 2, s: 0, b: null });
  const fire = el('canvas.aura'), cv = el('canvas'), e = el('button.card', [fire, cv, el('i.reach')], { tabindex: place === 'hole' ? 0 : -1 });
  const c = { id, d, el: e, cv, fire, place, i, up: !!up, flip: 1, x: 0, y: 0, r: 0, s: 1, vx: 0, vy: 0, vr: 0, vs: 0, z: 1, k: 0, off: Math.floor(Math.random() * 24), jit: (Math.random() - 0.5) * 2.4 };
  cards.set(id, c); q.layer.append(e); seat(c, true);
  if (from) { c.x = from.x; c.y = from.y; c.s = 0.55; c.r = -40 + Math.random() * 30; }
  draw(c); label(c); pose(c); if (!c.up) UI.soon(() => { RR.cardPx(c.d, c.off); RR.auraPx(c.d, c.off); });
  e.addEventListener('click', () => tapCard(c));
  e.addEventListener('pointerenter', ev => { if (ev.pointerType === 'mouse' && c.up && (c.d.b || c.d.x)) UI.tip(e, cardTip(c.d)); });
  e.addEventListener('pointerleave', ev => { if (ev.pointerType === 'mouse' && !UI.tipOpen(e)) UI.untip(e); });
  return c;
}
const cardTip = d => {
  const on = RR.buffsOn(d), B = RR.BUFFS[on[0]], l = B && d.b[on[0]], name = RR.RANK_NAMES[d.r] + ' of ' + RR.SUIT_NAMES[d.s], note = d.x ? `Polished: {p:+${d.x} Pot}` : '';
  if (on.length > 1) return { title: name, tag: on.length + ' buffs', node: UI.buffList(d), note, cls: on.length > 5 ? 'broad' : '' };
  return { title: (B ? B.name + ' ' : '') + name, tag: B ? 'Level ' + l : '', text: B ? B.text(l) : 'Worth {p:+' + RR.pips(d) + ' Pot}', note };
};
UI.cardTip = cardTip;
function label(c) { c.el.classList.toggle('up', c.up); c.el.setAttribute('aria-label', c.up ? UI.cardLabel(c.d) : 'Face-down card'); if (c.place === 'hole') c.el.setAttribute('aria-pressed', sel.has('hole' + c.i)); }
function draw(c, t) {
  if (!c.k) c.k = Math.max(1, Math.min(7, Math.ceil(base * Math.max(1, c.z) * UI.dpr() / RR.CW - 0.15)));
  if (t != null) c.t = t; const n = (c.t || 0) + c.off, open = c.up && !c.fx, px = c.fx || (c.up ? RR.cardPx(c.d, n) : RR.backPx(UI.felt()));
  if (c.px !== px || c.on !== c.k) { c.px = px; c.on = c.k; UI.paint(c.cv, px, c.k); } UI.flames(c.fire, open && c.d, n, c.k); c.el.classList.toggle('many', !c.fire.hidden);
}
/* aim a card at its slot */
function seat(c, snap) {
  const s = slots[c.place] && slots[c.place][c.i]; if (!s) return;
  const n = slots[c.place].length, picked = sel.has(c.place + c.i);
  c.tx = s.x; c.ty = s.y - (picked ? base * 0.2 : 0) - (c.best ? base * 0.09 : 0); c.ts = s.w / base * c.z;
  c.tr = c.place === 'hole' ? (c.i - (n - 1) / 2) * 4 : c.place === 'dealer' ? (c.i - (n - 1) / 2) * 4 : c.jit * 0.4;
  c.el.style.zIndex = (c.place === 'board' ? 20 : c.place === 'dealer' ? 10 : 30) + c.i;
  if (snap) { c.x = c.tx; c.y = c.ty; c.r = c.tr; c.s = c.ts; c.vx = c.vy = c.vr = c.vs = 0; } c.wake = 1;
}
function turn(c, up) { if (c.up === up && c.flip >= 1) return; c.next = up; c.flip = 0; c.wake = 1; sound('flip'); }
/* puts a card where its springs have it */
function pose(c) {
  const f = c.flip < 1, fx = f ? Math.max(0.04, Math.abs(Math.cos(c.flip * Math.PI))) : 1, tilt = Math.max(-16, Math.min(16, c.vx * 0.011));
  c.el.style.transform = `translate3d(${c.x.toFixed(1)}px,${(c.y - (f ? Math.sin(c.flip * Math.PI) * base * 0.14 : 0)).toFixed(1)}px,0) translate(-50%,-50%) rotate(${(c.r + tilt).toFixed(2)}deg) scale(${(c.s * fx).toFixed(3)},${c.s.toFixed(3)})`;
}
function loop(dt) {
  if (dead) return;
  const n = Math.max(1, Math.ceil(dt / 0.012)), d = dt / n, sp = Math.min(2.4, UI.meta.speed * UI.rush);
  for (const c of cards.values()) {
    if (c.flip < 1) { const was = c.flip; c.flip = Math.min(1, c.flip + dt * 5.4 * sp); if (was < 0.5 && c.flip >= 0.5) { c.up = c.next; draw(c); label(c); } c.wake = 1; }
    if (!c.wake) continue;
    if (FX.calm) { c.x = c.tx; c.y = c.ty; c.r = c.tr; c.s = c.ts; c.vx = c.vy = c.vr = c.vs = 0; c.flip = 1; if (c.next != null && c.up !== c.next) { c.up = c.next; draw(c); label(c); } pose(c); c.wake = 0; continue; }
    for (let i = 0; i < n; i++) { const K = 330, F = 27; c.vx += ((c.tx - c.x) * K - c.vx * F) * d * sp; c.vy += ((c.ty - c.y) * K - c.vy * F) * d * sp; c.vr += ((c.tr - c.r) * 260 - c.vr * 20) * d * sp; c.vs += ((c.ts - c.s) * 380 - c.vs * 24) * d * sp; c.x += c.vx * d; c.y += c.vy * d; c.r += c.vr * d; c.s += c.vs * d; }
    pose(c);
    if (c.flip >= 1 && Math.abs(c.vx) + Math.abs(c.vy) + Math.abs(c.vr) < 0.6 && Math.abs(c.tx - c.x) + Math.abs(c.ty - c.y) < 0.3 && Math.abs(c.ts - c.s) < 0.002) c.wake = 0;
  }
  fire.heat = hot; fire.step(dt);
  if (oddsJob && oddsJob.n < 6000) { const r = oddsJob.o.step(90); oddsJob.n = r.runs; if (r.runs >= 270) showOdds(r.win, r.tie); }
}
/* buffed cards shimmer, a third of them at a time */
for (const k of [0, 1, 2]) UI.live({ el: doc.documentElement, draw: t => { if (!dead) for (const c of cards.values()) if (c.off % 3 === k && c.up && c.d.b && !c.fx && c.flip >= 1 && UI.frameReady(c.d, t + c.off)) draw(c, t); } });
const drop = c => { cards.delete(c.id); c.el.remove(); };
/* send cards off the table */
function sweep(list, to) { const p = spot(to || q.shoe); list.forEach((c, i) => { cards.delete(c.id); if (FX.calm) { c.el.remove(); return; } c.el.style.pointerEvents = 'none'; c.el.style.transition = 'opacity .24s ' + (0.04 + i * 0.02) + 's'; const t0 = c; t0.tx = p.x; t0.ty = p.y; c.el.style.opacity = 0; c.el.animate && c.el.animate([{ transform: c.el.style.transform }, { transform: `translate3d(${p.x}px,${p.y}px,0) translate(-50%,-50%) rotate(${-50 + Math.random() * 100}deg) scale(.4)` }], { duration: 280 / Math.min(2, UI.meta.speed), delay: i * 18, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'both' }); root.setTimeout(() => c.el.remove(), 360 + i * 20); }); }
const inPlace = p => Array.from(cards.values()).filter(c => c.place === p).sort((a, b) => a.i - b.i);

/* put everything where the engine says it is, without theatre */
function sync(snap, later) {
  const h = f.h; view.stack = f.stack; view.bank = f.bank; view.max = f.bankMax; view.cheddar = run.cheddar; view.burns = f.burns;
  const m = G.mods(run), r = G.rule(run), over = !h || h.stage === 'end'; if (G.betting(run)) lay(snap); else laid = false;
  if (!h) { setSlots('hole', 2 + m.hole); setSlots('dealer', 2 + (r.hole || 0)); measure(); paintNumbers(); preview(); return; }
  setSlots('hole', Math.max(2, h.hole.length)); setSlots('dealer', h.dealer.length + h.extra.length); measure();
  const want = new Map(), gone = id => !G.card(run, id);
  h.hole.forEach((id, i) => want.set(id, ['hole', i, over || !(h.dark || (h.hideHole && i === 1))]));
  h.board.forEach((id, i) => want.set(id, ['board', i, over || !(h.hideFlop && i === 0)]));
  h.dealer.concat(h.extra).forEach((id, i) => want.set(id, ['dealer', i, over ? h.result !== 'misdeal' : h.seen.indexOf(id) >= 0 || i >= h.dealer.length]));
  if (h.result === 'misdeal') want.clear();
  if (!over) h.next.forEach((id, i) => want.set(id, ['board', h.board.length + i, true, true]));
  for (const c of Array.from(cards.values())) if (!want.has(c.id) || (over && gone(c.id) && !cards.has(c.id))) drop(c);
  for (const [id, [place, i, up, ghost]] of want) {
    let c = cards.get(id); if (!c) { if (over && gone(id)) continue; c = make(id, place, i, up); }
    c.place = place; c.i = i; const live = G.anyCard(run, id); if (live) c.d = Object.assign({}, live); if (c.flip >= 1) c.up = up; c.fx = null; c.el.classList.toggle('preview', !!ghost); draw(c); label(c); seat(c, snap);
  }
  paintNumbers(); if (!later) preview();
}

/* ---------- numbers ---------- */
function count(e, v) { const t = RR.fmt(v); if (e.textContent !== t) { e.textContent = t; e.dataset.len = t.length > 9 ? 'xl' : t.length > 6 ? 'l' : ''; } }
const piles = {};
function pile(n) {
  n = Math.min(27, n); if (piles[n]) return piles[n]; const p = piles[n] = new RR.Px(40, 34), cols = [['#e8364f', 8], ['#3f8fd0', 20], ['#3fae6b', 32]]; let left = n;
  cols.forEach(([c, x], k) => { const t = Math.min(9, Math.max(0, Math.ceil(left * 9 / 27 - 0.01) && Math.min(left, 9))); left -= t; for (let i = 0; i < t; i++) p.part(z => { z.ell(x, 30 - i * 3 - (k === 1 ? 0 : 1), 6, 2.4, RR.mix(c, RR.INK, 0.25)); z.ell(x, 29 - i * 3 - (k === 1 ? 0 : 1), 6, 2.2, c); z.rect(x - 3, 29 - i * 3 - (k === 1 ? 0 : 1), 2, 1, '#fffaf0'); z.rect(x + 2, 29 - i * 3 - (k === 1 ? 0 : 1), 2, 1, '#fffaf0'); }); });
  return p;
}
/* chips in front of you. While you bet, the ones on the circles have already left the stack */
const front = () => Math.max(0, laid ? view.stack - G.placed(run) - G.fee(run) : view.stack);
function paintStack() { const n = front(), t = RR.short(n); q.stackN.textContent = t; q.stackN.dataset.n = t.length; const p = pile(n); if (q.pile !== p) UI.paint(q.stackPic, q.pile = p, 4); q.stack.classList.toggle('low', view.stack <= Math.max(5, f.stackMax * 0.25)); }
function paintNumbers() {
  paintStack();
  const n = Math.max(3, view.burns); q.burns.innerHTML = '<span>' + Array.from({ length: Math.min(8, Math.max(view.burns, Math.min(n, 3 + G.mods(run).burns))) }, (_, i) => g(i < view.burns ? 'burn' : 'burnt')).join('') + '</span><small>burns</small>'; q.burns.setAttribute('aria-label', view.burns + ' burns left');
  setBank(view.bank, true); q.top.set(view.cheddar);
  UI.$('b', q.shoe).textContent = f.shoe.length;
}
function setBank(v, quiet) {
  const p = Math.max(0, Math.min(1, v / view.max)) * 100; view.bank = v; q.bank.style.setProperty('--k', v > 0 ? Math.max(0.012, p / 100) : 0); UI.$('b', q.bank).textContent = `${RR.fmt(v)} / ${RR.fmt(view.max)}`; q.bank.classList.toggle('low', p < 25);
  if (!quiet) UI.kick(q.bank, 'hit');
}
function setMoney(v) { view.cheddar = v; q.top.set(v, true); }

/* ---------- the score panel ---------- */
const chips = n => `${RR.fmt(n)} chip${n === 1 ? '' : 's'}`;
function setChips(v) { const t = v ? RR.fmt(v) : '–'; q.rz.textContent = t; q.rz.dataset.len = t.length > 5 ? 'xl' : t.length > 3 ? 'l' : ''; }
function sheet(P, M, R) { count(q.pot, P); count(q.mult, Math.round(M * 10) / 10); if (R != null) setChips(R); }
/* light up the Blind while your hand is one it pays on */
function blindReady(v) { const c = q.circ.blind; if (!c) return; c.el.classList.toggle('ready', v > 0); UI.$('small', c.el).innerHTML = v > 0 ? `<i>Blind </i><em>+${RR.fmt(v)}</em>` : 'Blind'; }
/* before the showdown the panel shows the hand you have right now */
function preview() {
  const h = f.h, over = h && h.stage === 'end' && !busy; hot = 0; if (over && h.result === 'win') return; q.score.classList.remove('live', 'fatal'); q.total.textContent = '–'; q.total.dataset.len = '';
  const mine = inPlace('hole').concat(inPlace('board')).filter(c => c.up && !c.el.classList.contains('preview') && c.flip >= 1 || c.next).map(c => c.d);
  if (!h || over || !inPlace('hole').some(c => c.up)) { q.name.textContent = over ? ({ push: 'Push', fold: 'Folded', lose: 'Hand lost' }[h.result] || 'New hand') : h ? (busy ? 'Dealing' : 'Cards face down') : 'Place your bets'; q.lvl.textContent = ''; q.pot.textContent = '–'; q.mult.textContent = '–'; setChips(0); blindReady(0); return; }
  const key = RR.handKey(mine, mine.length, G.handMods(G.mods(run))), cat = RR.keyCat(key), [P, M] = G.payFor(run, cat), R = (h.raise || (G.canRaise(run) ? G.raiseSize(run, h.stage) : 0)) * h.ante, B = R ? G.blindPay(run, cat) * h.ante : 0;
  q.name.textContent = T.describe(key); q.lvl.textContent = G.level(run, cat) > 1 ? 'Level ' + G.level(run, cat) : ''; sheet(P, M, R + B); blindReady(B);
}

/* ---------- win chance ---------- */
function newOdds() { oddsJob = null; if (!busy && G.betting(run)) { clock(); return; } q.oddsL.textContent = 'Win chance'; q.odds.dataset.k = ''; const on = UI.meta.odds && G.canAct(run) && !busy; q.odds.classList.toggle('off', !on); q.odds.hidden = !UI.meta.odds; if (on) oddsJob = { o: G.odds(run), n: 0 }; else { q.oddsN.textContent = '–'; fillOdds(0); shownOdds = null; } }
const fillOdds = v => { q.oddsBar.style.transform = `scaleX(${v / 100})`; };
function showOdds(w, t) { const v = Math.round((w + t / 2) * 100); shownOdds = v; q.oddsN.textContent = v + '%'; fillOdds(v); q.odds.dataset.k = v >= 55 ? 'good' : v >= 40 ? 'mid' : 'bad'; }

/* between hands the same spot shows how much table time is left */
function clock() {
  const left = G.timeLeft(run), t = G.time(run); q.odds.hidden = false; q.odds.classList.remove('off'); shownOdds = null; q.odds.dataset.k = left > 1 ? 'time' : left ? 'last' : 'late';
  q.oddsL.textContent = left ? 'Hand' : 'Overtime'; q.oddsN.textContent = left ? `${f.hand + 1} of ${t}` : `−${G.fee(run)}`; fillOdds(Math.min(100, Math.round(f.hand / t * 100)));
}

/* ---------- charms and tricks ---------- */
function charms() {
  UI.charmRow(q.charms, run, { onChange: () => { paintNumbers(); view.cheddar = run.cheddar; q.top.set(run.cheddar, true); charms(); preview(); if (!busy) { controls(); } UI.saveRun(); }, locked: () => busy, webbed: f.h && f.h.stage !== 'end' ? f.h.webbed : 0 });
  UI.trickRow(q.tricks, run, { use: useTrick, why: i => G.trickOk(run, i, picks()), locked: () => busy });
}
const picks = () => Array.from(sel).map(s => ({ place: s.startsWith('hole') ? 'hole' : 'board', i: +s.replace(/\D/g, '') }));
function useTrick(i) {
  if (busy) return; const t = RR.TRICKS[run.tricks[i]];
  let why = G.trickOk(run, i, picks());
  if (why === 'Pick a hole card first') { arming = i; box.classList.add('arming'); note(t.need === 'any' ? 'Tap a card to shred' : 'Tap one of your cards'); return; }
  if (why) { sound('nope'); note(why); return; }
  const s = picks().filter(p => p.place === 'hole'), use = t.need === 'any' ? s : s.slice(0, 1);
  sel.clear(); act(() => G.trick(run, i, use));
}

/* ---------- the circles: Ante, Blind, Play and the side bets ---------- */
const nameOf = id => ({ ante: 'Ante', blind: 'Blind', play: 'Play' }[id] || RR.SIDES[id].name);
function circles() {
  q.bets.textContent = ''; q.circ = {};
  const mk = id => { const amt = el('b'), e = el(id === 'play' ? 'div.circ' : 'button.circ.bet', [el('span', amt), el('small', nameOf(id))], { 'data-id': id }); q.bets.append(e); q.circ[id] = { el: e, amt, v: 0 }; if (id !== 'play') press(e, id); };
  mk('ante'); q.bets.append(el('i.eq', '=', { 'aria-hidden': 'true' })); mk('blind'); mk('play'); for (const id of RR.SIDE_IDS) if (run.open[id]) mk(id);
  paintCircles();
}
/* A click adds the chip you hold. A right click takes one back, and so does pressing and holding on a touch screen, for as long as you hold. */
function press(e, id) {
  let timer = 0, long = false; const stop = () => { root.clearTimeout(timer); timer = 0; }, again = () => { long = true; stake(id, -1); timer = root.setTimeout(again, 190); };
  e.addEventListener('pointerdown', ev => { long = false; stop(); if (ev.pointerType !== 'mouse') timer = root.setTimeout(again, 460); });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave']) e.addEventListener(t, stop);
  e.addEventListener('click', ev => { if (ev.detail) e.blur(); if (long) long = false; else stake(id, 1); });
  e.addEventListener('contextmenu', ev => { ev.preventDefault(); if (!long && !timer) stake(id, -1); });
}
/* Bets can move between hands. As soon as the result of a hand is settled, a click already counts for the next one. */
const betting = () => !dead && (!busy || settled) && G.betting(run);
const isMain = id => id === 'ante' || id === 'blind';
/* The one rule: enough chips stay with you for the last raise. The engine decides how many fit, this explains it */
function limit(id) {
  const per = G.perAnte(run), last = per - 1 - G.blindFor(run, 1), side = G.sideTotal(run), have = G.purse(run) - side, n = run.ante + 1;
  return isMain(id) ? `An Ante of {h:${n}} takes {h:${chips(n * per)}}: Ante, Blind and a {r:${last}X} raise. You have ${have}${side ? ' beside the side bets' : ''}` : `Your last {h:${G.inFront(run) === 1 ? 'chip} stays' : chips(G.inFront(run)) + '} stay'} with you for the {r:${last}X} raise`;
}
function stake(id, dir, size) {
  if (dead || f.over || run.phase !== 'table') return; const c = q.circ[id], step1 = size || held, no = why => { sound('nope'); UI.kick(c.el, 'no'); if (why) note(why, 3400); };
  if (!betting() || !lay()) return no('Bets go down between hands');
  const on = isMain(id) ? ['ante', 'blind'] : [id], had = isMain(id) ? run.ante : run.side[id], got = G.bet(run, id, had + dir * step1), d = got - had, low = G.minAnte(run);
  if (!d) { if (dir > 0) no(limit(id)); else if (isMain(id)) no(low > 1 ? `The lowest Ante is {h:${low}} here now` : 'One chip is the smallest Ante'); return; }
  const s = at(q.stack); sound(d > 0 ? 'chip' : 'drop', { n: Math.min(8, got) });
  for (const k of on) { const e = q.circ[k].el, p = at(e); FX.fly('chip', d > 0 ? s : p, d > 0 ? p : s, { n: Math.min(5, Math.abs(d)), d: 0.2, gap: 0.025 }); UI.kick(e, 'bump'); }
  moved(); if (dir > 0 && d < step1) note(limit(id), 3400);
}
function clear() {
  if (!betting() || !lay()) return; const was = G.placed(run), s = at(q.stack), from = Object.keys(q.circ).filter(k => q.circ[k].v); for (const k of RR.SIDE_IDS) G.bet(run, k, 0); G.bet(run, 'ante', 0); if (G.placed(run) === was) { sound('nope'); return; }
  for (const k of from) FX.fly('chip', at(q.circ[k].el), s, { n: Math.min(5, q.circ[k].v), d: 0.24 }); sound('drop'); moved();
}
/* after any change of the bets */
function moved() { paintCircles(); paintStack(); UI.saveRun(); if (busy) return; if (q.clear) q.clear.toggleAttribute('hidden', !clearable()); paintDeal(); }
const clearable = () => G.sideTotal(run) > 0 || run.ante > G.minAnte(run);
const dealText = k => { const fee = G.fee(run), r = G.reach(run), t = [`${k ? chips(G.placed(run)) : RR.fmt(G.placed(run))} down`]; if (fee) t.push(`${fee} for overtime`); if (r < G.raiseX(run, 'pre', true)) t.push(`raise up to ${r}X`); return t.slice(0, k || 1).join(', '); };
/* as much as fits on one line, so the table never moves while you bet. The clock shows the fee too, and the Play circle the biggest raise */
function paintDeal() { const t = q.go && q.go.isConnected && UI.$('small', q.go); if (!t) return; const room = q.go.clientWidth + UI.rem() * 0.6; for (let k = 3; k >= 0; k--) { t.textContent = dealText(k); if (t.offsetWidth <= room) return; } }
/* The next bets go down by themselves, the way you left them. False while the chips for them are still on their way to you. */
function lay(quiet) {
  if (laid) return true; if (dead || !G.betting(run) || view.stack < G.placed(run) + G.fee(run)) return false; laid = true;
  if (!quiet) {
    const s = at(q.stack), go = []; for (const id in q.circ) { const v = id === 'play' ? 0 : id === 'ante' ? run.ante : id === 'blind' ? G.blindFor(run, run.ante) : run.side[id]; if (v) go.push([q.circ[id].el, v, at(q.circ[id].el)]); }
    for (const [e, v, p] of go) { FX.fly('chip', s, p, { n: Math.min(5, v), d: 0.24 }); UI.kick(e, 'bump'); } sound('chip', { n: 1 });
  }
  paintCircles(); paintStack(); return true;
}
/* chips on one circle. faint: a word for an empty one */
function put(id, v, faint) {
  const c = q.circ[id]; if (!c) return; c.v = v || 0; const t = v ? RR.fmt(v) : faint || ''; c.amt.textContent = t; c.amt.dataset.len = t.length > 3 ? 'l' : ''; c.el.classList.toggle('on', !!v); c.el.classList.toggle('faint', !v && !!faint); c.el.classList.remove('lost');
  if (id !== 'play') c.el.setAttribute('aria-label', `${nameOf(id)}, ${chips(c.v)}`);
}
function paintCircles() {
  const h = f.h, live = h && h.stage !== 'end', side = laid ? run.side : live ? h.side : {};
  if (laid) { const r = G.reach(run); put('ante', run.ante); put('blind', G.blindFor(run, run.ante)); put('play', 0, r + 'X'); q.circ.play.el.classList.toggle('short', r < G.raiseX(run, 'pre', true)); }
  else { put('ante', live ? h.ante : 0); put('blind', live ? h.blind : 0); put('play', live ? h.play : 0); }
  for (const id of RR.SIDE_IDS) put(id, side[id]); potLabel();
  q.bets.classList.toggle('open', betting()); q.bets.dataset.n = Object.keys(q.circ).length;
}
const potLabel = () => { if (q.circ.jackpot) UI.$('small', q.circ.jackpot.el).textContent = 'Pot ' + RR.fmt(run.jackpot); };

/* ---------- speech and banners ---------- */
const PITCH = { fish: 330, donkey: 150, pigeon: 360, turtle: 120, raccoon: 260, armadillo: 220, goat: 280, fox: 300, hyena: 380, magpie: 420, owl: 180, bat: 240, porcupine: 210, skunk: 350, snake: 230, chameleon: 310, weasels: 400, bull: 110, mole: 170, hippo: 100, octopus: 200, peacock: 390, vulture: 160, monkey: 370, raven: 140, elephant: 125, spider: 290, whale: 95, croc: 130, shark: 145, cat: 190 };
async function say(text, hold) {
  if (!text) { hush(); return; } const id = ++sayId, b = q.bubble, s = b.firstChild; q.scene.classList.add('talks');
  s.innerHTML = rich(text); const full = s.textContent; b.hidden = false; b.style.setProperty('--n', full.length); UI.kick(b, 'in'); face.talk = Math.max(4, Math.min(22, Math.round(full.length / 3)));
  for (let i = 0; i < Math.min(16, Math.ceil(full.length / 4)); i++) { if (id !== sayId || dead) return; sound('voice', { p: PITCH[f.d] || 220 }); await new Promise(k => root.setTimeout(k, 62)); }
  if (hold) return; await new Promise(k => root.setTimeout(k, 1100 + full.length * 32)); if (id === sayId && !dead) hush();
}
/* the bubble goes away: by itself after a while, or at once when you click it or the dealer */
function hush() { sayId++; q.bubble.hidden = true; face.talk = 0; q.scene.classList.remove('talks'); }
T.say = say;
let noteT = 0;
function note(text, ms) { const n = q.note || (q.note = el('div.anote', null, { role: 'status' })); n.innerHTML = rich(text); n.style.setProperty('--dx', '0px'); q.act.append(n); UI.kick(n, 'in'); const a = q.act.getBoundingClientRect(), mid = a.left + a.width / 2, half = n.offsetWidth / 2 + 8, v = UI.view(); n.style.setProperty('--dx', Math.max(v.l + half, Math.min(v.r - half, mid)) - mid + 'px'); root.clearTimeout(noteT); noteT = root.setTimeout(() => n.remove(), ms || 1900); }
/* big letters across the table */
function banner(text, cls, sub, ms) {
  const b = q.banner; b.className = 'banner ' + (cls || ''); b.innerHTML = `<b aria-label="${esc(text)}">${Array.from(text).map((c, i) => `<i style="--i:${i}">${c === ' ' ? '&nbsp;' : esc(c)}</i>`).join('')}</b>${sub ? `<span>${rich(sub)}</span>` : ''}`; b.hidden = false; UI.kick(b, 'in');
  const id = b._id = (b._id || 0) + 1; root.setTimeout(() => { if (b._id === id) b.hidden = true; }, (ms || 1300) / Math.min(2, UI.meta.speed));
}
/* words from one spot stand above each other: a new one lifts the older ones by a line. The last three stay, on a tall phone the last two, so they never reach the score */
const popAt = (e, html, cls, ms, dy) => {
  const p = at(e), k = dy || 0, piles = e._words || (e._words = {}), old = (piles[k] || []).filter(x => x.isConnected), n = UI.pop(p.x, p.top + k * p.h, html, cls, ms);
  if (old.length) { const h = n.offsetHeight; for (const x of old) x.style.setProperty('--up', (x._up = (x._up || 0) - h) + 'px'); if (old.length > (UI.wide ? 2 : 1)) away(old.shift()); }
  piles[k] = old.concat(n); return n;
};
const away = x => { x.classList.add('bye'); root.setTimeout(() => x.remove(), 90); }; let paidWords = [];
const seen = new Set();
function tag(html, bad) { q.dtag.hidden = !html; if (html) { q.dtag.innerHTML = html; q.dtag.classList.toggle('bad', !!bad); UI.kick(q.dtag, 'in'); } }

/* ---------- what you can press ---------- */
const btn = UI.btn;
function controls() {
  const h = f.h, a = q.act; a.textContent = ''; box.classList.toggle('busy', busy); if (dead) return;
  if (!busy) { charmsState(); paintCircles(); } newOdds();
  if (busy) { a.append(el('div.hurry', 'Tap to speed up')); return; }
  if (f.over || run.phase !== 'table') return;
  if (G.betting(run)) {
    const vals = [1, 5, 25, 100].filter(v => v === 1 || v <= G.purse(run) - G.perAnte(run)); held = vals.filter(v => v <= held).pop() || 1; lay();
    if (vals.length > 1) a.append(el('div.hold', vals.map(v => el('button.chipv', `<b>${v}</b>`, { 'data-v': v, role: 'radio', 'aria-checked': v === held, 'aria-label': `Bet ${chips(v)} a click`, onclick: e => { held = v; sound('chip', { n: v > 5 ? 5 : v }); for (const x of e.currentTarget.parentNode.children) x.setAttribute('aria-checked', +x.dataset.v === v); if (e.detail) e.currentTarget.blur(); } })), { role: 'radiogroup', 'aria-label': 'Chips for each click' }));
    a.append(q.clear = btn('Clear', clear, 'grey clear', { sound: 'tick' }), q.go = btn(f.h && (UI.wide || vals.length < 4) ? 'Next hand' : 'Deal', deal, 'go wide glow', { sub: dealText(1), sound: 'chip' })); q.clear.toggleAttribute('hidden', !clearable()); paintDeal(); return;
  }
  if (h.choose) { chooser(); return; }
  const n = sel.size, canB = G.canBurn(run);
  if (h.dark) a.append(btn('Peek', () => act(() => G.peekHole(run)), 'dark', { sub: 'see your cards' }));
  else a.append(btn(n ? `Burn ${n}` : 'Burn', burn, 'burnbtn' + (n ? ' glow' : ''), { sub: view.burns ? view.burns + ' left' : 'none left', off: !canB }));
  if (G.canCheck(run)) { const sq = G.rule(run).squeeze; a.append(btn('Check', check, 'check', { sub: sq && f.stack - sq >= h.ante ? `costs ${chips(sq)}` : 'free cards' })); }
  else if (G.canFold(run)) { const c = G.foldCost(run); a.append(btn('Fold', () => act(() => G.fold(run)), 'fold', { sub: c ? `lose ${chips(c)}` : 'free' })); }
  /* a raise you can't pay for stays shut. Checking is always free to do, and the last raise is always there */
  if (G.canAct(run) && !(h.stage === 'river' && G.rule(run).noRiver)) { const v = G.raiseSize(run, h.stage), c = G.raiseCost(run, h.stage), all = c === f.stack; a.append(btn(`Raise ${v}X`, raise, 'raise' + (all ? ' allin' : ''), { sub: c > f.stack ? `needs ${chips(c)}` : all ? `all in, ${chips(c)}` : `bet ${chips(c)}`, sound: 'tick', off: c > f.stack, why: tooDear })); }
  tutor();
}
const tooDear = () => `That takes {h:${chips(G.raiseCost(run, f.h.stage))}} and you have {h:${f.stack}}. Check now, a later raise costs less`;
function charmsState() { for (const e of q.charms.children) e.classList.toggle('webbed', !!(f.h && f.h.stage !== 'end' && f.h.webbed && +e.dataset.uid === f.h.webbed)); }
function keys() {
  UI.keys = { Space: () => { if (busy) { UI.rush = 4; return; } deal(); }, Enter: deal, ArrowUp: () => { if (betting()) stake('ante', 1, 1); }, ArrowDown: () => { if (betting()) stake('ante', -1, 1); }, R: () => { if (busy) return; if (G.canRaise(run)) raise(); else if (G.canAct(run) && f.stack < G.raiseCost(run, f.h.stage)) { sound('nope'); note(tooDear(), 3000); } }, C: () => { if (!busy && G.canCheck(run)) check(); else if (!busy && G.canFold(run)) act(() => G.fold(run)); }, F: () => { if (!busy && G.canFold(run)) act(() => G.fold(run)); }, B: () => { if (!busy) burn(); }, D: () => UI.deckView(run), H: () => UI.runInfo(run), K: () => UI.perks(run), P: () => UI.rules(run) };
  for (let i = 1; i <= 4; i++) UI.keys[i] = () => { const c = inPlace('hole')[i - 1]; if (c) tapCard(c); };
}
function tapCard(c) {
  if (busy) { UI.rush = 4; return; }
  if (arming != null && c.place === 'hole') { const i = arming; arming = null; box.classList.remove('arming'); sel.clear(); act(() => G.trick(run, i, [{ place: 'hole', i: c.i }])); return; }
  const h = f.h; if (!h) return;
  if (h.dark && c.place === 'hole') { act(() => G.peekHole(run)); return; }
  if (!G.canAct(run) || !(c.place === 'hole' || G.burnable(run, { place: c.place, i: c.i }) && c.place === 'board' && !c.el.classList.contains('preview'))) { if (c.up && (c.d.b || c.d.x)) { UI.tipOpen(c.el) ? UI.untip() : UI.tip(c.el, cardTip(c.d), true); } return; }
  const k = c.place + c.i; if (sel.has(k)) { sel.delete(k); sound('drop'); } else { if (sel.size >= RR.TUNE.burnMax) { const o = sel.values().next().value; sel.delete(o); for (const x of cards.values()) if (x.place + x.i === o) seat(x); } sel.add(k); sound('select'); }
  label(c); seat(c); if (c.up && (c.d.b || c.d.x) && sel.has(k)) UI.tip(c.el, Object.assign(cardTip(c.d), { fade: 2600 })); else UI.untip(); controls();
}

/* ---------- playing ---------- */
/* run an engine action, save, then play its events */
async function act(fn) {
  if (busy || dead) return; UI.untip(); arming = null; box.classList.remove('arming');
  const ev = fn(); UI.saveRun(); await play(ev || []);
}
async function play(ev) {
  busy = true; settled = false; bite = null; UI.rush = 1; q.bets.classList.remove('open'); controls(); step = 0; combo = { id: 0, n: 0 };
  for (const [i, e] of ev.entries()) { if (dead) return; rest = ev.slice(i + 1); try { if (EV[e.t]) await EV[e.t](e); } catch (err) { root.console.error('event', e.t, err); } if (e.t === 'settle' && !dead) { settled = true; lay(); q.bets.classList.toggle('open', betting()); await nextPic(); } }
  if (dead) return; UI.rush = 1; UI.checkUnlocks(run);
  if (f.over || run.phase !== 'table') { busy = false; finish(); return; }
  sync(false, true); await nextPic(); if (dead) return; busy = false; preview(); controls(); if (ev.some(e => e.t === 'settle')) news();
}
/* bets that changed by themselves always say why */
function news() {
  const h = f.h, t = []; if (!h || !G.betting(run)) return; const low = G.minAnte(run);
  if (f.hand === G.time(run)) t.push('Overtime: a hand costs a fee now, {h:1 chip} more each time');
  if (run.ante > h.ante) t.push(`The lowest Ante here is {h:${low}} now`); else if (run.ante < h.ante) t.push(`Your Ante is down to {h:${run.ante}}, the most your chips can carry`); else if (G.sideTotal(run) < h.riding) t.push('Side bets came down, to keep the {r:1X} raise');
  if (t.length) note(t.slice(0, 2).join('. '), 4200);
}
function deal() { if (busy || !betting()) return; sel.clear(); say(''); tag(''); for (const c of cards.values()) c.best = false; if (cards.size) { sweep(Array.from(cards.values())); sound('card'); } q.score.classList.remove('live', 'fatal'); box.classList.remove('won', 'lost'); act(() => G.deal(run)).then(() => { }); }
function check() { sel.clear(); act(() => G.check(run)); }
function raise() { sel.clear(); say(''); act(() => G.raise(run)); }
function burn() { if (!sel.size) { sound('nope'); note('Tap one of your cards first'); inPlace('hole').forEach(c => UI.kick(c.el, 'wig')); return; } if (!G.canBurn(run)) { sound('nope'); note('No burns left at this table'); return; } const p = picks(); sel.clear(); act(() => G.burn(run, p)); }
function chooser() {
  const h = f.h, row = h.choose.options.map((id, k) => { const c = G.card(run, id), b = el('button.pickcard', [UI.card(c, 8.6), c.b ? UI.buffList(c) : null], { 'aria-label': UI.cardLabel(c) }); b.addEventListener('click', () => { sound('press'); M.close(); act(() => G.choose(run, k)); }); return b; });
  /* a card with many buffs lists their names only, so three cards always fit */
  const M = UI.modal('Pick your card', el('div.pickrow' + (h.choose.options.some(id => RR.buffsOn(G.card(run, id)).length > 2) ? '.brief' : ''), row), { fixed: true, cls: 'thin' });
}
/* the table is over: collect, or go home */
async function finish() {
  if (f.over === 'bust') { G.cashOut(run); UI.saveRun(); UI.screens.cash(run); }
  else if (run.phase === 'over') UI.screens.over(run);
  else UI.resume(run);
}

/* ---------- helpers for scoring ---------- */
let potential = 1;
const beat = () => Math.max(75, 330 * Math.pow(0.93, step));
const charmEl = uid => UI.$(`[data-uid="${uid}"]`, q.charms);
function heatUp(P, M, R) { const need = Math.max(1, view.bank), k = P * M * (R || potential || 1) / need; hot = k >= 1 ? 1 : Math.min(0.62, k * 0.62); A.heat = Math.max(A.heat, Math.min(1, k)); q.score.classList.toggle('fatal', k >= 1); if (k >= 1 && !q.fatalSaid) { q.fatalSaid = 1; FX.pulse(0.6); sound('sparkle'); } }
/* where a scoring event comes from, and the little jump it makes */
function source(e) {
  let a = null;
  if (e.card != null) { const c = cards.get(e.card); if (c) { c.vy -= 330; c.vr += (Math.random() - 0.5) * 130; c.vs += 1.5; c.wake = 1; a = c.el; } }
  if (e.uid) { const c = charmEl(e.uid); if (c) { UI.kick(c, 'jig'); sound('charm'); if (!a) a = c; } }
  return a || q.score;
}
const BFX = UI.BFX;
/* a buff goes off. From the third in a row on the same card it turns into a combo */
function buffFx(e, el0) {
  const c = e.buff && cards.get(e.card), b = c && BFX[e.buff]; if (!b) return; const p = at(el0); FX.burst(b[0], p.x, p.y, { n: b[2], up: b[3], w: p.w * 0.8, h: p.h * 0.8 }); if (b[1]) sound(b[1]); UI.kick(c.el, 'proc'); FX.pulse(0.12);
  if (combo.id !== e.card) combo = { id: e.card, n: 0, word: combo.word }; const n = ++combo.n; if (n < 3) return;
  FX.ring(p.x, p.y, RR.GLOW[e.buff], { r: 46 + n * 14 }); FX.shake(Math.min(0.5, 0.1 + n * 0.04)); FX.burst('star', p.x, p.y, { n: 6 + n * 3, v: 90 + n * 10 }); sound('sparkle'); if (combo.word) combo.word.remove(); combo.word = UI.pop(p.x, p.top + p.h * 0.92, `${n} buffs!`, 'gold combo', 800); /* one word that counts up */
}
async function score(e, cell, html, cls, snd) {
  const s = source(e); buffFx(e, s);
  sheet(e.P, e.M); heatUp(e.P, e.M); popAt(s, html, cls, e.t === 'x' ? 1050 : 850, s.classList.contains('charm') ? 0.1 : 0); UI.kick(cell, e.t === 'x' ? 'slam' : 'bump'); sound(snd, { n: step }); if (e.t === 'x') { FX.shake(0.22); FX.pulse(0.25); const p = at(cell); FX.burst('spark', p.x, p.y, { n: 12, up: 40 }); }
  step++; await wait(beat() * (e.t === 'x' ? 1.45 : 1));
}
/* how many of the dealer's possible cards would beat you */
function danger(known, mine) {
  const used = new Set(f.h.hole.concat(f.h.board, known)), b = f.h.board.map(id => G.anyCard(run, id)).filter(c => c && !RR.lv(c, 'ghost')), k = known.map(id => G.anyCard(run, id)).filter(c => c && !RR.lv(c, 'ghost')).concat(f.h.extra.map(id => G.anyCard(run, id)).filter(Boolean)); let bad = 0, n = 0;
  for (const c of run.deck) { if (used.has(c.id)) continue; const h = k.concat(RR.lv(c, 'ghost') ? [] : [c], b), y = RR.handKey(h, h.length, RR.NOMODS); n++; if (y > mine) bad++; } return { bad, n, p: n ? bad / n : 0 };
}
function highlight(ids, on) { for (const c of cards.values()) { c.best = on && ids.has(c.id); c.el.classList.toggle('dim', on && !ids.has(c.id)); c.el.classList.toggle('best', c.best); seat(c); } }

/* ---------- one handler per event ---------- */
const EV = {
  /* the bets are in: from here on they belong to this hand */
  async bets(e) { laid = false; view.stack = e.now; put('ante', e.ante); put('blind', e.blind); put('play', 0); for (const id of RR.SIDE_IDS) put(id, e.side[id]); potLabel(); for (const k in q.circ) if (q.circ[k].v) UI.kick(q.circ[k].el, 'bump'); sound('chip', { n: 2 }); paintStack(); await wait(110); },
  async shuffle() { sound('shuffle'); UI.kick(q.shoe, 'jig'); popAt(q.shoe, 'Shuffle', 'plain'); await wait(420); },
  async web(e) { const c = charmEl(e.uid); charmsState(); sound('web'); if (c) { UI.kick(c, 'jig'); const p = at(c); FX.burst('dot', p.x, p.y, { n: 14, c: ['#ffffff', '#c9c4da'], g: 40 }); popAt(c, D.final ? 'Swatted' : 'Webbed', 'plain'); } await wait(420); },
  async stink(e) { sound('stink'); const p = at(face.el); FX.burst('gas', p.x, p.y + p.h * 0.2, { n: 26, v: 60, g: -40, life: 1.3, w: 60 }); banner(`${RR.SUIT_NAMES[e.s]} stink`, 'gas', `${RR.SUITS[e.s]} cards score nothing this hand`); box.dataset.stink = e.s; await wait(900); },
  async chaos(e) { sound('reroll'); banner('New rules', 'alert', `Raises: {r:${e.sizes.pre}X} · {r:${e.sizes.flop}X} · {r:${e.sizes.river}X}`); await wait(900); },
  async deal(e) {
    const from = spot(q.shoe); q.fatalSaid = 0; setSlots('hole', e.hole.length); setSlots('dealer', e.dealer.length); measure(); delete box.dataset.stink; if (f.h.stink >= 0) box.dataset.stink = f.h.stink; q.name.textContent = 'Dealing'; sheetClear();
    for (let i = 0; i < Math.max(e.hole.length, e.dealer.length); i++) { if (e.hole[i] != null) { const c = make(e.hole[i], 'hole', i, false, from); if (RR.lv(c.d, 'magnet')) UI.kick(c.el, 'proc'); sound('card', { pan: -0.1 }); await wait(95); } if (e.dealer[i] != null) { make(e.dealer[i], 'dealer', i, false, from); sound('card', { pan: 0.3 }); await wait(80); } }
    await wait(150);
    for (const c of inPlace('hole')) if (!e.dark && !(e.hideHole && c.i === 1)) { turn(c, true); await wait(110); }
    for (const id of e.seen) { const c = cards.get(id); if (c) { turn(c, true); await wait(90); } }
    if (e.dark) note('Face down. Raise unseen for 8X, or peek'); await wait(170); preview(); UI.$('b', q.shoe).textContent = f.shoe.length;
  },
  async peeked() { for (const c of inPlace('hole')) if (!c.up && !(f.h.hideHole && c.i === 1)) { turn(c, true); await wait(150); } await wait(120); preview(); },
  async side(e) {
    const c = q.circ[e.id]; if (!c) return; const p = at(c.el), pot = e.id === 'jackpot', big = pot || e.rate >= 20; c.el.classList.add('win'); sound(big ? 'jackpot' : 'side'); FX.burst('chip', p.x, p.y, { n: Math.min(40, 8 + e.win), up: 120, v: 90 }); FX.burst('star', p.x, p.y, { n: 12, v: 80 }); FX.ring(p.x, p.y, '#ffd23f'); FX.pulse(0.3); if (big) { FX.shake(0.4); banner(pot ? 'Jackpot' : e.name, 'gold', `${RR.SIDES[e.id].name} pays {h:${chips(e.win)}}`, 1700); }
    paidWords.forEach(away); paidWords = [popAt(c.el, `+${RR.fmt(e.win)}`, 'chips big', 1400), UI.pop(p.x, p.top - p.h * 0.75, pot ? `${e.rate} of the pot` : `${esc(e.name)}, ${RR.oddsText(e.rate)}`, 'plain', 1400)]; await wait(big ? 820 : 400); FX.fly('chip', p, at(q.stack), { n: Math.min(14, e.win), done: i => { if (i % 2 === 0) sound('chip', { n: i / 2 }); } }); await wait(340); view.stack = e.now; paintStack(); UI.kick(q.stack, 'gain'); put(e.id, 0); potLabel(); c.el.classList.remove('win');
  },
  async sidelost(e) {
    const c = q.circ[e.id]; if (!c) return; const p = at(c.el), dog = e.back && charmWith('comp'); if (e.back) FX.fly('chip', p, at(q.stack), { n: Math.min(5, e.back) }); if (e.back < e.stake) FX.fly('chip', p, at(face.el), { n: Math.min(5, e.stake - e.back), d: 0.3 }); put(e.id, 0); UI.kick(c.el, 'lost'); sound(e.back ? 'chip' : 'drop');
    if (e.back) { popAt(c.el, `${e.back} back`, 'plain', 1200); if (dog) UI.kick(dog, 'jig'); view.stack = e.now; paintStack(); } await wait(e.back ? 260 : 110);
  },
  /* lost: the dealer already had these chips */
  async sideback(e) { const c = q.circ[e.id]; if (!c) return; FX.fly('chip', at(e.lost ? face.el : c.el), at(q.stack), { n: Math.min(6, e.v) }); popAt(c.el, `${e.v} back`, 'plain', 1200); put(e.id, 0); potLabel(); sound('chip', { n: 1 }); view.stack = e.now; paintStack(); await wait(220); },
  async charm(e) { const c = charmEl(e.uid); if (!c) return; UI.kick(c, 'jig'); sound('charm'); popAt(c, esc(e.say), 'plain'); refreshBadge(e.uid); await wait(230); },
  async check() { sound('thud'); await wait(120); },
  async board(e) {
    const from = spot(q.shoe), river = e.from >= 3, drawn = e.ids.map((id, k) => { let c = cards.get(id); if (c) { c.el.classList.remove('preview'); c.i = e.from + k; seat(c); } return c; });
    for (let k = 0; k < e.ids.length; k++) if (!drawn[k]) { drawn[k] = make(e.ids[k], 'board', e.from + k, false, from); sound('card'); await wait(75); }
    await wait(130);
    for (let k = 0; k < drawn.length; k++) {
      const c = drawn[k]; if (e.hide && k === 0) continue; if (c.up) continue;
      if (river && f.h.raise && k === drawn.length - 1) { const s = drawSweat(c); if (s) { note(s, 1500); c.el.classList.add('sweat'); sound('roll', { d: 0.75 / UI.meta.speed }); await wait(760); c.el.classList.remove('sweat'); } }
      turn(c, true); await wait(river ? 210 : 130); preview();
    }
    await wait(130);
  },
  async unhide(e) { const c = inPlace(e.place)[e.i]; if (c && !c.up) { turn(c, true); await wait(260); preview(); } },
  async swapdealer(e) { const c = cards.get(e.old); say(pickOne(['Whoops. This one\'s better.', 'Watch the other paw.', 'Did I drop that?'])); if (c) { sweep([c]); sound('card'); } await wait(180); make(e.now, 'dealer', e.i, false, spot(face.el)); if (e.seen) { await wait(180); turn(cards.get(e.now), true); } await wait(320); },
  async burnstart(e) { view.burns = e.left; paintNumbers(); UI.kick(q.burns, 'bump'); sound('match'); await wait(140); },
  async burn(e) {
    const c = cards.get(e.old);
    if (c) { cards.delete(e.old); const p = at(c.el); FX.burst('ember', p.x, p.y + p.h * 0.3, { n: 26, up: 130, w: p.w, life: 0.9, g: -10 }); const src = c.px; dissolve(c, src); if (e.dug) { await wait(260); const x = make(e.old, 'dealer', f.h.dealer.length + dugIndex(e.old), true, spot(c.el)); void x; setSlots('dealer', f.h.dealer.length + f.h.extra.length); measure(); inPlace('dealer').forEach(k => seat(k)); popAt(face.el, 'Mine!', 'plain'); sound('crunch'); } }
    await wait(330); const n = make(e.now, e.place, e.i, false, spot(q.shoe)); sound('card'); await wait(210); if (!e.hidden) turn(n, true); await wait(210); preview(); UI.$('b', q.shoe).textContent = f.shoe.length;
  },
  async buffed(e) { const c = cards.get(e.id); if (!c) return; c.d = Object.assign({}, c.d, { b: Object.assign({}, c.d.b, { [e.b]: e.l }) }); draw(c); UI.kick(c.el, 'proc'); const p = at(c.el), b = BFX[e.b] || ['star', 'sparkle', 16, 60]; FX.burst(b[0], p.x, p.y, { n: 22, up: b[3], w: p.w, h: p.h }); FX.ring(p.x, p.y, '#ffffff'); sound('levelup'); popAt(c.el, RR.BUFFS[e.b].name + (e.l > 1 ? ' level ' + e.l : ''), 'gold', 1300); await wait(560); },
  /* the hand is over before the whole board was out, but side bets still ride on it */
  async runout() { A.heat = 0; if (f.h.result === 'fold') { sound('fold'); inPlace('hole').forEach(c => c.el.classList.add('dim')); } banner('Side bets', 'plain', 'The rest of the board comes out for them', 1300); await wait(700); },
  async fold(e) {
    A.heat = 0; if (!e.early) { sound('fold'); inPlace('hole').forEach(c => c.el.classList.add('dim')); } await wait(200);
    /* turn the dealer's cards over anyway: was it a good fold? */
    for (const c of inPlace('dealer')) { const s = e.suit >= 0 && c.d.s !== e.suit; if (s) c.d = Object.assign({}, c.d, { s: e.suit }); if (!c.up) { turn(c, true); await wait(110); } else if (s) draw(c); }
    if (e.me) { const x = e.me, y = e.him; tag(esc(T.describe(y))); banner(x > y ? 'You were ahead' : 'Good fold', x > y ? 'bad' : 'plain', x > y ? `${T.describe(x)} beats ${T.describe(y)}` : `${D.name} had ${T.describe(y)}`, 1500); if (x > y) face.set('happy', 14); } else banner('Fold', 'plain'); await wait(620);
  },
  async chips(e) {
    if (e.card != null || e.uid) { view.stack = e.now; const s = source(e); buffFx(e, s); popAt(s, '+' + chips(e.v), 'chips'); FX.fly('chip', at(s), at(q.stack), { n: Math.min(8, e.v) }); paintStack(); step++; await wait(beat()); return; }
    const over = e.why === 'Overtime', p = at(q.stack); view.stack = e.now;
    if (over) { /* the stack you saw while betting was already without it */ const first = f.hand === G.time(run) + 1; FX.fly('chip', p, at(face.el), { n: Math.min(6, -e.v) }); sound('losechip'); popAt(q.stack, `−${-e.v}`, 'loss', 1100); if (first) banner('Overtime', 'alert', 'A fee for every hand, {h:1 chip} more each time', 1500); else UI.pop(p.x, p.top - 26, 'Overtime', 'plain', 1100); await wait(first ? 900 : 380); return; }
    if (e.v < 0) { FX.fly('chip', p, at(face.el), { n: Math.min(6, -e.v) }); sound('losechip'); FX.hurt(0.2); } else { FX.fly('chip', at(face.el), p, { n: Math.min(8, e.v) }); sound('chips'); }
    popAt(q.stack, `${e.v > 0 ? '+' : '−'}${Math.abs(e.v)}`, e.v < 0 ? 'loss' : 'chips', 1300); if (e.why) UI.pop(p.x, p.top - 26, esc(e.why), 'plain', 1300); paintStack(); UI.kick(q.stack, 'bump'); await wait(e.v < 0 ? 420 : 320);
  },
  /* The hand is over: the chips on each circle come home or go to the dealer, and you can see which */
  async settle(e) {
    const s = at(q.stack), d = at(face.el), lose = e.how === 'lose' || e.how === 'fold', loss = e.gone + e.more, main = ['ante', 'blind', 'play'].filter(k => q.circ[k].v), gone = main.filter(k => !e.back[k]), back = main.filter(k => e.back[k]);
    for (const k of gone) FX.fly('chip', at(q.circ[k].el), d, { n: Math.min(7, q.circ[k].v), d: 0.34 });
    if (loss) { sound('losechip'); FX.hurt(Math.min(0.6, 0.12 + loss / f.stackMax)); FX.shake(Math.min(0.5, 0.1 + loss * 0.02)); popAt(q.stack, `−${RR.fmt(loss)}`, 'loss', 1300); if (e.more) UI.pop(s.x, s.top - 26, `${e.more} extra`, 'plain', 1300); }
    if (lose) { const dog = back.indexOf('blind') >= 0 && charmWith('guide'), towel = back.length === 3 && charmWith('towel'); if (towel) { popAt(towel, 'No chips lost', 'plain', 1300, 0.5); UI.kick(towel, 'jig'); } else { if (back.indexOf('ante') >= 0) popAt(q.circ.ante.el, 'Ante back', 'plain', 1300); if (dog) { popAt(dog, 'Good dog', 'plain', 1300, 0.5); UI.kick(dog, 'jig'); } } }
    if (e.saved) { const k = e.how === 'lose' && !(f.hand === 1 && G.mods(run).early) && charmWith('insured'); if (k) UI.kick(k, 'jig'); popAt(k || q.stack, `${chips(e.saved)} back`, 'chips', 1300, k ? 0.5 : 0.6); FX.fly('chip', d, s, { n: Math.min(6, e.saved), d: 0.5 }); }
    for (const k of back) FX.fly('chip', at(q.circ[k].el), s, { n: Math.min(7, q.circ[k].v), d: 0.34 }); if (back.length) sound('chip', { n: 3 });
    if (e.won) { FX.fly('chip', d, s, { n: Math.min(10, e.won), d: 0.46 }); popAt(q.circ.ante.el, `Ante +${RR.fmt(e.won)}`, 'chips', 1300); }
    for (const k of main) { put(k, 0); if (gone.indexOf(k) >= 0) UI.kick(q.circ[k].el, 'lost'); } blindReady(0); await wait(e.won ? 420 : 340); view.stack = e.now; paintStack(); if (e.won || back.length) { sound('chips'); UI.kick(q.stack, 'gain'); } else UI.kick(q.stack, 'bump'); await wait(lose ? 420 : 320);
  },
  async heal(e) { face.set('happy', 16); setBank(e.bank); popAt(q.bank, '+' + RR.fmt(e.v), 'heal', 1100); sound('levelup'); await wait(480); },
  async saved(e) { view.stack = e.now - e.v; paintNumbers(); sound('heart'); await wait(480); view.stack = e.now; paintNumbers(); const c = e.uid && charmEl(e.uid); if (c) UI.kick(c, 'jig'); sound('unlock'); banner('A chip and a chair', 'gold', `Back in it with {h:${e.now} chips}`, 1800); const p = at(q.stack); FX.burst('star', p.x, p.y, { n: 30, v: 120 }); FX.burst('chip', p.x, p.y, { n: 14, up: 120 }); await wait(1100); },
  async raise(e) {
    const p = at(q.circ.play.el), n = e.v; view.stack = e.now; sound('raise', { n }); FX.shake(0.24 + Math.min(0.4, n * 0.05)); FX.pulse(0.35 + Math.min(0.5, n * 0.08)); A.heat = Math.min(1, 0.25 + n * 0.12);
    FX.fly('chip', at(q.stack), p, { n: Math.min(14, 2 + e.cost), d: 0.28, gap: 0.02 }); put('play', e.cost); paintStack(); UI.kick(q.circ.play.el, 'slam'); setChips(n * f.h.ante); UI.kick(q.rz.parentNode, 'slam'); FX.ring(p.x, p.y, '#ff8f3a', { r: 90 });
    banner(e.allin ? 'All in' : `Raise ${n}X`, 'raise' + (n >= 4 ? ' big' : ''), e.allin ? `${n}X with your last {h:${chips(e.cost)}}` : `{h:${chips(e.cost)}} on Play`, 900); if (Math.random() < 0.5 || n >= 6) say(pickOne(D.raise)); await wait(e.allin ? 850 : 520);
  },
  async show(e) {
    const h = f.h, mineIds = h.hole.concat(h.board), mods = G.handMods(G.mods(run)), mc = mineIds.map(id => G.anyCard(run, id)), mineKey = RR.handKey(mc, mc.length, mods), hidden = inPlace('dealer').filter(c => !c.up), kn = inPlace('dealer').filter(c => c.up && e.dealer.indexOf(c.id) >= 0).map(c => c.id);
    inPlace('dealer').forEach(c => { c.z = 1.16; c.k = 0; seat(c); }); await wait(120);
    for (let i = 0; i < hidden.length; i++) {
      const c = hidden[i], last = i === hidden.length - 1;
      if (last && !e.spike) { const d = danger(kn, mineKey); if (d.p > 0.03 && d.p < 0.97) { const long = d.p > 0.1 && d.p < 0.9; note(d.p < 0.5 ? `${d.bad} of ${d.n} cards beat you` : `${d.n - d.bad} of ${d.n} cards save you`, 1700); c.el.classList.add('sweat'); A.hush(0.35); sound('heart'); await wait(long ? 640 : 380); if (long) { sound('heart'); await wait(620); } c.el.classList.remove('sweat'); A.hush(1); } }
      if (h.mineCat != null) c.d = Object.assign({}, G.anyCard(run, c.id)); if (e.suit >= 0) c.d.s = e.suit; turn(c, true); kn.push(c.id); await wait(last ? 260 : 220);
    }
    if (e.suit >= 0) for (const c of inPlace('dealer')) if (c.d.s !== e.suit) { c.d.s = e.suit; draw(c); }
    const hc = e.hisBest.map(id => G.anyCard(run, id)).filter(Boolean).map(c => e.suit >= 0 && e.dealer.indexOf(c.id) >= 0 ? Object.assign({}, c, { s: e.suit }) : c), theirName = hc.length >= 5 ? T.describe(RR.handKey(hc.map(c => RR.lv(c, 'wild') ? Object.assign({}, c, { b: null }) : c), hc.length, RR.NOMODS)) : RR.HANDS[e.his]; EV.theirs = theirName; EV.mine = T.describe(mineKey); q.name.textContent = EV.mine;
    tag(esc(theirName) + (e.qualifies ? '' : '<small>doesn\'t qualify</small>'), e.cmp < 0); await wait(300);
  },
  async twice(e) { banner('Run it twice', 'gold', 'New river cards'); sound('sparkle'); const p = charmOf('twice'); if (p) UI.kick(p, 'jig'); await wait(520); const old = e.old.map(id => cards.get(id)).filter(Boolean); sweep(old); sound('card'); await wait(260); for (let k = 0; k < e.ids.length; k++) { const c = make(e.ids[k], 'board', 3 + k, false, spot(q.shoe)); sound('card'); await wait(240); if (k) { c.el.classList.add('sweat'); sound('heart'); await wait(560); c.el.classList.remove('sweat'); } turn(c, true); await wait(240); preview(); } },
  async push() { banner('Push', 'plain', 'A tie. Your chips come back'); sound('push'); await wait(800); },
  async lose(e) {
    A.heat = 0; box.classList.add('lost'); face.set('happy', 26); say(pickOne(D.win)); const same = EV.theirs === EV.mine; banner(`${short()} wins`, 'bad', same ? 'Outkicked. Same hand, better side cards' : `${EV.theirs} beats ${EV.mine}`, 1500); sound(f.h.ante + f.h.blind + f.h.play >= 5 ? 'lose' : 'fold'); highlight(new Set(inPlace('dealer').map(c => c.id).concat(f.h.board)), true); await wait(820);
  },
  async win(e) { box.classList.add('won'); face.set('hurt', 9); banner('You win', 'good', EV.theirs === EV.mine ? 'Better side cards' : `${EV.mine} beats ${EV.theirs}`, 1050); sound('win'); FX.pulse(0.35); await wait(560); },
  async base(e) {
    potential = (f.h.raise + G.blindPay(run, e.cat)) * f.h.ante; q.score.classList.add('live'); q.name.textContent = RR.HANDS[e.cat]; q.lvl.textContent = 'Level ' + e.level; sheet(e.P, e.M, f.h.raise * f.h.ante); UI.kick(q.pot.parentNode, 'slam'); UI.kick(q.mult.parentNode, 'slam'); UI.kick(q.name, 'slam'); q.total.textContent = '…'; heatUp(e.P, e.M); sound('reveal', { n: Math.min(3, Math.floor(e.cat / 3)) });
    if (e.cat >= H.STR) { const p = at(q.score); FX.burst('confetti', p.x, p.y, { n: 30 + e.cat * 4, up: 170, v: 120, w: p.w }); FX.shake(0.2 + e.cat * 0.04); FX.pulse(0.5); banner(RR.HANDS[e.cat], 'gold', '', 1100); await wait(420); } step = 0; await wait(430);
  },
  pot: e => score(e, q.pot.parentNode, '+' + RR.fmt(e.v), 'pot', 'pot'), mult: e => score(e, q.mult.parentNode, '+' + RR.fmt(e.v), 'mult', 'mult'), x: e => score(e, q.mult.parentNode, '×' + RR.fmt(e.v), 'x', 'x'),
  async say(e) { const s = source(e); popAt(s, esc(e.text), 'plain'); await wait(beat() * 0.8); },
  async snuff(e) { const s = source(e), c = cards.get(e.card), p = at(s); sound('zap'); FX.fly('spark', p, at(face.el), { n: 8 }); popAt(s, 'Shine stolen', 'plain'); if (c) c.el.classList.add('dim'); await wait(360); },
  async again(e) { const s = source(e), k = e.by != null && charmEl(e.by); if (k) UI.kick(k, 'jig'); if (combo.word) away(combo.word); combo.id = 0; popAt(s, 'Again!', 'gold', 700, 0.5); sound('boing'); FX.ring(at(s).x, at(s).y, '#b9a2f2', { r: 46 }); await wait(beat() * 0.55); },
  async money(e) {
    const v = e.v, inHand = e.card != null || e.uid; let s = e.src === 'ante' ? q.circ.ante.el : e.src === 'stake' ? q.bets : q.score; if (inHand) { s = source(e); buffFx(e, s); }
    if (v < 0) { FX.fly('coin', at(q.purse), at(face.el), { n: Math.min(6, -v) }); sound('losechip'); popAt(q.purse, '−' + RR.fmt(-v) + g('cheddar'), 'loss', 1100, 1); await wait(380); setMoney(e.now); return; }
    popAt(s, `+${RR.fmt(v)}${g('cheddar')}`, 'money', 1000); FX.fly('coin', at(s), at(q.purse), { n: Math.min(10, v), done: i => { if (i < 5) sound('money', { n: 1 }); } }); if (inHand) step++; await wait(inHand ? beat() * 1.1 : 240); setMoney(e.now);
  },
  async raisex(e) { const n = Math.min(14, e.v); setChips(e.v); UI.kick(q.rz.parentNode, 'slam'); sound('stamp', { n }); FX.shake(0.24 + Math.min(0.3, n * 0.03)); FX.pulse(0.4); const p = at(q.rz); FX.burst('spark', p.x, p.y, { n: 10 + n * 3, v: 90 }); popAt(q.rz, '×' + RR.fmt(e.v), 'raise', 900); heatUp(e.P, e.M, e.v); await wait(440); },
  /* a charm sweetens the Blind before it pays */
  async blindup(e) { const s = source(e); popAt(s, `Blind +${RR.fmt(e.v)} to 1`, 'raise', 1100); sound('sparkle'); UI.kick(q.circ.blind.el, 'proc'); q.circ.blind.el.classList.add('ready'); const p = at(s); FX.burst('star', p.x, p.y, { n: 18, v: 90 }); step++; await wait(beat() * 1.5); },
  /* the Blind pays: chips jump from its circle into the Chips box */
  async blind(e) {
    const c = q.circ.blind, p = at(c.el), z = q.rz.parentNode, odds = e.v / f.h.ante, big = odds >= 10, huge = odds >= 50, from = e.R - e.v; for (const u of e.uids) { const k = charmEl(u); if (k) UI.kick(k, 'jig'); } if (e.uids.length) { sound('charm'); await wait(140); }
    c.el.classList.add('win'); sound(big ? 'jackpot' : 'side'); FX.burst('chip', p.x, p.y, { n: Math.min(44, 8 + Math.round(e.v)), up: 120, v: 90 }); FX.burst('star', p.x, p.y, { n: 14, v: 90 }); FX.ring(p.x, p.y, '#7fe6d6', { r: big ? 150 : 90 }); FX.pulse(big ? 0.9 : 0.4);
    popAt(c.el, `+${RR.fmt(e.v)}`, 'raise', 1300); if (big) { FX.shake(huge ? 0.9 : 0.5); banner(`Blind +${RR.fmt(e.v)}`, 'gold' + (huge ? ' huge' : ''), huge ? 'The House will want a word' : 'The big one', huge ? 1900 : 1500); } await wait(huge ? 1050 : big ? 760 : 420);
    FX.fly('chip', p, at(z), { n: Math.min(16, 4 + Math.round(e.v)), d: 0.26, gap: 0.02 }); await wait(280); const N = big ? 14 : 5; for (let i = 1; i <= N; i++) { const u = i / N; setChips(i === N ? e.R : Math.floor(from + (e.R - from) * u * u)); sound('count', { n: i * 1.6 }); await wait(26); }
    UI.kick(z, 'slam'); sound('stamp', { n: Math.min(12, e.R) }); FX.shake(0.26 + Math.min(0.5, odds * 0.05)); const t = at(z); FX.burst('spark', t.x, t.y, { n: 14 + Math.min(40, Math.round(e.v * 2)), v: 110 }); heatUp(e.P, e.M, e.R); await wait(big ? 520 : 360); c.el.classList.remove('win');
  },
  async times(e) { popAt(q.total, (e.v ? '×' + e.v + ' ' : '') + esc(e.why), e.v > 1 ? 'x' : 'loss', 1500); UI.kick(q.total.parentNode, 'bump'); sound(e.v > 1 ? 'x' : 'thud', { n: 4 }); await wait(640); },
  async total(e) {
    const N = Math.max(7, Math.min(20, Math.round(5 + Math.log10(e.v + 10) * 2.6))); for (let i = 1; i <= N; i++) { const u = i / N; count(q.total, Math.floor(e.v * u * u * (3 - 2 * u))); sound('count', { n: i * 1.4 }); await wait(30); } count(q.total, e.v); UI.kick(q.total.parentNode, 'slam'); const p = at(q.total), t = at(face.el), k = Math.min(1, (e.need - e.bank) / e.max), kill = e.bank <= 0; FX.burst('spark', p.x, p.y, { n: 16, v: 90 }); await wait(170);
    FX.fly('spark', p, { x: t.x, y: t.y + t.h * 0.1 }, { n: 8 + Math.round(k * 12), max: 22, d: 0.26, gap: 0.012, w: 40 }); await wait(290);
    sound('hit', { k }); face.set('hurt', 10 + Math.round(k * 14)); UI.kick(face.el, 'ouch'); FX.shake(0.32 + k * 0.6); FX.pulse(0.3 + k * 0.8); FX.burst('chip', t.x, t.y, { n: 10 + Math.round(k * 34), up: 130, v: 110 + k * 90 }); FX.ring(t.x, t.y, '#fff6c9', { r: 60 + k * 90 }); UI.pop(t.x, t.top + t.h * 0.35, '-' + RR.fmt(e.v), 'dmg', 1300); setBank(e.bank);
    if (UI.meta.best.score > 0 && e.v > UI.meta.best.score && !run.record) { run.record = 1; UI.toast(`<b>New best hit</b><span>${RR.fmt(e.v)}, up from ${RR.fmt(UI.meta.best.score)}</span>`, UI.icon('trophy', '', 4), 'gold'); sound('unlock'); }
    if (!kill) { if (Math.random() < 0.5 || k > 0.4) say(pickOne(D.lose)); hot = 0; await wait(620); return; }
    /* that was the last one. A beat to see the number, then he goes, and your chips come home while the pieces still fly. Only the croc gets a last bite first, while the chips are on their way */
    const meal = rest.find(x => x.t === 'eat'); hot = 1; hush(); A.hush(0.15); await wait(meal ? 160 : 400); if (!dead) { if (meal) bite = EV.eat(meal); else { blow(); await wait(320); } } hot = 0;
  },
  async shatter(e) { const c = cards.get(e.id); if (!c) return; const r = c.el.getBoundingClientRect(); FX.shatter(c.px, r, { n: 8, v: 64, up: 26, g: 200, life: 0.8 }); FX.burst('shard', r.left + r.width / 2, r.top + r.height / 2, { n: 26, v: 130, up: 50 }); sound('glass'); FX.shake(0.25); popAt(c.el, 'Shattered', 'loss', 1200); drop(c); await wait(560); },
  async eat(e) { if (bite) { const b = bite; bite = null; return b; } const c = cards.get(e.id); if (!c) return; say('Mmm. ' + RR.RANK_NAMES[c.d.r] + ' of ' + RR.SUIT_NAMES[c.d.s] + '.'); const p = spot(face.el); c.el.style.zIndex = 90; c.tx = p.x; c.ty = p.y + 20; c.ts = 0.6; c.tr = 30; c.wake = 1; await wait(380); face.talk = 9; for (let i = 1; i < 4; i++) { sound('crunch'); c.fx = RR.bitePx(RR.cardPx(c.d, 0), i + 1); draw(c); await wait(150); } drop(c); await wait(f.over === 'bust' ? 90 : 260); },
  async life(e) {
    if (!gone) blow(); await dust; if (dead) return; gone = false; const p = at(face.el);
    view.max = e.bank; view.bank = 0; face.el.style.opacity = 1; face.set('happy', 16); UI.kick(face.el, 'enter'); FX.burst('hex', p.x, p.y, { n: 40, v: 130 }); sound('curse'); banner(['', 'Eighth life', 'Last life'][e.life], 'bad', e.text, 2300); UI.$('.rule', q.who).innerHTML = rich(e.text); UI.$('span', q.bank).textContent = bankName(); await wait(700); setBank(e.bank); view.stack = e.stack; view.burns = e.burns; paintNumbers(); popAt(q.stack, '+10 chips', 'chips', 1500); sound('chips'); A.hush(1); await wait(1200); say(e.life === 2 ? 'This is the good one. I\'ve been saving it.' : 'That tickled.', true);
  },
  async bust() { if (!gone) blow(); await dust; A.hush(1); },
  async ruin() { A.play(null); sound('ruin'); FX.hurt(0.8); FX.theme('lose'); face.set('happy', 60); banner('Out of chips', 'bad huge', f.stack ? `{h:${chips(f.stack)}} left, and a hand takes {h:${G.perAnte(run)}}` : `${D.name} takes the table`, 2800); for (const c of cards.values()) { c.ty += 40 + Math.random() * 60; c.tr += (Math.random() - 0.5) * 60; c.wake = 1; c.el.classList.add('dim'); } await wait(2100); },
  /* tricks */
  async nope(e) { sound('nope'); note(e.text); },
  async trick(e) { const b = el('div.showtrick', [UI.tile(e.id, 't', 10), el('b', RR.TRICKS[e.id].name)]); box.append(b); sound('open'); sound('sparkle'); const p = at(b); FX.burst('star', p.x, p.y, { n: 18, v: 90 }); await wait(620); b.remove(); UI.trickRow(q.tricks, run, { use: useTrick, why: i => G.trickOk(run, i, picks()), locked: () => busy }); },
  async seen(e) { for (const id of e.ids) { const c = cards.get(id); if (c && !c.up) { turn(c, true); await wait(160); } } await wait(200); },
  async morph(e) { const c = cards.get(e.id); if (!c) return; c.d = Object.assign({}, G.anyCard(run, e.id)); const p = at(c.el); turnTo(c); FX.burst('star', p.x, p.y, { n: 18, v: 70, w: p.w, h: p.h }); sound('levelup'); await wait(420); preview(); },
  async switch(e) { const a = cards.get(e.mine), b = cards.get(e.theirs); if (!a || !b) { sync(); return; } a.place = 'dealer'; a.i = e.k; b.place = 'hole'; b.i = e.i; seat(a); seat(b); sound('card'); await wait(320); turn(b, true); await wait(320); preview(); },
  async choose() { await wait(100); },
  async chosen(e) { const c = cards.get(e.old); if (c) sweep([c]); await wait(160); const n = make(e.now, 'hole', e.i, false, spot(q.shoe)); sound('card'); await wait(220); if (!e.hidden) turn(n, true); await wait(260); preview(); },
  async misdeal() { banner('Misdeal', 'plain', 'Every chip comes back'); sweep(Array.from(cards.values())); sound('shuffle'); await wait(700); },
  async reboard(e) { sweep(e.old.map(id => cards.get(id)).filter(Boolean)); sound('shuffle'); await wait(320); for (let k = 0; k < e.ids.length; k++) { make(e.ids[k], 'board', k, false, spot(q.shoe)); sound('card'); await wait(70); } await wait(130); for (const id of e.ids) { turn(cards.get(id), true); await wait(110); } await wait(160); preview(); },
  async next(e) { for (let k = 0; k < e.ids.length; k++) { const c = make(e.ids[k], 'board', e.from + k, true, spot(q.tricks)); c.el.classList.add('preview'); sound('ghost'); await wait(170); } await wait(260); },
  async shred(e) { const c = cards.get(e.old); if (c) { const r = c.el.getBoundingClientRect(); FX.shatter(c.px, r, { n: 8, v: 16, up: -4, g: 190, life: 0.62 }); drop(c); sound('rip'); } await wait(420); const n = make(e.now, 'hole', e.i, false, spot(q.shoe)); sound('card'); await wait(210); if (!e.hidden) turn(n, true); await wait(240); preview(); },
  async burns(e) { view.burns = e.now; paintNumbers(); UI.kick(q.burns, 'bump'); popAt(q.burns, '+' + e.v, 'gold'); sound('match'); await wait(320); },
  async redealer(e) { sweep(inPlace('dealer')); sound('card'); say(pickOne(['Huh? Where?', 'Made you look? Made me look.', 'What was that?'])); await wait(360); setSlots('dealer', e.ids.length + f.h.extra.length); measure(); for (let i = 0; i < e.ids.length; i++) { make(e.ids[i], 'dealer', i, false, spot(q.shoe)); sound('card'); await wait(100); } for (const id of e.seen) { turn(cards.get(id), true); await wait(110); } await wait(160); },
  async spiked() { face.set('happy', 18); say('Mm. Tastes like... table.'); sound('boing'); const p = at(face.el); FX.burst('heart', p.x, p.y, { n: 12, up: 60, g: -20 }); await wait(500); },
  async doubled() { banner('Double or nothing', 'raise', 'Win or lose, it counts twice'); sound('x', { n: 6 }); await wait(700); },
  async pennied() { sound('money', { n: 4 }); inPlace('hole').concat(inPlace('board')).forEach(c => UI.kick(c.el, 'proc')); await wait(420); },
  async skim(e) { const t = at(face.el); FX.fly('chip', at(q.bank), { x: t.x, y: root.innerHeight + 20 }, { n: 12 }); setBank(e.bank); UI.pop(t.x, t.top + t.h * 0.4, '-' + RR.fmt(e.v), 'dmg', 1200); sound('sell'); face.set('hurt', 9); await wait(560); }
};
/* the dealer falls apart. dust runs until there has been enough time to enjoy it. A cat with lives to spare only comes undone */
function blow() {
  const r = face.el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; gone = true; hush();
  if (f.over !== 'bust') { sound('hiss'); FX.shatter(face.px(), r, { v: 42, up: 12, g: 40, life: 1.1 }); face.el.style.opacity = 0; FX.hurt(0.5); FX.shake(0.7); dust = wait(850); return; }
  sound('boom'); sound('bust'); sound('shower'); FX.shatter(face.px(), r, { v: 74, life: 1.05 }); face.el.style.opacity = 0; FX.shake(1); FX.pulse(1.1); FX.ring(x, y, '#ffffff', { r: r.width * 0.75, life: 0.5 }); FX.ring(x, y, '#ffd23f', { r: r.width * 1.1, life: 0.65, delay: 0.07 });
  FX.burst('coin', x, y, { n: 34, v: 150, up: 190, g: 330, life: 1.7, w: r.width * 0.4 }); FX.burst('confetti', x, y, { n: 50, v: 210, up: 110, g: 90, life: 1.5, w: r.width * 0.3 }); banner('Busted', 'gold huge', f.overkill ? 'Overkill' : D.name + ' is out', 9000); dust = wait(1200);
}
const short = () => D.name.replace(/^The /, '');
const sheetClear = () => { q.pot.textContent = q.mult.textContent = q.total.textContent = '–'; setChips(0); blindReady(0); q.lvl.textContent = ''; };
const dugIndex = id => Math.max(0, f.h.extra.indexOf(id));
const charmOf = id => { const c = run.charms.find(x => x.id === id); return c && charmEl(c.uid); };
const charmWith = mod => { const c = run.charms.find(x => (RR.CHARMS[x.id].mod || {})[mod]); return c && charmEl(c.uid); };
const refreshBadge = uid => { const c = run.charms.find(x => x.uid === uid), e = charmEl(uid); if (c && e) { const b = UI.$('.badge', e); if (b) b.textContent = UI.charmValue(run, c) || ''; } };
function turnTo(c) { c.flip = 0; c.next = c.up; c.wake = 1; }
/* is there a card left that makes a big hand? then make them wait for it */
function drawSweat(c) {
  const vis = inPlace('hole').concat(inPlace('board')).filter(x => x !== c && x.up).map(x => x.d); if (vis.length < 6) return ''; const mods = G.handMods(G.mods(run)), nowCat = RR.keyCat(RR.handKey(vis, vis.length, mods)), used = new Set(vis.map(x => x.id)); if (nowCat >= H.FULL) return ''; const outs = {}; let n = 0;
  for (const x of run.deck) if (!used.has(x.id)) { const k = RR.keyCat(RR.handKey(vis.concat([x]), vis.length + 1, mods)); if (k > nowCat && k >= H.STR) { outs[k] = (outs[k] || 0) + 1; n++; } } if (n < 4) return ''; const best = Object.keys(outs).sort((a, b) => outs[b] - outs[a])[0]; return `${n} cards make ${best >= H.FULL ? 'a ' : 'the '}${RR.HANDS[best]}`;
}
/* a card burning up in place */
function dissolve(c, src) { let k = 0; c.fire.hidden = true; c.el.classList.remove('many'); const stop = FX.each(dt => { k += dt * 2.1 * Math.min(2, UI.meta.speed); if (k >= 1 || dead) { stop(); c.el.remove(); return; } UI.paint(c.cv, RR.burnPx(src, k), c.k || 3); }); c.el.style.pointerEvents = 'none'; }

/* ---------- Finn teaches the first table ---------- */
function tutor() {
  if (!run.tutorial || UI.meta.hints.done || f.d !== 'fish' || busy) return; const h = f.h, K = UI.meta.hints, once = (k, t) => { if (K[k]) return false; K[k] = 1; UI.saveMeta(); say(t, true); return true; };
  if (h && h.stage === 'pre') { if (f.hand === 1) once('pre', 'Like your two cards? Raise now, for four times your Ante. Not sure? Check, and see the flop for free.'); else once('pre2', 'You only raise once a hand. Early raises hit harder, but they put more chips on the line.') || once('burn', 'Hate a card? Tap it, then burn it for a new one. You get three burns a table.'); }
  else if (h && h.stage === 'flop') once('flop', 'Raising now is {r:2X} your Ante. Wait for the last two cards and it\'s only {r:1X}. The win chance is bottom right.');
  else if (h && h.stage === 'river') once('river', 'Last call! Raise {r:1X}, you always have the chips for that. Or fold and lose just the Ante and the {b:Blind}.');
}
const afterHandTips = () => { const K = UI.meta.hints; if (!run.tutorial || K.done || f.d !== 'fish' || !f.h) return; if (f.h.result === 'win' && !K.won) { K.won = 1; say('Ow! {p:Pot} times {m:Mult} times the chips you raised came off my bankroll. A bigger Ante hits harder!', true); } else if (f.hand >= 2 && !K.blind) { K.blind = 1; say('Win with a Straight or better and the {b:Blind} pays too. A Full House adds three chips to the hit for each one on it. Ouch.', true); UI.kick(q.circ.blind.el, 'look'); } else if (f.hand >= 3 && !K.sides) { K.sides = 1; say('Those circles? Side bets. Trips pays on three of a kind, even if you lose or fold. Any amount you like. The Rules button up top has every payout.', true); UI.kick(q.bets, 'look'); } else if (G.timeLeft(run) === 1 && !K.clock) { K.clock = 1; say(`Last regular hand! After hand ${G.time(run)} it's overtime, and each hand costs a fee: 1 chip, then 2, then 3.`, true); } UI.saveMeta(); };
/* how betting works, once, for everybody */
const TOUCH = root.matchMedia && !root.matchMedia('(hover: hover)').matches;
const firstBet = () => { const K = UI.meta.hints; if (K.bets) return; K.bets = 1; UI.saveMeta(); root.setTimeout(() => { if (!dead && !busy && betting()) { note(TOUCH ? 'Tap a circle to add chips. Press and hold to take them back' : 'Click a circle to add chips, right click to take them back', 6500); UI.kick(q.circ.ante.el, 'look'); UI.kick(q.circ.blind.el, 'look'); } }, 1500); };
const _controls = controls; controls = function () { _controls(); if (!dead && !busy && betting()) { firstBet(); afterHandTips(); } };
doc.addEventListener('pointerdown', e => { if (!dead && busy && box && box.contains(e.target) && !e.target.closest('.top, .bubble, .talks .face')) UI.rush = 3.2; });
T.state = () => ({ run, f, busy, dead, cards, sel, view, q, laid, held }); T.act = act; T.do = { deal, check, raise, burn, tapCard, useTrick, stake, clear, fold: () => act(() => G.fold(run)) }; T.note = note;
})(typeof window !== 'undefined' ? window : globalThis);
