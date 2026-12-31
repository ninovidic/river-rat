/* River Rat - every screen that isn't the table: title, setup, choosing tables, cashing out,
   drafts, the shop, the end of a run and the collection. */
(function (root) {
'use strict';
const RR = root.RR, { G, FX, Audio: A, UI, H } = RR, { el, g, rich, sound, at, esc, btn } = UI, doc = root.document, S = UI.screens = {};
const wait = ms => UI.wait(ms), one = l => l[Math.floor(Math.random() * l.length)];
const PIC = (id, mood, rems, cls) => UI.sprite(RR.portrait(id, mood || 'idle'), rems, cls);

/* picks up a run wherever it was left */
UI.resume = run => {
  UI.run = run; UI.menu = () => UI.gameMenu(run);
  switch (run.phase) {
    case 'start': return S.pick(run); case 'tables': return S.tables(run); case 'table': return UI.table.open(run); case 'cashout': return S.cash(run);
    case 'draft': return S.pick(run); case 'shop': return S.shop(run); case 'won': return S.won(run); case 'over': return S.over(run); default: return S.title();
  }
};
S.begin = o => { const old = UI.store.get('run'); if (old && !old.merged && old.stats && old.stats.hands) { UI.endRun(old); } const run = G.newRun(Object.assign({ pool: UI.pool() }, o)); UI.run = run; UI.meta.last = { rat: run.rat, stake: run.stake }; UI.saveMeta(); UI.saveRun(); return UI.resume(run); };

/* ---------- title ---------- */
S.today = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
S.title = o => UI.go('title', app => {
  UI.run = null; UI.menu = null; FX.theme('title'); A.play('title'); const m = UI.meta, saved = G.upgrade(UI.store.get('run')), can = saved && saved.v === 2 && saved.phase !== 'over' && !saved.gaveUp;
  const word = (t, kind, rems) => el('div.word.' + kind, Array.from(t).map((c, i) => { const bite = kind === 'cheese' && i === 2, cv = el('canvas'), k = UI.scaleFor({ w: 26 }, rems), paint = p => UI.paint(cv, RR.titleLetter(c, kind, p, bite), k); paint(i % 8); cv.style.setProperty('--w', RR.titleLetter(c, kind, 0, bite).w / 26 * rems + 'rem'); cv.style.setProperty('--i', i); if (kind === 'water') UI.live({ el: cv, draw: n => { if (n % 2 === 0) paint(((n >> 1) + i) % 8); } }); return cv; }), { 'aria-hidden': 'true' });
  const logo = el('h1.logo', [word('RIVER', 'water', 6.7), word('RAT', 'cheese', 8.2), UI.sprite(RR.titleTail(), 26, 'tail'), el('span.sr', 'River Rat')]);
  const rat = UI.face('rat_river', 21), cards = [[14, 0, { hot: 2, gilded: 1, echo: 1 }], [13, 0, { gilded: 1 }], [12, 0, { wild: 1, loaded: 1 }], [11, 0, { glass: 1 }], [10, 0, { cursed: 1 }]].map(([r, s, b]) => ({ r, s, b })), fan = UI.fan(cards.reverse(), 8);
  const say = el('div.bubble', el('span'), { hidden: true }), quips = ['Squeak.', 'Deal me in.', 'I smell cheddar.', 'The cat\'s upstairs. I can hear the purring.', 'Four X or go home.', 'It\'s always the river.', 'You gonna fold that?']; let qi = 0;
  const hero = el('button.hero', [rat.el, fan, say], { 'aria-label': 'Poke the rat' }); hero.addEventListener('click', () => { say.firstChild.textContent = quips[qi++ % quips.length]; say.hidden = false; UI.kick(say, 'in'); rat.talk = 9; rat.set('happy', 3); for (let i = 0; i < 4; i++) root.setTimeout(() => sound('voice', { p: 480 + i * 30 }), i * 80); });
  const day = S.today(), d = m.daily[day];
  const list = [
    can ? btn('Continue', () => UI.resume(saved), 'go wide first', { sub: saved.phase === 'start' ? 'pick your first charm' : UI.where(saved) }) : null,
    UI.waiting ? btn('Looking for your save', () => {}, 'go first wide', { off: true }) : btn(m.runs || can ? 'New run' : 'Play', () => { if (!m.runs && !m.hints.done && !can) S.begin({ rat: 'river', stake: 0, tutorial: true }); else S.setup(); }, (can ? 'blue' : 'go first') + ' wide'),
    btn('Daily run', () => S.daily(day), 'gold wide', { sub: d ? 'best: ' + d.text : 'same cards for all' })].filter(Boolean);
  const small = el('div.trio', [btn('Collection', () => S.collection(), 'grey'), btn('How to play', () => UI.howTo(), 'grey'), btn('Settings', () => UI.settings(), 'grey')]);
  app.append(el('div.home', [logo, hero, el('div.menu', [el('p.tag', 'Ultimate Texas Hold\'em, but the rat cheats'), list[0], el('div.duo', list.slice(1)), small, el('p.fine', `Just for fun, no real money.${m.wins ? ` House beaten ${m.wins} time${m.wins > 1 ? 's' : ''}.` : ''}`)])]));
  UI.keys = { Enter: () => list[0].click(), Space: () => list[0].click() };
}, o);
S.daily = day => {
  const h = RR.hash ? RR.hash(day) : Array.from(day).reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7), n = Math.abs(h | 0), rat = RR.RAT_IDS[n % RR.RAT_IDS.length], R = RR.RATS[rat], stake = Math.floor(n / 7) % 3;
  const M = UI.modal('Daily run', [el('div.dailybox', [PIC('rat_' + rat, 'happy', 12), el('div', `<h3>${R.name}</h3><p>${rich(R.text)}</p><p class="note">${RR.STAKES[stake].name}: ${RR.STAKES[stake].text}. Every charm is in play. Same shuffle for everyone today.</p>`)])], { cls: 'thin', foot: [btn('Play today\'s run', () => { M.close(); S.begin({ seed: 'DAILY ' + day, rat, stake, daily: day, pool: RR.CHARM_IDS.slice() }); }, 'go wide')] });
};

/* ---------- choosing a rat and a stake ---------- */
S.setup = () => UI.go('setup', app => {
  UI.menu = null; FX.theme('boat'); A.play('title'); const m = UI.meta; let rat = m.rats.indexOf(m.last.rat) >= 0 ? m.last.rat : 'river', stake = Math.min(m.last.stake || 0, m.stake), seed = '';
  const about = el('div.about', null, { 'aria-live': 'polite' }), stakeBox = el('div.stakebox'), tiles = {};
  const paint = () => {
    const R = RR.RATS[rat], open = m.rats.indexOf(rat) >= 0; for (const id in tiles) { tiles[id].classList.toggle('on', id === rat); tiles[id].setAttribute('aria-pressed', id === rat); }
    about.innerHTML = `<h2>${open ? R.name : 'Locked'}</h2><p>${open ? rich(R.text) : 'To unlock ' + R.name + ': ' + R.unlock.charAt(0).toLowerCase() + R.unlock.slice(1)}</p>`; if (open) go.removeAttribute('aria-disabled'); else go.setAttribute('aria-disabled', 'true');
    stakeBox.textContent = ''; const T = RR.STAKES[stake], more = stake < RR.STAKES.length - 1, step = (d, id) => { const ok = d < 0 ? stake > 0 : stake < m.stake; return btn(g(id), () => { stake += d; paint(); }, 'grey square', { aria: d < 0 ? 'Lower stake' : 'Higher stake', off: !ok, sound: 'chip', why: () => d < 0 ? 'That\'s the lowest table' : more ? 'Beat the House Cat here to open the next one' : 'That\'s the top table' }); };
    stakeBox.append(step(-1, 'left'), el('div', `<b>${T.name}</b><span>${T.text}${stake > 1 ? ', plus everything below' : ''}</span>`), step(1, 'right'));
  };
  const grid = el('div.rats', RR.RAT_IDS.map(id => { const open = m.rats.indexOf(id) >= 0, e = tiles[id] = el('button.rat' + (open ? '' : '.locked'), [PIC('rat_' + id, 'idle', 9.6), open ? null : el('i.g.g-lock'), el('span', open ? RR.RATS[id].name : 'Locked')], { 'aria-label': RR.RATS[id].name + (open ? '' : ', locked') }); e.addEventListener('click', () => { rat = id; sound(open ? 'select' : 'nope'); if (open) { sound('voice', { p: 420 + RR.RAT_IDS.indexOf(id) * 40 }); UI.kick(e, 'hop'); } paint(); }); return e; }));
  const go = btn('Deal me in', () => S.begin({ rat, stake, seed: seed || undefined }), 'go wide', { why: () => 'This rat is still locked' });
  const seedB = btn('Use a seed', (e, b) => { const i = el('input.seedin', null, { type: 'text', maxlength: 20, id: 'seed-in', 'data-focus': true, autocomplete: 'off', spellcheck: 'false', placeholder: 'Any word' }); i.value = seed; const ok = btn('Use it', () => { seed = i.value.trim().toUpperCase(); b.firstChild.textContent = seed ? 'Seed ' + seed : 'Use a seed'; M.close(); }, 'go wide'), M = UI.modal('Play a seed', [el('label', 'The same seed deals the same run. Find yours on the end screen.', { for: 'seed-in' }), i], { cls: 'thin', foot: [ok] }); i.addEventListener('keydown', ev => { if (ev.key === 'Enter') ok.click(); }); }, 'small grey');
  paint(); app.append(el('div.sheet', [el('h1', 'Who\'s playing?'), grid, about, el('h2.sub', 'Stakes'), stakeBox, el('div.foot', [btn('Back', () => S.title(), 'grey', { sound: 'close' }), go]), seedB])); UI.keys = { Enter: () => go.click(), Space: () => go.click() };
});

/* ---------- pick one of three: starting charm and drafts ---------- */
S.pick = run => UI.go('pick', app => {
  const start = run.phase === 'start', kind = run.offer.kind; FX.theme(start ? 'title' : kind === 'boss' ? 'win' : UI.felt()); A.play(start ? 'title' : 'shop'); const top = UI.topbar(run);
  const head = { start: ['Pick a lucky charm', (run.tutorial ? 'Charms make your winning hands hit harder. ' : '') + 'One stays with you, two go back in the drain.'], cards: ['Fix the deck', 'You all play from the same deck, but only you get paid for buffed cards.'], fancy: ['Fix the deck', 'The good stuff, as promised.'], charm: ['Pick a charm', 'Charms fire left to right on every win.'], boss: ['Boss prize', 'Nothing common in this box.'] }[kind];
  const done = () => { UI.saveRun(); UI.checkUnlocks(run); UI.resume(run); };
  const c = UI.choices(run, run.offer.options, { confirm: start ? 'Take it' : 'Take it', pick: i => { const ok = G.takeDraft(run, i); if (ok) UI.saveRun(); return ok ? '' : 'No free charm slot. Tap one of yours to sell it'; }, done, skip: start ? null : ['Skip', () => { G.takeDraft(run, -1); sound('money', { n: RR.TUNE.skip }); top.set(run.cheddar, true); done(); }, `+${RR.TUNE.skip}${g('cheddar')}`] });
  app.append(top, el('div.pickhead', [el('h1', head[0]), el('p', head[1])]), c.box, c.foot, start ? el('div.racks') : UI.racks(run, top));
});

/* ---------- choosing a table ---------- */
const trail = run => { const f = run.floor, lo = f > 4 ? f : 0, hi = f > 4 ? f + 1 : 5; return el('div.trail', Array.from({ length: hi - lo }, (_, k) => { const n = lo + k; return `<span class="${n < f ? 'done' : n === f ? 'now' : ''}">${[0, 1, 2].map(t => `<i class="${n < f || (n === f && t < run.table) ? 'done' : n === f && t === run.table ? 'now' : ''}${t === 2 ? ' boss' : ''}"></i>`).join('')}</span>`; }).join(''), { role: 'img', 'aria-label': UI.where(run) }); };
S.tables = run => UI.go('tables', app => {
  const boss = run.table === 2, F = Math.min(run.floor, 4), top = UI.topbar(run); FX.theme(UI.felt()); A.play('shop'); const faces = [];
  const seats = run.offer.options.map((o, i) => {
    const D = RR.DEALERS[o.d], face = UI.face(o.d, boss ? 19 : 13); faces.push(face); const fresh = !UI.meta.met[o.d];
    const e = UI.tilt(el('button.seat' + (boss ? '.boss' : ''), [el('div.port', [face.el, boss ? el('em.ribbon', D.final ? 'Final boss' : 'Boss') : fresh ? el('em.new', 'New') : null]), el('div.txt', `<h2>${D.name} <small>${D.kind}</small></h2><p class="rule">${rich(D.phases ? D.text + ' ' + D.phases[0].text : D.text)}</p><p class="pay"><span>Bankroll</span><b>${RR.fmt(G.bankroll(run, o.d, run.table, D.final ? 0 : null))}</b></p>${o.bounty ? `<p class="pay gold"><span>Reward</span><b>${rich(RR.BOUNTIES[o.bounty].text)}</b></p>` : `<p class="pay gold"><span>Reward</span><b>${D.final ? 'The whole casino' : 'A rare charm and the shop'}</b></p>`}<span class="sit">Sit down</span>`)]));
    e.addEventListener('click', () => { if (e._gone) return; e._gone = true; sound('press'); sound(boss ? 'bellring' : 'chips'); face.set('talk', 6); G.sit(run, i); UI.saveRun(); UI.table.open(run); }); return e;
  });
  const next = !boss && G.bossFor(run, run.floor), B = next && RR.DEALERS[next];
  const warn = B ? el('div.warn', [PIC(next, 'idle', 5.6), el('p', `<b>${B.name} ${B.kind}</b> runs this floor. ${rich(B.phases ? B.phases[0].text : B.text)}`)]) : null;
  app.append(top, el('div.floorhead', [el('h1', run.floor > 4 ? 'Back downstairs' : RR.FLOORS[F].name), trail(run)]), el('div.seats', seats, { 'data-n': seats.length }), warn || el('span'), UI.racks(run, top));
  if (boss) { root.setTimeout(() => { if (UI.screen === 'tables') { sound('boom'); FX.shake(0.5); FX.pulse(0.6); } }, 460); }
  UI.keys = { 1: () => seats[0].click(), 2: () => seats[1] && seats[1].click(), Enter: () => { if (seats.length === 1) seats[0].click(); }, Space: () => { if (seats.length === 1) seats[0].click(); } };
});

/* ---------- cashing out ---------- */
S.cash = run => UI.go('cash', app => {
  const c = run.cash, D = RR.DEALERS[c.d], f = run.fight, top = UI.topbar(run), last = D.final && !run.won; FX.theme(D.boss ? 'win' : UI.felt()); A.play('shop'); if (run.tutorial) { UI.meta.hints.done = 1; UI.saveMeta(); }
  const rows = c.rows.map(r => el('div.cashrow.wait', `<span>${esc(r[0])}</span><i></i><b>${RR.fmt(r[1])}${g('cheddar')}</b>`)), sum = el('b', '0'), total = el('div.cashrow.sum', [el('span', 'Total'), el('i'), el('b', [sum, el('i.g.g-cheddar')])]);
  const extra = (c.extra || []).map(x => { const i = UI.offerInfo(run, x); return el('div.gift.wait', [UI.tile(x.type === 'sheet' ? 'sheet' : x.id, { sheet: 's', trick: 't' }[x.type] || '', 5.4), el('p', x.type === 'sheet' ? `<b>${RR.HANDS[x.cat]}</b> is now level ${G.level(run, x.cat)}` : `<b>${i.title}</b> goes up your sleeve`)]); });
  let done = false; const next = btn(last ? 'Take the penthouse' : 'Pick your prize', () => { if (done) return; done = true; G.afterCash(run); UI.saveRun(); UI.checkUnlocks(run); UI.resume(run); }, 'go wide');
  const box = el('div.slip', [el('div.loser', [PIC(c.d, 'hurt', 13), el('div', `<h1>${D.name} is busted</h1><p class="quote">${esc(D.bust)}</p><p class="note">${f ? `${D.lives ? `${f.wins} hands won` : `${f.wins} of ${f.hand} hands won`}${f.overkill ? ', with overkill' : ''}` : ''}</p>`)]), el('div.cashrows', [...rows, total]), ...extra, next]);
  app.append(top, box); top.set(run.cheddar - c.total); let v = 0; const base = run.cheddar - c.total; box.addEventListener('pointerdown', () => { UI.rush = 5; });
  (async () => {
    await wait(280);
    for (const [i, r] of c.rows.entries()) {
      if (!rows[i].isConnected) return; rows[i].classList.remove('wait'); rows[i].classList.add('come'); const n = Math.min(8, r[1]);
      for (let k = 1; k <= n; k++) { const now = v + Math.round(r[1] * k / n); sum.textContent = RR.fmt(now); sound('money', { n: Math.min(9, now / 2) }); await wait(42); }
      v += r[1]; FX.fly('coin', at(rows[i].lastChild), at(top.purse), { n: Math.min(8, r[1]), d: 0.35 }); top.set(base + v, true); await wait(150);
    }
    UI.kick(total.lastChild, 'slam'); sound('buy'); for (const e of extra) { e.classList.remove('wait'); e.classList.add('come'); sound('levelup'); await wait(180); }
  })();
  UI.keys = { Enter: () => next.click(), Space: () => next.click() };
});

/* ---------- shop ---------- */
const PATCH = { hello: ['Fell off a truck. Several trucks.', 'No refunds. No receipts. No questions.', 'Everything\'s clean. Ish.', 'Take your time. Not too much of it.', 'Special price for family. You\'re not family.'], buy: ['Pleasure.', 'You didn\'t get it from me.', 'Good eye.', 'Sold! To the rat.'], broke: ['Come back with cheddar.', 'I don\'t do credit. Ask Vinnie.'], roll: ['Let me check the other coat.', 'Fresh stock. Fresh-ish.'], full: ['Your pockets are full, pal.'], pack: ['Ooh, that\'s a lucky one.', 'Shake it first.'] };
S.shop = run => UI.go('shop', app => {
  FX.theme('shop'); A.play('shop'); const top = UI.topbar(run), racks = UI.racks(run, top), face = UI.face('packrat', UI.wide ? 12 : 10), bub = el('div.bubble', el('span')), shelf = el('div.shelf'), back = el('div.shelf.back'); let sayN = 0;
  /* a pack that is paid for and not chosen from yet. Nothing else in the shop counts until it is */
  const waiting = () => !!run.offer && run.offer.kind === 'pack';
  const say = k => { const id = ++sayN, t = one(PATCH[k]); bub.firstChild.textContent = t; bub.classList.remove('off'); UI.kick(bub, 'in'); face.talk = Math.min(16, t.length / 3 | 0); for (let i = 0; i < Math.min(10, t.length / 4); i++) root.setTimeout(() => { if (id === sayN) sound('voice', { p: 260 }); }, i * 66); };
  /* a click on Patch or on his bubble, and he stops talking */
  const hush = () => { if (bub.classList.contains('off')) return; sayN++; face.talk = 0; bub.classList.add('off'); sound('drop'); }; bub.addEventListener('click', hush); face.el.addEventListener('click', hush);
  const ware = (it, what, i) => {
    if (!it) return el('div.ware.sold', el('span', 'Sold')); const pack = it.type === 'pack', P = pack && RR.PACKS[it.id], x = pack ? { title: P.name, text: P.text, kind: 'Pack' } : UI.offerInfo(run, it), cost = G.price(run, it.cost), poor = cost > run.cheddar, fresh = !pack && it.id && UI.discover(it.type, it.id);
    const e = el('div.ware.f-' + (pack ? 'cream' : ['common', 'uncommon', 'rare', 'legendary'][x.rar || 0]) + (pack ? '.pack' : ''), [el('div.pic', pack ? UI.sprite(RR.packArt(it.id), 7) : UI.offerPic(x)), el('h3', x.title), el('p', pack && !UI.wide ? P.brief : rich(x.text, x.n)), fresh ? el('em.new', 'New') : null]);
    const b = btn(`${cost}${g('cheddar')}`, () => { if (waiting()) return; const p = at(e), why = G.buy(run, what, i); if (why) { sound('nope'); UI.kick(e, 'no'); say(/slot/.test(why) ? 'full' : 'broke'); UI.tip(e, { text: why, fade: 2200 }); return; } UI.saveRun(); UI.checkUnlocks(run); sound('buy'); FX.fly('coin', at(top.purse), p, { n: Math.min(10, cost), d: 0.3 }); FX.burst('star', p.x, p.y, { n: 18, v: 110, w: p.w }); FX.pulse(0.25); top.set(run.cheddar, true); racks.draw(); draw(what, i); if (it.type === 'perk') UI.kick(top.perks, 'bump'); if (pack) { say('pack'); open(); } else say('buy'); }, 'price' + (poor ? ' poor' : ' gold'), { aria: `Buy ${x.title} for ${cost} cheddar`, sound: 'tick' });
    e.append(b); return e;
  };
  const draw = (what, i) => {
    if (what) { const box = what === 'items' ? shelf : back, k = what === 'perk' ? 2 : i; box.style.minHeight = (box.offsetHeight / UI.rem()).toFixed(2) + 'rem'; /* the rest stays where it is */ box.children[k].replaceWith(ware(null)); refresh(); return; }
    shelf.textContent = ''; back.textContent = ''; shelf.style.minHeight = back.style.minHeight = ''; shelf.append(...[0, 1, 2].map(k => ware(run.shop.items[k], 'items', k))); back.append(...run.shop.packs.map((p, k) => ware(p, 'packs', k)), ware(run.shop.perk, 'perk', 0)); refresh(); if (UI.screen === 'shop' && shelf.isConnected) UI.fit();
  };
  /* prices and what you can afford change with every purchase */
  const refresh = () => {
    const c = G.rollCost(run); roll.lastChild.innerHTML = c ? c + g('cheddar') : 'free'; roll.setAttribute('aria-disabled', c > run.cheddar);
    [[shelf, 'items'], [back, 'packs']].forEach(([box, what]) => Array.from(box.children).forEach((e, k) => { const it = what === 'items' ? run.shop.items[k] : k < 2 ? run.shop.packs[k] : run.shop.perk, b = UI.$('.price', e); if (!it || !b) return; const v = G.price(run, it.cost); b.firstChild.innerHTML = v + g('cheddar'); b.classList.toggle('poor', v > run.cheddar); b.classList.toggle('gold', v <= run.cheddar); }));
  };
  racks.changed = refresh;
  const roll = btn('Reroll', () => { if (waiting()) return; if (!G.reroll(run)) { sound('nope'); say('broke'); return; } UI.saveRun(); sound('reroll'); say('roll'); top.set(run.cheddar, true); draw(); Array.from(shelf.children).forEach((e, i) => { e.style.animationDelay = i * 70 + 'ms'; e.classList.add('come'); }); }, 'blue', { sub: ' ', sound: 'tick', why: () => 'Not enough cheddar' });
  const leave = btn('Next table', () => { if (waiting()) return; G.leaveShop(run); UI.saveRun(); UI.resume(run); }, 'go wide');
  const open = () => waiting() && UI.screen === 'shop' && !UI.$('.opening:not(.bye)') && UI.openPack(run, () => { UI.saveRun(); UI.checkUnlocks(run); sync(); }, sync), sync = () => { top.set(run.cheddar, true); racks.draw(); refresh(); };
  draw(); app.append(top, el('div.keeper', [face.el, el('div', [el('h1', 'Patch\'s back room'), bub])]), racks, shelf, back, el('div.foot', [roll, leave])); say('hello');
  UI.keys = { R: () => roll.click(), Enter: () => leave.click() }; if (waiting()) root.setTimeout(open, 350);
});
/* rip a pack open and choose. A charm box or a trick bag shows your own ones too: to compare, and to sell one when you need its slot. sold() tells the shop */
UI.openPack = (run, after, sold) => {
  const id = run.offer.pack, P = RR.PACKS[id], type = { charms: 'charm', tricks: 'trick' }[id], art = RR.packArt(id), cv = UI.sprite(art, 16, 'bigpack'), room = el('div.opening', [el('h2', P.name), cv], { role: 'dialog', 'aria-modal': 'true', 'aria-label': P.name }), keys = UI.keys; doc.body.append(room); let ripped = false;
  const close = () => { room.classList.add('bye'); root.setTimeout(() => room.remove(), 160); UI.keys = keys; UI.layout(); after(); UI.fit(); };
  const rip = async () => {
    if (ripped || !room.isConnected) return; ripped = true; cv.classList.add('shaky'); sound('roll', { d: 0.5 }); await wait(560); if (!room.isConnected) return; const r = cv.getBoundingClientRect(); FX.shatter(art, r, { v: 112, up: 30, g: 150, life: 0.62 }); FX.burst('confetti', r.left + r.width / 2, r.top + r.height / 2, { n: 46, v: 200, up: 80 }); FX.ring(r.left + r.width / 2, r.top + r.height / 2, '#fff6c9', { r: 190 }); sound('rip'); sound('sparkle'); FX.shake(0.35); FX.pulse(0.7); cv.remove();
    const text = el('p.lead'), purse = el('b'), mine = type && el('div.mine', [el('div.minehead', [el('span', `Your ${id} <small>Tap one to compare or sell</small>`), purse])]);
    const money = () => { purse.innerHTML = RR.short(run.cheddar) + g('cheddar'); }, say = () => { text.textContent = G.full(run, type) ? 'Your slots are full. Sell one of yours to make room, or sell the new one.' : P.text; };
    /* what you pick or sell is saved at once, not after the show */
    const c = UI.choices(run, run.offer.options, Object.assign({ pick: i => { const why = G.takePack(run, i); if (!why) UI.saveRun(); else if (mine) UI.kick(mine, 'no'); return why; }, done: close },
      type ? { sell: { price: i => G.pickPrice(run, i), go: i => { const v = G.sellPick(run, i); UI.saveRun(); money(); sold(); return v; } } } : { skip: ['Skip', () => { G.takePack(run, -1); close(); }] }));
    say(); money();
    if (mine) {
      const a = el('div'), b = el('div'), row = UI.row(a, b), other = type === 'charm' ? b : a; other._have = other._free = 0; other.remove(); mine.append(row);
      const again = () => { UI.saveRun(); money(); say(); sold(); draw(); }, draw = () => { mine.classList.toggle('none', !run[id].length); if (type === 'charm') UI.charmRow(a, run, { onChange: again }); else UI.trickRow(b, run, { quiet: true, onChange: again, use: i => { UI.useAway(run, i, b, purse); again(); } }); }; draw();
    }
    room.append(text, ...(mine ? [mine] : []), c.box, c.foot); UI.fit(room); UI.saveRun();
  };
  /* its pictures are made while it still shakes, so nothing hangs when it bursts */
  for (const x of run.offer.options) UI.soon(() => { const i = UI.offerInfo(run, x); if (i.cards) for (const c of i.cards) UI.soon(() => { RR.cardPx(c, 0); RR.auraPx(c, 0); }); else RR.icon(i.pic[0], i.pic[1]); });
  sound('open'); root.setTimeout(rip, 420 / UI.meta.speed); UI.keys = {};
};

/* ---------- the end ---------- */
const GOAL = { deadman: ['wA8', 5], twice: ['lPre', 10], blindfold: ['wPre', 25], garter: ['floor', 3], glasses: ['wFlush', 10], faucet: ['wStr', 10], bigblind: ['wBlind', 10], phoenix: ['burned', 100], trophy: ['busted', 20], copycat: ['floor', 3], tail: ['wRiver', 50], goldcheese: ['cheddar', 60] };
S.goals = n => {
  const a = UI.lifetime(null), l = Object.keys(RR.LOCKED).filter(id => UI.meta.unlocked.indexOf(id) < 0).map(id => { const q = GOAL[id], v = q ? Math.min(1, (a[q[0]] || 0) / q[1]) : 0; return { id, v, t: q ? `${Math.min(q[1], a[q[0]] || 0)} / ${q[1]}` : '' }; }).sort((x, y) => y.v - x.v).slice(0, n); if (!l.length) return null;
  return el('div.goals', [el('h3', 'Next unlocks'), ...l.map(x => el('div.goal', [UI.tile(x.id, '', 4), el('div', `<span>${esc(RR.LOCKED[x.id].text)}</span>${x.t ? `<i class="bar"><b style="width:${x.v * 100}%"></b></i>` : ''}`), el('small', x.t)]))]);
};
const statGrid = run => { const s = run.stats, m = UI.meta, rec = s.best > 0 && s.best >= m.best.score; return el('dl.stats', [['Dealers busted', s.busted], ['Hands won', `${s.wins} of ${s.hands}`], [rec ? 'New record hit' : 'Biggest hit', RR.fmt(s.best), s.bestName], ['Side bets', `${s.sideWon > s.sideBet ? '+' : s.sideWon < s.sideBet ? '−' : ''}${RR.fmt(Math.abs(s.sideWon - s.sideBet))}<small>chips</small>`], ['Cards burned', s.burned], ['Buffed cards', run.deck.filter(c => c.b).length]].map(r => `<div><dt>${r[0]}</dt><dd>${r[1]}${r[2] ? `<small>${r[2]}</small>` : ''}</dd></div>`).join('')); };
const charmStrip = run => run.charms.length ? el('div.strip', run.charms.map(c => { const e = el('button.charm.r' + RR.CHARMS[c.id].rar, UI.icon(c.id, '', 4.4), { 'aria-label': RR.CHARMS[c.id].name }), v = UI.charmValue(run, c); if (v) e.append(el('b.badge', v)); UI.hint(e, () => ({ title: RR.CHARMS[c.id].name, rar: RR.CHARMS[c.id].rar, kind: 'c', text: RR.CHARMS[c.id].text, n: RR.CHARMS[c.id].calc ? RR.CHARMS[c.id].calc(run) : c.n })); return e; })) : null;
const depth = run => run.floor * 3 + run.table;
S.over = run => UI.go('over', app => {
  const f = run.fight, D = f && RR.DEALERS[f.d], m = UI.meta; UI.menu = null; FX.theme('lose'); A.play('title'); UI.checkUnlocks(run); const grid = statGrid(run); if (run.stats.best > m.best.score) m.best = { score: run.stats.best, name: run.stats.bestName, depth: Math.max(m.best.depth, depth(run)) };
  if (run.daily) { const o = m.daily[run.daily], d = depth(run); if (!o || d > o.d) m.daily[run.daily] = { d, text: UI.where(run).toLowerCase().replace(' · ', ', ') }; } UI.endRun(run); UI.saveMeta(); UI.dropRun();
  const again = btn('Play again', () => S.begin({ rat: run.rat, stake: run.stake }), 'go wide'), title = run.won ? 'What a run' : run.gaveUp ? 'Cashed out early' : 'Out of chips';
  app.append(el('div.sheet.end', [el('div.loser', [D ? PIC(f.d, 'happy', 13) : PIC('rat_' + run.rat, 'hurt', 13), el('div', `<h1>${title}</h1>${D && !run.gaveUp ? `<p class="quote">${esc(one(D.win))}</p>` : ''}<p class="note">${D ? `${D.name} ${D.kind}, ` : ''}${UI.where(run).toLowerCase()}. ${RR.RATS[run.rat].name}, ${RR.STAKES[run.stake].name}</p>`)]), grid, charmStrip(run), S.goals(UI.wide && !UI.side ? 3 : 2), el('div.foot.even', [btn('Change rat', () => S.setup(), 'grey'), again]), el('div.after', [seedLine(run), btn('Title screen', () => S.title(), 'small grey')])]));
  sound('thud'); UI.keys = { Enter: () => again.click(), Space: () => again.click() };
});
const seedLine = run => { const b = el('button.seedline', `Seed <b>${esc(run.seed)}</b>`, { title: 'Copy the seed' }); b.addEventListener('click', () => { const ok = () => { sound('tick'); UI.toast('Seed copied'); }; try { root.navigator.clipboard.writeText(run.seed).then(ok, () => UI.toast('Seed: ' + esc(run.seed))); } catch (e) { UI.toast('Seed: ' + esc(run.seed)); } }); return b; };
S.won = run => UI.go('won', app => {
  const m = UI.meta; UI.menu = null; FX.theme('win'); A.play('title'); if (!run.counted) { run.counted = 1; m.wins++; if (run.stats.best > m.best.score) m.best = { score: run.stats.best, name: run.stats.bestName, depth: depth(run) }; if (run.daily) m.daily[run.daily] = { d: 99, text: 'beat the House' }; UI.saveMeta(); UI.saveRun(); } UI.checkUnlocks(run);
  const rat = UI.face('rat_' + run.rat, 19), more = btn('Keep going', () => { G.afterWin(run); UI.saveRun(); UI.resume(run); }, 'go wide', { sub: 'endless, and it gets silly' }), stop = btn('Retire a legend', () => { UI.endRun(run); UI.dropRun(); S.setup(); }, 'grey');
  app.append(el('div.sheet.end', [el('div.crownrat', [rat.el]), el('h1', 'The House is yours'), el('p.lead', 'The cat is out on the street and every slot machine pays in cheddar.'), statGrid(run), charmStrip(run), el('div.foot', [stop, more]), seedLine(run)]));
  rat.set('happy', 9999); sound('fanfare'); let n = 0; const rain = () => { if (UI.screen !== 'won' || n++ > 40) return; FX.burst(n % 2 ? 'confetti' : 'coin', Math.random() * root.innerWidth, -8, { n: 12, v: 60, g: 110, life: 2.6, w: 200, up: -10 }); root.setTimeout(rain, 260); }; root.setTimeout(rain, 300); UI.keys = {};
});

/* ---------- collection ---------- */
S.collection = () => UI.go('collection', app => {
  UI.menu = null; FX.theme('high'); const m = UI.meta, seen = (k, id) => m.seen[k + ':' + id];
  const cell = (pic, state, tip) => { const e = el('button.tilebtn' + (state ? '.' + state : ''), [pic, state === 'locked' ? el('i.g.g-lock') : null], { 'aria-label': tip().title }); UI.hint(e, tip); return e; };
  const charms = () => { const open = UI.pool(), found = RR.CHARM_IDS.filter(id => seen('charm', id)).length; return [el('p.lead', `${found} of ${RR.CHARM_IDS.length} found. Locked ones tell you how to earn them.`), ...[0, 1, 2, 3].map(r => el('section', [el('h3', RR.RARITY[r]), el('div.tiles', RR.CHARM_IDS.filter(id => RR.CHARMS[id].rar === r).map(id => { const d = RR.CHARMS[id], locked = open.indexOf(id) < 0, f = seen('charm', id); return cell(UI.tile(id, '', 5.6), locked ? 'locked' : f ? '' : 'unseen', () => locked ? { title: 'Locked', text: RR.LOCKED[id].text } : { title: d.name, rar: d.rar, kind: 'c', text: d.text, n: d.calc ? 1 : d.n, note: f ? '' : 'Not found yet' }); }))]))]; };
  const cards = () => [el('p.lead', 'Eleven buffs, three levels each. A card can carry any number of them, and the same one again takes it up a level.'), el('div.stacked', [[9, 1, { hot: 1, gilded: 1 }], [13, 0, { loaded: 1, lucky: 1, echo: 1 }], [12, 3, { wild: 1, ghost: 1, magnet: 1, glass: 1 }], [14, 1, { hot: 3, loaded: 3, gilded: 2, lucky: 1, cursed: 3 }]].map(([r, s, b]) => UI.card({ r, s, b }, 7.4))), el('div.finishes', RR.BUFF_IDS.map((b, i) => { const c = { r: [14, 13, 12, 11, 10, 9, 8, 7, 12, 14, 13][i], s: i % 4, b: { [b]: 1 } }; return el('div', [UI.card(c, 6.4), el('div', `<h3>${RR.BUFFS[b].name}</h3>${[1, 2, 3].map(l => `<p><em>${l}</em> ${rich(RR.BUFFS[b].text(l))}</p>`).join('')}`)]); }))];
  const tricks = () => [el('p.lead', 'One use each. They come from the shop, trick bags and some dealers.'), el('div.tiles', RR.TRICK_IDS.map(id => cell(UI.tile(id, 't', 5.6), seen('trick', id) ? '' : 'unseen', () => ({ title: RR.TRICKS[id].name, tag: 'Trick', text: RR.TRICKS[id].text })))), el('h3', 'Perks'), el('div.tiles', RR.PERK_IDS.map(id => cell(UI.tile(id, 'p', 5.6), seen('perk', id) ? '' : 'unseen', () => ({ title: RR.PERKS[id].name, tag: 'Perk', text: RR.PERKS[id].text }))))];
  const dealers = () => [el('p.lead', `${RR.DEALER_IDS.filter(id => m.met[id]).length} of ${RR.DEALER_IDS.length} met.`), ...[0, 1].map(b => el('section', [el('h3', b ? 'Bosses' : 'Dealers'), el('div.tiles.big', RR.DEALER_IDS.filter(id => !!RR.DEALERS[id].boss === !!b).map(id => { const D = RR.DEALERS[id]; return cell(PIC(id, 'idle', 8), m.met[id] ? '' : 'locked dark', () => m.met[id] ? { title: `${D.name} ${D.kind}`, text: D.phases ? D.phases.map(p => p.text).join(' ') : D.text } : { title: 'Not met yet', text: 'You\'ll know them when they deal.' }); }))]))];
  app.append(el('div.sheet.coll', [el('div.collhead', [el('h1', 'Collection'), btn('Back', () => S.title(), 'grey small', { sound: 'close' })]), ...UI.tabs([['Charms', charms], ['Cards', cards], ['Tricks', tricks], ['Dealers', dealers]])]));
});
})(typeof window !== 'undefined' ? window : globalThis);
