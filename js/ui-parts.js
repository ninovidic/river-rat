/* River Rat - pieces shared by several screens: the top bar, charm and trick racks, offers,
   and the dialogs for hands, deck, perks, side bets, settings and rules. */
(function (root) {
'use strict';
const RR = root.RR, { G, FX, Audio: A, UI, H } = RR, { el, g, rich, sound, at, esc, btn } = UI, doc = root.document;
const wait = ms => UI.wait(ms);

/* particles and sounds that belong to each card buff: [particle, sound, how many, how far up] */
UI.BFX = { hot: ['ember', 'hot', 16, 110], loaded: ['chip', 'chips', 10, 60], gilded: ['coin', '', 5, 70], lucky: ['star', 'sparkle', 14, 60], echo: ['star', 'boing', 10, 40], ghost: ['ice', 'ghost', 12, 40], magnet: ['spark', 'zap', 12, 20], sticky: ['goo', 'boing', 12, 40], wild: ['confetti', 'sparkle', 18, 70], glass: ['shard', '', 10, 50], cursed: ['hex', 'curse', 18, 60] };
/* what a card's buffs do, one line each: gem, name, level, effect */
UI.buffList = c => { const on = RR.buffsOn(c); return el('ul.buffs' + (on.length > 5 ? '.many' : ''), on.map(b => `<li><i class="gem" style="--g:var(--gem-${b})"></i><b style="--c:${RR.GLOW[b]}">${RR.BUFFS[b].name}</b>${UI.pips(c.b[b])}<span>${rich(RR.BUFFS[b].text(c.b[b]))}</span></li>`).join('')); };
UI.pips = l => l > 1 ? `<i class="pips" role="img" aria-label="level ${l}">${'<i></i>'.repeat(l)}</i>` : '';

/* ---------- top bar ---------- */
UI.where = run => {
  if (run.phase === 'start') return 'New run';
  const boss = run.table === 2;
  return `${run.floor > 4 ? 'Endless ' + (run.floor + 1) : 'Floor ' + (run.floor + 1)} · ${boss ? 'Boss' : 'Table ' + (run.table + 1)}`;
};
UI.topbar = run => {
  const num = el('b'), purse = el('div.purse', [el('i.g.g-cheddar'), num], { role: 'img' }), show = v => { const x = RR.short(v); num.textContent = x; purse.dataset.n = x.length; purse.setAttribute('aria-label', RR.fmt(v) + ' cheddar'); };
  const [floor, seat] = UI.where(run).split(' · '), tool = (id, name, aria, fn) => el('button.tool', g(id) + `<span>${name}</span>`, { 'aria-label': aria, onclick: () => { sound('press'); fn(run); } });
  const perks = tool('star', 'Perks', 'Your perks', UI.perks), t = el('header.top', [purse, el('div.where', `<span>${floor}</span>` + (seat ? `<i> · </i><span>${seat}</span>` : ''), { 'data-long': floor.length > 8 ? 1 : null }),
    tool('rules', 'Rules', 'Payouts and rules', UI.rules), tool('sheet', 'Hands', 'Hands and deck', UI.runInfo), perks, tool('menu', 'Menu', 'Menu', UI.gameMenu)]);
  let shown = run.cheddar; t.purse = purse; t.perks = perks;
  show(shown); t.set = (v, anim) => { if (v === shown) return; if (anim) UI.kick(purse, v > shown ? 'gain' : 'drain'); shown = v; show(v); };
  return t;
};

/* ---------- charms and tricks ---------- */
/* the square an icon sits on tells what it is, everywhere: amber for charms, blue for tricks ('t'), pink for perks ('p'), green for level-ups ('s').
   The colours are in the stylesheet */
UI.tile = (id, kind, rems) => { const e = el('span.sq.' + ({ t: 'sqt', p: 'sqp', s: 'sqs' }[kind] || 'sqc'), UI.icon(id, kind, rems * 0.86)); e.style.width = e.style.height = rems + 'rem'; return e; };
const charmN = (run, c) => { const d = RR.CHARMS[c.id]; return d.calc ? d.calc(run) : c.n; };
UI.charmValue = (run, c) => { const v = charmN(run, c); return v == null ? '' : (/\{x:×N/.test(RR.CHARMS[c.id].text) ? '×' : '+') + RR.fmt(v); };
UI.charmRow = (box, run, o) => {
  o = o || {}; const n = G.slots(run), locked = () => o.locked && o.locked(); box.textContent = ''; box.classList.add('rack');
  const changed = () => { UI.untip(); (o.onChange || (() => UI.charmRow(box, run, o)))(); };
  run.charms.forEach((c, i) => {
    const d = RR.CHARMS[c.id], v = UI.charmValue(run, c), e = el('button.charm.r' + d.rar, [UI.icon(c.id, '', 4.6), v ? el('b.badge', v) : null], { 'data-uid': c.uid, 'aria-label': `${d.name}. ${UI.plain(d.text, charmN(run, c))}` });
    UI.hint(e, pin => {
      const next = run.charms[i + 1], copy = d.copy ? (next ? `Copying ${RR.CHARMS[next.id].name}` : 'Nothing to its right yet') : '';
      const acts = !pin || locked() ? null : [[`Sell for ${G.sellPrice(c)}${g('cheddar')}`, () => { const p = at(e); G.sellCharm(run, c.uid); sound('sell'); FX.burst('coin', p.x, p.y, { n: 8, up: 90 }); changed(); }, 'small gold']];
      if (acts && i > 0) acts.push([g('left'), () => { G.moveCharm(run, c.uid, i - 1); sound('drop'); changed(); }, 'small grey', { aria: 'Move left' }]);
      if (acts && i < run.charms.length - 1) acts.push([g('right'), () => { G.moveCharm(run, c.uid, i + 1); sound('drop'); changed(); }, 'small grey', { aria: 'Move right' }]);
      return { title: d.name, rar: d.rar, kind: 'c', text: d.text, n: charmN(run, c), note: copy || (o.webbed === c.uid ? 'Out of action this hand' : ''), acts };
    });
    drag(e, box, run, c, i, locked, changed); box.append(e);
  });
  slots(box, run.charms.length, n); if (!run.charms.length && !o.quiet) box.append(el('span.hint', 'Charms go here'));
};
/* free slots, plus one square with a number that stands for all of them where there is no room */
function slots(box, have, n) {
  box._have = have; box._free = Math.max(0, n - have);
  for (let i = have; i < n; i++) box.append(el('i.hollow', null, { 'aria-hidden': 'true' }));
  if (box._free > 1) { const m = el('i.hollow.more', `${box._free}<small>free</small>`); m.hidden = true; box.append(m); }
  fitRow(box.parentNode);
}
/* charms and tricks share one line. When it gets crowded the squares shrink a little, then the free slots become one,
   then the charms tuck under each other like a hand of cards */
function fitRow(w) {
  if (!w || !w._row || !w.clientWidth) return;
  const [a, b] = w._row, rem = parseFloat(root.getComputedStyle(doc.documentElement).fontSize), W = w.clientWidth / rem - .05, big = parseFloat(root.getComputedStyle(w).getPropertyValue('--tw')), least = big * .8;
  const count = (x, few) => x._have + (few ? Math.min(1, x._free) : x._free), pads = (n, m) => .8 + Math.max(0, n - 1) * .4 + Math.max(0, m - 1) * .3;
  const fit = few => { const n = count(a, few), m = count(b, few); return Math.min(big, (W - pads(n, m)) / Math.max(1, n + m)); };
  const few = fit(false) < least, t = Math.max(least, fit(few)), n = count(a, few), m = count(b, few), room = W - pads(1, m) - m * t, gap = n > 1 ? Math.min(.4, (room - t) / (n - 1) - t) : .4;
  for (const x of [a, b]) for (const h of UI.$$('.hollow', x)) h.hidden = h.classList.contains('more') ? !few : few && x._free > 1;
  w.style.setProperty('--tile', t.toFixed(3) + 'rem'); a.style.setProperty('--tuck', gap.toFixed(3) + 'rem'); a.classList.toggle('over', gap < 0); a.classList.toggle('few', few);
}
const rows = root.ResizeObserver ? new root.ResizeObserver(l => l.forEach(r => fitRow(r.target))) : null;
UI.row = (a, b) => { const w = el('div.racks', [a, b]); w._row = [a, b]; if (rows) rows.observe(w); return w; };
/* drag a charm to a new place in the row: order matters, they fire left to right */
function drag(e, box, run, c, i, locked, changed) {
  e.addEventListener('pointerdown', ev => {
    if (ev.button || locked()) return; const x0 = ev.clientX, y0 = ev.clientY; let on = false;
    const mv = m => { const dx = m.clientX - x0, dy = m.clientY - y0; if (!on && Math.hypot(dx, dy) > 10) { on = true; UI.untip(); e.classList.add('drag'); sound('select'); } if (on) e.style.transform = `translate(${dx}px,${dy}px) scale(1.12)`; };
    const up = m => {
      root.removeEventListener('pointermove', mv); root.removeEventListener('pointerup', up); root.removeEventListener('pointercancel', up); if (!on) return;
      e._dragged = true; root.setTimeout(() => { e._dragged = false; }, 60); e.classList.remove('drag'); e.style.transform = ''; if (m.type === 'pointercancel') return;
      const to = UI.$$('.charm', box).filter(k => k !== e && at(k).x < m.clientX).length; if (to !== i) { G.moveCharm(run, c.uid, to); sound('drop'); changed(); }
    };
    root.addEventListener('pointermove', mv); root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
  });
}
UI.trickRow = (box, run, o) => {
  o = o || {}; box.textContent = ''; box.classList.add('pocket'); const n = G.trickSlots(run), redo = o.onChange || (() => UI.trickRow(box, run, o));
  run.tricks.forEach((id, i) => {
    const d = RR.TRICKS[id], e = el('button.trick', UI.icon(id, 't', 4), { 'aria-label': `${d.name}. ${UI.plain(d.text)}` });
    UI.hint(e, pin => {
      const why = o.why ? o.why(i) : G.trickOk(run, i, []), ok = !why || why === 'Pick a hole card first', acts = pin && !(o.locked && o.locked()) ? [] : null;
      if (acts && ok && o.use) acts.push(['Use', () => o.use(i), 'small red']);
      if (acts) acts.push([`Sell for ${RR.TUNE.trickSale}${g('cheddar')}`, () => { G.sellTrick(run, i); sound('sell'); redo(); }, 'small grey']);
      return { title: d.name, tag: 'Trick, one use', kind: 't', text: d.text, note: ok || o.quiet ? '' : why, acts };
    });
    box.append(e);
  });
  slots(box, run.tricks.length, n); if (!run.tricks.length && !o.quiet) box.append(el('span.hint', 'Tricks'));
};
/* a trick used away from the table: what it pays flies from the row to the purse */
UI.useAway = (run, i, row, purse) => { for (const e of G.trick(run, i, [])) if (e.t === 'money') { sound('jackpot'); FX.fly('coin', at(row), at(purse), { n: Math.min(14, e.v) }); } else if (e.t === 'nope') UI.toast(esc(e.text)); };
/* both racks, for screens away from the table */
UI.racks = (run, top) => {
  const a = el('div'), b = el('div'), w = UI.row(a, b);
  const draw = () => { UI.charmRow(a, run, { onChange: again }); UI.trickRow(b, run, { onChange: again, use: i => { UI.useAway(run, i, b, top.purse); again(); } }); };
  const again = () => { UI.saveRun(); if (top) top.set(run.cheddar, true); draw(); if (w.changed) w.changed(); };
  w.draw = draw; draw(); return w;
};

/* ---------- offers: anything you can pick or buy ---------- */
UI.offerInfo = (run, o) => {
  switch (o.type) {
    case 'charm': { const d = RR.CHARMS[o.id]; return { title: d.name, rar: d.rar, kind: 'Charm', text: d.text, n: d.calc ? d.calc(run) : d.n, pic: [o.id, ''] }; }
    case 'trick': { const d = RR.TRICKS[o.id]; return { title: d.name, kind: 'Trick', text: d.text, note: 'One use', pic: [o.id, 't'] }; }
    case 'perk': { const d = RR.PERKS[o.id]; return { title: d.name, kind: 'Perk', text: d.text, note: 'Lasts the whole run', pic: [o.id, 'p'] }; }
    case 'sheet': { const P = RR.PAY[o.cat], n = o.n || 1, now = G.payFor(run, o.cat); return { title: P.sheet, kind: 'Level up', text: `${RR.HANDS[o.cat]} goes up ${n > 1 ? n + ' levels' : 'a level'}: {p:+${P.step[0] * n} Pot}, {m:+${P.step[1] * n} Mult}`, note: `Now ${now[0]} × ${now[1]}, level ${G.level(run, o.cat)}`, pic: ['sheet', 's'] }; }
    default: { const t = G.offerText(run, o); return { title: t.title, rar: o.rar, kind: 'Deck', text: t.text, note: t.note, cards: G.offerCards(run, o), cut: o.type === 'cut' }; }
  }
};
UI.fan = (cards, rems, cls) => { const n = cards.length; return el('div.fan' + (cls ? '.' + cls : ''), cards.map((c, i) => { const e = UI.card(c, rems); e.style.setProperty('--r', (i - (n - 1) / 2) * (n > 3 ? 9 : 11) + 'deg'); e.style.setProperty('--y', Math.abs(i - (n - 1) / 2) * 0.5 + 'rem'); e.style.zIndex = i; return e; }), { 'data-n': n }); };
UI.offerPic = (x, big, n) => x.cards ? UI.fan(x.cards, !big ? 5 : UI.side ? 5.2 : UI.wide ? 6.4 : x.cards.length > 3 || n > 3 ? 4.9 : 5.7, x.cut ? 'cut' : '') : UI.tile(x.pic[0], x.pic[1], big ? n > 3 && !UI.wide ? 6.8 : 8.6 : 6.6);
UI.offerBody = x => el('div.txt', `<h3>${rich(x.title)}</h3><div class="kind">${x.rar != null ? `<em class="rar r${x.rar}">${RR.RARITY[x.rar]}</em>` : ''}<em${{ Charm: ' class="kc"', Trick: ' class="kt"', Perk: ' class="kp"', 'Level up': ' class="ks"' }[x.kind] || ''}>${x.kind}</em></div><p>${rich(x.text, x.n)}</p>${x.note ? `<p class="note">${rich(x.note)}</p>` : ''}`);
/* leans towards the pointer like a card on a string */
UI.tilt = e => { e.addEventListener('pointermove', ev => { if (FX.calm || ev.pointerType !== 'mouse') return; const r = e.getBoundingClientRect(); e.style.setProperty('--ry', (0.5 - (ev.clientX - r.left) / r.width) * 14 + 'deg'); e.style.setProperty('--rx', ((ev.clientY - r.top) / r.height - 0.5) * 10 + 'deg'); }); e.addEventListener('pointerleave', () => { e.style.setProperty('--rx', '0deg'); e.style.setProperty('--ry', '0deg'); }); return e; };

/* a row of offers, pick one. o = {pick(i) -> '' or why not, done(i), confirm, skip:[label, fn], sell:{price(i), go(i)}}.
   With sell there is no skipping: the chosen one can be sold on the spot, or the most valuable one when nothing is chosen yet */
UI.choices = (run, list, o) => {
  let on = -1, busy = false; const tiles = list.map((x, i) => {
    const info = UI.offerInfo(run, x), fresh = x.id && UI.discover(x.type, x.id), e = UI.tilt(el('button.offer.f-' + ['common', 'uncommon', 'rare', 'legendary'][info.rar || 0] + '.wait', [el('div.pic', UI.offerPic(info, true, list.length)), UI.offerBody(info), fresh ? el('em.new', 'New') : null], { 'aria-pressed': 'false' }));
    e.addEventListener('click', () => { if (busy) return; if (on === i) { take(); return; } on = i; sound('select'); tiles.forEach((t, k) => { t.classList.toggle('on', k === i); t.setAttribute('aria-pressed', k === i); }); ok.removeAttribute('aria-disabled'); ok.classList.add('glow'); if (cash) cash.firstChild.innerHTML = price(); });
    return e;
  });
  const ok = btn(o.confirm || 'Take it', () => take(), 'go wide', { off: true, sound: 'tick', why: () => 'Tap a card to choose it' });
  const dear = () => on >= 0 ? on : list.reduce((b, x, i) => o.sell.price(i) > o.sell.price(b) ? i : b, 0), price = () => `Sell for ${o.sell.price(dear())}${g('cheddar')}`, cash = o.sell && btn(price(), () => sell(), 'gold', { sound: 'tick' });
  const foot = el('div.foot', [cash, o.skip ? btn(o.skip[0], () => { if (!busy) { busy = true; o.skip[1](); } }, 'grey', { sub: o.skip[2] }) : null, ok]);
  const box = el('div.offers', tiles, { 'data-n': list.length });
  async function take() {
    if (busy || on < 0) return; const x = list[on], e = tiles[on], ids = UI.changing(run, x), why = o.pick(on);
    if (why) { sound('nope'); UI.kick(e, 'no'); UI.tip(e, { text: why, fade: 2400 }); return; }
    busy = true; UI.untip(); const p = at(e); foot.classList.add('gone'); tiles.forEach((t, k) => { if (k !== on) t.classList.add('drop'); }); e.classList.add('taken'); sound('levelup'); FX.burst('star', p.x, p.y, { n: 26, v: 120, w: p.w * 0.7, h: p.h * 0.6 }); FX.ring(p.x, p.y, '#ffe27a', { r: 150 }); FX.pulse(0.6); FX.shake(0.15);
    await wait(420); if (ids) await UI.showChange(run, x, ids); o.done(on);
  }
  async function sell() {
    if (busy) return; const i = dear(), e = tiles[i], p = at(e), v = o.sell.go(i); if (!v) return;
    busy = true; UI.untip(); foot.classList.add('gone'); tiles.forEach((t, k) => { t.classList.add(k === i ? 'sold' : 'drop'); }); sound('sell'); sound('money', { n: Math.min(9, v) }); FX.burst('coin', p.x, p.y, { n: 8 + Math.min(24, v * 2), v: 130, up: 110, w: p.w * 0.5 }); FX.ring(p.x, p.y, '#ffd23f', { r: 120 });
    await wait(460); o.done(i);
  }
  /* deal them in, rarer ones louder */
  (async () => { await wait(260); for (let i = 0; i < tiles.length; i++) { const r = UI.offerInfo(run, list[i]).rar || 0, e = tiles[i]; if (!e.isConnected) return; e.classList.remove('wait'); e.classList.add('come'); sound('reveal', { n: r }); if (r >= 2) { const p = at(e); FX.burst(r > 2 ? 'coin' : 'star', p.x, p.y, { n: r > 2 ? 40 : 20, v: 150, w: p.w, h: p.h }); FX.ring(p.x, p.y, r > 2 ? '#ffd23f' : '#e48bff', { r: 160 }); FX.pulse(0.3 * r); if (r > 2) FX.shake(0.4); } await wait(170); } })();
  const keys = { Enter: take, Space: take, S: () => { if (cash) sell(); else if (o.skip && !busy) { busy = true; o.skip[1](); } } }; list.forEach((x, i) => { keys[i + 1] = () => { if (on !== i) tiles[i].click(); }; }); UI.keys = keys;
  return { box, foot, tiles };
};
/* cards a deck offer is about to touch, as they look now */
UI.changing = (run, o) => {
  if (o.type === 'add') return []; const list = o.type === 'cut' || o.type === 'promote' ? run.deck.filter(c => c.r === o.r) : G.touched(run, o);
  return list.length ? list.slice().sort((a, b) => RR.shine(b) - RR.shine(a) || b.r - a.r).slice(0, 13).map(c => Object.assign({}, c)) : null;
};
/* the payoff: watch your own cards turn into something better */
UI.showChange = async (run, o, was) => {
  const add = o.type === 'add', list = add ? run.deck.slice(-o.cards.length).map(c => Object.assign({}, c)) : was, n = list.length, size = n > 8 ? 6 : n > 4 ? 7.4 : 9.4;
  const pic = list.map(() => UI.cardBox(size)), cv = pic.map(x => x.el), slow = Math.min(150, 900 / n), info = UI.offerInfo(run, o), box = el('div.change', [el('h2', add ? 'Into the deck' : o.type === 'cut' ? 'Out of the deck' : rich(info.title)), el('div.row', cv)]); doc.body.append(box); let hurry = false; box.addEventListener('pointerdown', () => { hurry = true; });
  const w = ms => hurry ? Promise.resolve() : wait(ms), back = RR.backPx('drain'); list.forEach((c, i) => { cv[i].style.setProperty('--i', i); if (add) pic[i].px(back); else pic[i].show(c); });
  sound('shuffle'); await w(330);
  for (let i = 0; i < n; i++) {
    const p = at(cv[i]), now = add ? list[i] : G.card(run, list[i].id);
    if (!now) { const src = RR.cardPx(list[i], 0); let t = 0; const stop = FX.each(dt => { t += dt * 2.6; if (t >= 1) { stop(); cv[i].style.visibility = 'hidden'; return; } pic[i].px(RR.burnPx(src, t)); }); FX.burst('ember', p.x, p.y, { n: 16, up: 110, w: p.w, g: -10 }); sound('match'); await w(slow); continue; }
    /* every buff that is new or went up shows itself, on top of the ones the card already had */
    const c = Object.assign({}, now), fresh = RR.buffsOn(c).filter(b => add || RR.lv(c, b) > RR.lv(list[i], b)), many = RR.buffsOn(c).length, off = i; UI.kick(cv[i], 'flash'); pic[i].show(c, off); if (c.b) UI.live({ el: cv[i], draw: t => { if (UI.frameReady(c, t + off)) pic[i].show(c, t + off); } });
    for (const b of fresh.length ? fresh.map(x => UI.BFX[x]) : [['star', '', 12, 50]]) { FX.burst(b[0], p.x, p.y, { n: 12, up: b[3], w: p.w, h: p.h }); if (i === 0 && b[1]) sound(b[1]); }
    if (many > 1 && fresh.length) FX.ring(p.x, p.y, RR.GLOW[fresh[fresh.length - 1]], { r: 60 + many * 18 }); sound('mult', { n: i + many * 2 }); await w(slow);
  }
  FX.pulse(0.4); await w(620); box.classList.add('bye'); root.setTimeout(() => box.remove(), 180);
};

/* ---------- hands, deck, bets ---------- */
/* rows of [hand, payout, true when it pays less than usual] */
UI.pays = rows => el('table.pays', rows.map(r => `<tr${r[2] ? ' class="less"' : ''}><td>${r[0]}</td><td>${r[1]}</td></tr>`).join(''));
/* what the Blind pays, with this run's charms. Without a run: the casino's own table */
UI.blindRows = run => { const out = []; for (let c = 1; c < 13; c++) { if (c > 9 && !(run && run.played[c])) continue; const v = run ? G.blindPay(run, c) : RR.BLIND[c]; if (v) out.push([RR.HANDS[c], RR.fmt(v) + ' to 1']); } return out; };
UI.tabs = (list, at0) => {
  const body = el('div.tabbody'), bar = el('div.tabbar', list.map(([name, make], i) => el('button.tab', name, { role: 'tab', 'aria-selected': 'false', onclick: () => { sound('tick'); show(i); } })), { role: 'tablist' });
  const show = i => { Array.from(bar.children).forEach((b, k) => { b.setAttribute('aria-selected', k === i); }); body.textContent = ''; UI.untip(); const x = list[i][1](); body.append(...(Array.isArray(x) ? x : [x])); body.scrollTop = 0; };
  show(at0 || 0); return [bar, body];
};
const EXAMPLE = [[[14, 0], [11, 1], [8, 2], [6, 3], [3, 0]], [[9, 1], [9, 0], [13, 2], [7, 3], [4, 1]], [[12, 0], [12, 3], [5, 1], [5, 2], [14, 0]], [[8, 1], [8, 2], [8, 0], [13, 3], [2, 1]], [[9, 0], [8, 1], [7, 2], [6, 3], [5, 0]], [[13, 1], [10, 1], [7, 1], [5, 1], [2, 1]], [[11, 0], [11, 1], [11, 3], [4, 2], [4, 0]], [[6, 0], [6, 1], [6, 2], [6, 3], [14, 1]], [[9, 2], [8, 2], [7, 2], [6, 2], [5, 2]], [[14, 0], [13, 0], [12, 0], [11, 0], [10, 0]], [[7, 0], [7, 1], [7, 2], [7, 3], [7, 0]], [[12, 1], [12, 1], [12, 1], [3, 1], [3, 1]], [[14, 1], [14, 1], [14, 1], [14, 1], [14, 1]]];
const rare = (run, c) => c > 9 && !(run && (run.played[c] || (run.pay[c] || 1) > 1));
const handsTab = run => {
  const rows = []; for (let c = 12; c >= 0; c--) { if (rare(run, c)) continue; const [P, M] = G.payFor(run, c), l = G.level(run, c), B = G.blindPay(run, c); rows.push(el('div.hrow' + (l > 1 ? '.up' : ''), `<b>${RR.HANDS[c]}<em>Level ${l}</em></b><span class="tp">${RR.fmt(P)}</span><i>×</i><span class="tm">${RR.fmt(M)}</span><span class="tb">${B ? RR.fmt(B) + ':1' : ''}</span><small>${run.played[c] || 0}</small>`)); }
  return [el('div.hrow.head', '<b>Hand</b><span>Pot</span><i></i><span>Mult</span><span>Blind</span><small>Played</small>'), el('div.hands', rows)];
};
const deckTab = run => {
  const f = run.fight, playing = f && run.phase === 'table', h = playing && f.h && f.h.stage !== 'end' ? f.h : null, shoe = new Set(playing ? f.shoe.concat(h ? h.dealer.filter(id => h.seen.indexOf(id) < 0) : []) : run.deck.map(c => c.id)), buffed = run.deck.filter(c => c.b).length, many = run.deck.filter(c => RR.buffsOn(c).length > 1).length, out = [];
  out.push(el('p.lead', `${run.deck.length} cards, ${buffed} buffed${many ? `, ${many} more than once` : ''}.${playing ? ` ${shoe.size} still to come. Faded cards are out of the shoe.` : ''}`));
  for (let s = 0; s < 4; s++) out.push(el('div.suitrow', run.deck.filter(c => c.s === s).sort((a, b) => b.r - a.r || RR.shine(b) - RR.shine(a)).map(c => { const e = el(c.b || c.x ? 'button.dc' : 'span.dc', UI.card(c, 5, false, true)); e.classList.toggle('gone', !shoe.has(c.id)); if (c.b || c.x) UI.hint(e, () => UI.cardTip(c)); return e; }), { style: `--n:${run.deck.filter(c => c.s === s).length}` }));
  const by = {}; run.deck.forEach(c => { for (const b of RR.buffsOn(c)) { const k = b + ':' + c.b[b]; by[k] = (by[k] || 0) + 1; } }); const all = Object.keys(by).map(k => { const [b, l] = k.split(':'); return { b, l: +l, n: by[k] }; }).sort((x, y) => RR.BUFF_IDS.indexOf(x.b) - RR.BUFF_IDS.indexOf(y.b) || y.l - x.l);
  if (all.length) out.push(el('div.bufflist', all.map(x => `<div><b><i class="gem" style="--g:var(--gem-${x.b})"></i>${x.n} ${RR.BUFFS[x.b].name}${UI.pips(x.l)}</b><p>${rich(RR.BUFFS[x.b].text(x.l))}</p></div>`).join('')));
  return out;
};
/* every perk of this run */
const perksTab = run => {
  const have = RR.PERK_IDS.filter(id => run.perks[id]), n = have.reduce((a, id) => a + run.perks[id], 0);
  if (!n) return [el('div.empty', [UI.tile('match', 'p', 8), el('div', [el('h3', 'No perks yet'), el('p', 'Patch has one on the shelf in every shop. A perk works by itself and lasts the whole run.')])])];
  return [el('p.lead', `${n} perk${n > 1 ? 's' : ''}. They work by themselves and last the whole run.`), el('div.perks', have.map(id => { const P = RR.PERKS[id]; return el('div', [UI.tile(id, 'p', 6.4), el('div', `<h3>${P.name}${run.perks[id] > 1 ? `<em>×${run.perks[id]}</em>` : ''}</h3><p>${rich(P.text)}</p>`)]); }))];
};
UI.runInfo = (run, tab) => UI.modal('Your run', UI.tabs([['Hands', () => handsTab(run)], ['Deck', () => deckTab(run)], ['Perks', () => perksTab(run)]], tab || 0), { cls: 'tall' });
UI.deckView = run => UI.runInfo(run, 1);
UI.perks = run => UI.runInfo(run, 2);

/* ---------- settings ---------- */
UI.applySettings = () => {
  const m = UI.meta, q = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)'); FX.calm = m.calm == null ? !!(q && q.matches) : m.calm; doc.body.classList.toggle('calm', FX.calm); doc.body.classList.toggle('crt', !!m.crt && !FX.calm); A.volume(m.sfx, m.music); FX.bgDirty = true;
};
UI.settings = () => {
  const m = UI.meta, save = () => { UI.saveMeta(); UI.applySettings(); };
  const slide = (id, label, k) => { const i = el('input', null, { type: 'range', min: 0, max: 100, step: 5, value: Math.round(m[k] * 100), id }); i.addEventListener('input', () => { m[k] = i.value / 100; save(); }); i.addEventListener('change', () => sound('chip')); return el('label.set', [el('span', label), i], { for: id }); };
  const flip = (id, label, get, set) => { const i = el('button.flip', '<i></i>', { role: 'switch', 'aria-checked': !!get(), id, 'aria-label': label }); i.addEventListener('click', () => { const v = i.getAttribute('aria-checked') !== 'true'; i.setAttribute('aria-checked', v); set(v); save(); sound(v ? 'open' : 'close'); }); return el('div.set', [el('span', label), i]); };
  const sp = el('div.seg', [1, 2, 4].map(v => { const b = el('button', v + '×', { 'aria-pressed': m.speed === v }); b.addEventListener('click', () => { m.speed = v; Array.from(sp.children).forEach(c => c.setAttribute('aria-pressed', c === b)); save(); sound('tick'); }); return b; }), { role: 'group', 'aria-label': 'Game speed' });
  let sure = false; const wipe = btn('Erase all progress', (e, b) => { if (!sure) { sure = true; b.firstChild.textContent = 'Tap again to erase everything'; return; } b.firstChild.textContent = 'Erasing'; UI.erase(); }, 'small grey');
  return UI.modal('Settings', [el('div.set', [el('span', 'Game speed'), sp]), slide('set-sfx', 'Sound', 'sfx'), slide('set-music', 'Music', 'music'), flip('set-odds', 'Show win chance', () => m.odds, v => { m.odds = v; }), flip('set-crt', 'Screen lines', () => m.crt, v => { m.crt = v; }), flip('set-calm', 'Less motion', () => FX.calm, v => { m.calm = v; }), el('div.set.end', wipe), el('p.note', (UI.synced() ? 'Progress is saved privately with this page, so you can carry on from any device you are signed in on.' : 'Progress is kept in this browser.') + ' Lettering: Jersey 10 and Jersey 20 by Sarah Cadigan-Fried, SIL Open Font License.')], { cls: 'thin' });
};

/* ---------- payouts and rules: one dialog, with this run's numbers when there is a run ---------- */
const MANY = { Straight: 'Straights', Flush: 'Flushes' };
const paysTab = run => {
  const m = run ? G.mods(run) : {}, open = run ? run.open : { trips: 1, pockets: 1 }, odds = run ? G.sideOdds(run) : null, easy = run ? G.easing(run).map(id => RR.CHARMS[id]) : [];
  const line = (id, r, i) => { if (typeof r[1] !== 'number') return [r[0], r[1] + ' of the pot']; const v = odds ? odds[id][i] : r[1]; return [r[0], RR.oddsText(v), v < r[1]]; };
  /* the charms that make some of these hands easy, and what that does to them */
  const why = id => easy.filter(c => c.easy[id]).map(c => `<b>${c.name}:</b> ${c.easy[id].map(i => MANY[RR.SIDES[id].rows[i][0]]).join(' and ')} pay only 1 to 1`).join('. ');
  const box = (id, name, text, rows, off) => el('section' + (off ? '.off' : ''), [el('h3', `<i class="spot" data-id="${id}"></i>${name}${off ? '<em>Shop perk opens it</em>' : ''}`), el('p', rich(text)), why(id) ? el('p.easy', why(id)) : null, UI.pays(rows)]);
  const grid = el('div.paygrid', [
    box('ante', 'Ante and Play', 'Win and both come back. The dealer also pays your Ante, if they have a pair or better.', [['Ante', `${1 + (m.anteUp || 0)} to 1`], ['Play', 'multiplies the hit']]),
    box('blind', 'Blind', `Always as big as the Ante. Win with one of these and it adds its chips to the hit.${m.guide ? ' Your Guide Dog brings it back when you lose.' : ''}`, UI.blindRows(run)),
    ...RR.SIDE_IDS.map(id => { const S = RR.SIDES[id]; return box(id, S.name, S.blurb + (id === 'jackpot' && run ? ` {h:${run.jackpot} chips} in it now.` : ''), S.rows.map((r, i) => line(id, r, i)), !open[id]); })
  ]);
  return [el('p.lead', rich('Side bets are chips like any other bet, any amount you like. Hit one and it always pays, whether you win, lose or fold: the odds, plus the chips you bet.')), grid];
};
const ranksTab = run => {
  const rows = []; for (let c = 12; c >= 0; c--) { if (rare(run, c)) continue; const [P, M] = run ? G.payFor(run, c) : RR.PAY[c].base, S = RR.PAY[c].step; rows.push(el('div.rank', [el('div.mini', EXAMPLE[c].map(([r, s]) => UI.card({ r, s, b: null }, UI.wide && !UI.side ? 4.8 : 3.7))), el('div', `<b>${RR.HANDS[c]}</b><span><i class="tp">${RR.fmt(P)}</i> × <i class="tm">${RR.fmt(M)}</i></span><small>+${S[0]} and +${S[1]} a level</small>`)])); }
  return [el('p.lead', rich('Best hand first, with its {p:Pot} × {m:Mult}. The dealer needs a better one to beat you.')), el('div.ranks', rows, { style: `--rows:${Math.ceil(rows.length / 2)}` })];
};
/* every way to get cheddar, with this run's numbers. test/cheddar.js reads this list and plays each line of it to see that it pays exactly that */
const PAYERS = [['diamond'], ['hook'], ['tips'], ['shades'], ['wheel'], ['seven'], ['juice'], ['incinerator'], ['piggy'], ['bigcheese', 't'], ['bounty', 'p'], ['savings', 'p']];
const cheddarWays = run => {
  const T = RR.TUNE, m = run ? G.mods(run) : { interestCap: 0, interestX: 0 }, up = run && run.floor > 0 ? T.upstairs : 0, x = 1 + m.interestX, D = RR.DEALERS, B = RR.BUFFS;
  const list = (h, p, rows) => el('section.how', [el('h3', h), p ? el('p', rich(p)) : null, el('table.pays.ways', rows.map(([id, name, text, v]) => `<tr data-way="${id}"><td><b>${name}</b>${text ? ' ' + rich(text) : ''}</td><td>${typeof v === 'number' ? rich(`{c:${v}}`) : rich(v)}</td></tr>`).join(''))]);
  const lv = f => `{c:${f(1)}, ${f(2)}, ${f(3)}}`, def = { '': RR.CHARMS, t: RR.TRICKS, p: RR.PERKS }, kind = { '': 'kc', t: 'kt', p: 'kp' };
  return el('div.cheddar', [
    list('Cheddar after a table', `Bust a dealer and all of these add up.${up ? '' : ` From the second floor on, every dealer pays {c:${T.upstairs}} more.`}`, [
      ['bust0', 'First dealer of a floor', '', T.busted[0] + up], ['bust1', 'Second dealer', '', T.busted[1] + up], ['bust2', 'Boss', '', T.busted[2] + up],
      ['spare', 'Hands to spare:', 'each one left before overtime', T.spare],
      ['kept', 'Chips left:', `every ${T.kept} you still have of those you sat down with`, 1],
      ['won', 'Chips won:', `every ${T.won} on top of that, no limit`, 1],
      ['interest', 'Interest:', `every {c:${T.interest}} you already had, up to {c:${(T.interestMax + m.interestCap) * x}}`, x],
      ['overkill', 'Overkill:', "your last hit is at least twice what the dealer had left, and half the full bankroll or more", T.overkill],
      ['extra', 'Table bonus:', 'at tables that promise you extra', T.extra],
      ['noroom', 'No room for a trick:', 'the table leaves you one, but your slots are full', T.noRoom]]),
    list('Cheddar on the way', '', [
      ['gilded', 'Gilded cards', 'pay when they score in a hand you win. More with every level', lv(l => B.gilded.v(l))],
      ['lucky', 'Lucky cards', 'do too, but only {g:1 time in 10}', lv(l => [8, 14, 20][l - 1])],
      ['skip', 'Skip a draft', '', T.skip],
      ['charm', 'Sell a charm', '', 'half its price'], ['trick', 'Sell a trick', '', T.trickSale],
      ['pick', 'Sell the new one', 'straight out of a charm box or trick bag', `${T.resale} less than you paid`],
      ['start', 'A new run', run && RR.RATS[run.rat].cheddar ? `as ${RR.RATS[run.rat].name} starts with` : 'starts with', run && RR.RATS[run.rat].cheddar || T.cheddar]]),
    el('section.how.all', [el('h3', 'These pay you too'), el('div.legend', PAYERS.map(([id, k]) => el('div', [UI.tile(id, k || '', 4.4), el('p', `<b class="${kind[k || '']}">${def[k || ''][id].name}:</b> ${rich(def[k || ''][id].text)}`)], { 'data-way': id }))),
      el('p', rich(`Some dealers take it: every time you lose at showdown, ${D.pigeon.name} ${D.pigeon.kind} gets {c:${D.pigeon.rule.steal}} from you and ${D.shark.name} ${D.shark.kind} {c:${D.shark.rule.steal}}.`))])]);
};
const rulesTab = run => {
  const c = (r, s, b) => ({ r, s, b: b || null }), row = l => el('div.mini', l.map(x => UI.card(x, 5.4))), hot = l => el('div.mini.ablaze', l.map(x => UI.card(x, 5.4))), sec = (h, html, node) => el('section.how', [el('h3', h), el('p', rich(html)), node || null]), T = RR.TUNE;
  const m = run ? G.mods(run) : null, burns = T.burns + (m ? m.burns : 0), time = T.time + (m ? m.time : 0), least = run && run.phase === 'table' ? G.perAnte(run) : 3, legend = (pic, name, cls, text) => el('div', [pic, el('p', `<b class="${cls}">${name}</b> ${rich(text)}`)]);
  const keys = sec('Keys', ''); keys.lastChild.innerHTML = '<kbd>↑</kbd> <kbd>↓</kbd> change the Ante, <kbd>Space</kbd> deal or hurry, <kbd>1</kbd> <kbd>2</kbd> pick a card, <kbd>B</kbd> burn, <kbd>C</kbd> check or fold, <kbd>R</kbd> raise, <kbd>P</kbd> payouts and rules, <kbd>H</kbd> hands, <kbd>D</kbd> deck, <kbd>K</kbd> perks, <kbd>Esc</kbd> menu';
  return [el('div.rules', [
    sec('Empty the bankroll', `You sit down against one dealer at a time. Every hand you win takes a bite out of their bankroll. Empty it and you move up. If you can't pay for another hand, the run is over.`),
    sec('Place your bets', `Bet as many {h:chips} on the Ante as you like, and the {b:Blind} matches it by itself. The only limit: you always keep enough for a {r:1X} raise, so the smallest hand takes {h:${least} chips}. Click a circle to add chips, right click or press and hold to take them back. Your bets stay there for the next hand.`),
    sec('One hand', 'You get two cards, the dealer gets two, and five go on the table for everyone. Best five cards win. You raise once, in multiples of your Ante, and the earlier you do it the harder it hits:', el('div.steps', '<div><b>4X</b><span>Before the flop</span></div><div><b>2X</b><span>After three board cards</span></div><div><b>1X</b><span>After all five, or fold</span></div>')),
    sec('Short on chips', `With an Ante of 3, a {r:4X} raise costs {h:12 chips} and a {r:2X} raise {h:6}. If you don't have them, check. You'll always have the 3 for {r:1X}.`),
    sec('What a win is worth', '{p:Pot} × {m:Mult} × {h:Chips}. Your hand sets the first two, and better hands start higher. The chips are the ones you raised. The five cards you play add their value to the Pot: 2 to 10 as printed, faces 10, Aces 11.', row([c(13, 1), c(13, 3), c(8, 0), c(8, 2), c(14, 0)])),
    sec('The Blind', 'Win with a Straight or better and the {b:Blind} pays casino odds, straight onto those chips. A Full House pays 3 to 1, so an Ante of 5 adds {h:15 chips} to the hit.'),
    sec('What you win and lose', 'Win and all your chips come back, plus your Ante again from the dealer. Lose and the Ante, the {b:Blind} and your raise are gone. A dealer with less than a pair doesn\'t qualify: they don\'t pay your Ante, but they don\'t take it either. Folding costs the Ante and the {b:Blind}.'),
    sec('Table time', `Your stack refills at every new table, and each table gives you ${time} hands. After that it's overtime: a hand costs a fee of {h:1 chip}, then 2, then 3 and so on. Beat the dealer early and every hand to spare pays {c:${T.spare}}.`),
    sec('Buffed cards', 'A card can carry any number of buffs, and a new one never replaces an old one. The same buff again takes it up a level, three at most. The gems on a card show what is on it, and they all go off, even outside your best five.', hot([c(9, 1, { hot: 1 }), c(9, 0, { hot: 1, loaded: 1 }), c(12, 2, { gilded: 1, lucky: 2, echo: 1 }), c(14, 1, { hot: 3, loaded: 2, gilded: 1, glass: 1, wild: 1 })])),
    sec('Burns', `${['', 'Once', 'Twice', 'Three times', 'Four times', 'Five times', 'Six times'][burns] || burns + ' times'} a table you can burn up to two of your cards and draw new ones, any time before you raise.`),
    sec('Win chance', 'Your chance against every hand the dealer could hold, counted from the cards you have seen. You can hide it in Settings.'),
    sec('Side bets', 'Put chips on them before the deal, as many as you like. They pay on the cards alone: win, lose or fold, a side bet you hit is always paid. Some charms feed on them.'),
    sec('Cheddar', `Money for the shop. Every dealer you bust pays you some, and the chips you won come on top: {c:1} for every ${T.won}, with no limit. The full list is at the bottom of this page.`),
    sec('Charms, tricks, perks and level-ups', 'The square under each one tells you which it is.', el('div.legend', [legend(UI.tile('thumb', '', 5), 'Charms', 'kc', 'work on every hand you win, from left to right. Drag them to change the order: {m:+Mult} first, then {x:×Mult}'), legend(UI.tile('peek', 't', 5), 'Tricks', 'kt', 'work once, when you use them. Click one to see what it does.'), legend(UI.tile('match', 'p', 5), 'Perks', 'kp', 'work by themselves and last the whole run. The Perks button up top lists yours.'), legend(UI.tile('sheet', 's', 5), 'Level-ups', 'ks', 'make one kind of hand worth more, for the whole run. The Hands button shows every level.')])),
    sec('The climb', 'Every dealer you beat gives you a pick of three. Five floors, three tables each, and the third is always a boss with a nasty house rule. Toro the Bull and the top stake raise the lowest Ante as you play; nobody else does. The shop opens after the second table and after each boss. The House Cat waits in the penthouse.'),
    keys]), cheddarWays(run)];
};
/* the Rules button. Without a run: the casino's own numbers */
UI.rules = (run, tab) => UI.modal(run ? 'Payouts and rules' : 'How to play', UI.tabs([['Payouts', () => paysTab(run)], ['Hand ranks', () => ranksTab(run)], ['Rules', () => rulesTab(run)]], tab || 0), { cls: 'tall.book' });
UI.howTo = () => UI.rules(null, 2);

/* ---------- the menu during a run ---------- */
UI.gameMenu = run => {
  let sure = false, M; const b = (t, fn, cls) => btn(t, (e, x) => fn(x), 'wide ' + (cls || 'grey'));
  M = UI.modal('Paused', [el('div.menu', [b('Back to the game', () => M.close(), 'go'), b('Payouts and rules', () => UI.rules(run)), b('Hands and deck', () => UI.runInfo(run)), b('Settings', () => UI.settings()), b('Save and quit', () => { UI.saveRun(); UI.screens.title(); }), b('Give up this run', x => { if (!sure) { sure = true; x.firstChild.textContent = 'Tap again to give up'; x.classList.add('red'); return; } run.phase = 'over'; run.gaveUp = true; UI.saveRun(); UI.screens.over(run); })]), el('p.note', `${RR.RATS[run.rat].name}, ${RR.STAKES[run.stake].name}. Seed ${esc(run.seed)}`)], { cls: 'thin' });
};
})(typeof window !== 'undefined' ? window : globalThis);
