/* A middling player: sensible raises, burns and purchases, no deep planning. Used to test and balance. */
require('../js/core.js'); require('../js/content.js'); require('../js/game.js');
const RR = globalThis.RR, G = RR.G, { H } = RR;

/* rough worth of each charm, refined by test/power.js */
const WORTH = { thumb: 5, weight: 4, cufflinks: 5, chain: 4, heart: 6, spade: 5, club: 5, diamond: 4, paint: 7, roller: 4, boots: 5, heels: 6, hook: 3, globe: 3, duck: 3, kicker: 7, cheeseboard: 6, smallball: 6, twotone: 7,
  trigger: 5, floaty: 4, flag: 6, chair: 4, pockets: 7, umbrella: 5, rake: 5, necktie: 5, matchbook: 5, ashtray: 6, smoke: 6, coals: 6, wheel: 4, tips: 3, coupon: 3, comp: 4, snowball: 7,
  socks: 6, bullet: 8, seven: 4, protector: 7, mask: 5, tripod: 5, ladder: 5, plunger: 5, boat: 4, hammer: 4, oilcan: 7, deadman: 5, snail: 7, streak: 9, shoulder: 7, lastchip: 7, tilt: 7, xray: 7, redtape: 6, rope: 4, cooler: 7,
  guide: 6, shades: 4, mice: 6, blindluck: 7, bigblind: 6, polish: 8, lighter: 6, incinerator: 4, piggy: 4, clip: 6, high: 7, chaser: 6, allin: 5, hustle: 6, juice: 4, slots: 4, degen: 5, towel: 8, album: 8, ratpack: 7, gutshot: 7, suckout: 7,
  blindfold: 7, nuts: 6, twice: 7, phoenix: 8, parlay: 7, trophy: 10, copycat: 8, loadeddeck: 9, faucet: 9, glasses: 10, garter: 10, rabbit: 5, crown: 12, goldcheese: 11, tail: 11, key: 9 };

function invariants(run, where) {
  const bad = m => { const e = new Error(`${where}: ${m} (seed ${run.seed}, floor ${run.floor}, table ${run.table}, dealer ${run.fight && run.fight.d})`); e.run = run; throw e; };
  if (!(run.cheddar >= 0) || run.cheddar % 1) bad('cheddar ' + run.cheddar);
  const ids = new Set(run.deck.map(c => c.id));
  if (ids.size !== run.deck.length) bad('duplicate card ids');
  for (const c of run.deck) if (!(c.r >= 2 && c.r <= 14 && c.s >= 0 && c.s < 4) || 'l' in c || (c.b !== null && (typeof c.b !== 'object' || !Object.keys(c.b).length || Object.keys(c.b).some(b => !RR.BUFFS[b] || !(c.b[b] >= 1 && c.b[b] <= 3))))) bad('bad card ' + JSON.stringify(c));
  const f = run.fight;
  if (f && run.phase === 'table') {
    if (!(f.stack >= 0) || f.stack % 1) bad('stack ' + f.stack);
    if (G.betting(run)) { /* whatever lies on the circles, the smallest Play bet is still there */
      if (!(run.ante >= G.minAnte(run)) || run.ante * G.perAnte(run) + G.sideTotal(run) + G.fee(run) > f.stack) bad(`bets ${run.ante} ${JSON.stringify(run.side)} with ${f.stack}`);
      for (const k in run.side) if (!(run.side[k] >= 0) || run.side[k] % 1 || (run.side[k] && !run.open[k])) bad('side bet ' + JSON.stringify(run.side));
    } else if (!f.over && !f.h.raise && f.stack < f.h.ante * (G.rule(run).noRiver ? 2 : 1)) bad(`can't finish the hand: ${f.stack} left, ante ${f.h.ante}`);
    if (!(f.bank >= 0) || f.bank % 1) bad('bank ' + f.bank);
    const h = f.h, live = h && h.stage !== 'end' ? h.hole.concat(h.board, h.dealer, h.burnedIds, h.next, h.choose ? h.choose.options : []) : [];
    const all = f.shoe.concat(f.muck, live).filter(id => ids.has(id));
    if (new Set(all).size !== all.length) bad('card in two places');
    if (all.length !== run.deck.length) bad(`cards lost: ${all.length} of ${run.deck.length}`);
  }
}
function events(run, ev, where) {
  for (const e of ev) for (const k in e) if (typeof e[k] === 'number' && !isFinite(e[k])) throw new Error(`${where}: ${e.t}.${k} is ${e[k]} (seed ${run.seed})`);
  invariants(run, where);
  return ev;
}

/* How much to bet: enough to be done before overtime, as long as a lost 4X raise takes no more than o.nerve of the stack.
   o.ante bets that much every time. o.hit remembers what a won hand does to a bankroll for each chip of Ante. */
const LOVES_SIDES = { hustle: 2, juice: 2, parlay: 2, comp: 2, slots: 2, degen: 3 };
function placeBets(run, o) {
  const f = run.fight, per = G.perAnte(run), has = id => run.charms.some(c => c.id === id);
  for (const k of RR.SIDE_IDS) G.bet(run, k, 0);
  const calm = Math.max(1, Math.floor(G.purse(run) / (per + 3) * (o.nerve || 0.67))), hands = Math.max(1, G.timeLeft(run) * (o.aim || 0.9));
  const want = typeof o.ante === 'number' ? o.ante : o.hit ? Math.max(1, Math.min(calm, Math.ceil(f.bank / (o.hit * 0.5 * hands)))) : 1;
  G.bet(run, 'ante', want);
  const fan = Math.max(0, ...run.charms.map(c => LOVES_SIDES[c.id] || 0)); let spare = G.purse(run) - run.ante * (per + 3);
  for (const k of RR.SIDE_IDS) if (run.open[k] && spare > 0) { const v = o.sides === 'ride' ? (o.hit && o.hit * run.ante > f.bank ? 4 : 0) : o.sides != null ? o.sides : fan || (Math.random() < 0.25 ? 1 : 0); G.bet(run, k, Math.min(v, spare)); spare -= run.side[k]; }
  const most = Math.max(1, Math.floor(G.purse(run) / (per + 3)));
  if (has('tilt') || has('shoulder') || has('high')) G.bet(run, 'ante', Math.max(run.ante, Math.min(3, most)));
  if (has('chaser') && f.lostAnte) G.bet(run, 'ante', Math.max(run.ante, Math.min(f.lostAnte + 1, most)));
}

function playHand(run, o, log) {
  const f = run.fight, eqOf = () => { const r = G.odds(run).step(o.iters); return r.win + r.tie * 0.5; };
  placeBets(run, o); invariants(run, 'bets');
  events(run, G.deal(run), 'deal');
  const h = f.h; let guard = 0;
  while (h.stage !== 'end' && !f.over && guard++ < 40) {
    if (h.choose) { const v = h.choose.options.map(id => G.card(run, id).r); events(run, G.choose(run, v.indexOf(Math.max(...v))), 'choose'); continue; }
    if (h.dark && Math.random() < 0.6) { events(run, G.peekHole(run), 'peek'); continue; }
    const eq = eqOf(), hole = h.hole.map(id => G.card(run, id));
    const lowI = hole.map((c, i) => [c.r, i]).sort((a, b) => a[0] - b[0])[0][1];
    /* tricks */
    if (run.tricks.length && !G.rule(run).noTricks && Math.random() < (o.trickRate || 0.35)) {
      const i = Math.floor(Math.random() * run.tricks.length), sel = [{ place: 'hole', i: lowI }];
      const hiSel = [{ place: 'hole', i: hole.map((c, k) => [c.r, k]).sort((a, b) => b[0] - a[0])[0][1] }];
      const s = ['copy', 'spray', 'varnish'].includes(run.tricks[i]) ? hiSel : sel;
      if (!G.trickOk(run, i, s)) { events(run, G.trick(run, i, s), 'trick'); continue; }
    }
    const boardR = h.board.map(id => G.card(run, id).r), useless = hole.map((c, i) => i).filter(i => !boardR.includes(hole[i].r) && !hole.some((d, j) => j !== i && d.r === hole[i].r));
    const burn = list => events(run, G.burn(run, list.slice(0, 2).map(i => ({ place: 'hole', i }))), 'burn');
    if (h.stage === 'pre') {
      if (G.canRaise(run) && (eq >= 0.555 || (h.dark && eq > 0.45))) { events(run, G.raise(run), 'raise'); continue; }
      if (G.canBurn(run) && eq < 0.49) { burn(hole.filter(c => c.r < 11).length === 2 ? hole.map((c, i) => i).slice(0, 2) : [lowI]); continue; }
      events(run, G.check(run), 'check');
    } else if (h.stage === 'flop') {
      if (G.canRaise(run) && eq >= 0.58) { events(run, G.raise(run), 'raise'); continue; }
      if (G.canBurn(run) && eq < 0.42 && useless.length) { burn(useless.length === 2 && hole.every(c => c.r < 11) ? useless : [useless.sort((a, b) => hole[a].r - hole[b].r)[0]]); continue; }
      if (G.canCheck(run)) events(run, G.check(run), 'check');
      else events(run, eq >= 0.4 ? G.raise(run) : G.fold(run), 'fold');
    } else {
      if (G.canRaise(run) && eq >= 0.36) { events(run, G.raise(run), 'raise'); continue; }
      if (G.canBurn(run) && useless.length) { burn([useless.sort((a, b) => hole[a].r - hole[b].r)[0]]); continue; }
      events(run, G.canRaise(run) && eq > 0.27 ? G.raise(run) : G.fold(run), 'fold');
    }
  }
  if (guard >= 40) throw new Error('hand never ends, seed ' + run.seed);
  if (h.result === 'win') { const x = h.total / h.ante; o.hit = o.hit ? o.hit * 0.7 + x * 0.3 : x; }
  if (log) log(run);
}

const buffWorth = { hot: 5, loaded: 4, gilded: 4, lucky: 6, echo: 5, ghost: 5, magnet: 5, sticky: 4, wild: 4, glass: 7, cursed: 7 };
function offerWorth(run, o) {
  switch (o.type) {
    case 'charm': return run.charms.length < G.slots(run) ? 6 + WORTH[o.id] * 2 : 0;
    case 'trick': return run.tricks.length < G.trickSlots(run) ? 6 : 0;
    case 'sheet': return [5, 12, 12, 7, 6, 6, 6, 3, 2, 3, 3, 3, 3][o.cat];
    case 'rank': return o.bs.reduce((a, b) => a + buffWorth[b], 0) * o.rs.reduce((a, r) => a + 1 + r / 20 + 0.15 * Math.max(...run.deck.filter(c => c.r === r).map(c => RR.buffsOn(c).length)), 0);
    case 'add': return o.cards.length * 3 + o.cards[0].r / 4 + RR.buffsOn(o.cards[0]).reduce((a, b) => a + buffWorth[b], 0) / 2;
    case 'some': return buffWorth[o.b] * o.ids.length / 4;
    case 'cut': return 5; case 'promote': return 8; case 'suit': return 20; case 'level': return 9;
  }
  return 1;
}
const best = (run, list, f) => { let b = -1, v = -1; list.forEach((o, i) => { const w = o ? f(run, o) * (0.7 + 0.6 * Math.random()) : -1; if (w > v) { v = w; b = i; } }); return [b, v]; };
const PERKW = { bracelet: 20, match: 14, buyin: 13, shoe: 12, lowblind: 8, fine: 8, vip: 9, bounty: 8, early: 8, seat: 7, savings: 5, limit: 8, oflop: 1, obad: 1, ojack: 1, pocket: 5, browse: 3 };

function shopping(run) {
  let guard = 0;
  while (guard++ < 30) {
    if (run.offer && run.offer.kind === 'pack') {
      const list = run.offer.options;
      if (run.offer.pack === 'charms' && run.charms.length >= G.slots(run)) { /* no room: swap the weakest charm for a clearly better one, or sell the new one */
        const top = list.reduce((b, o, i) => WORTH[o.id] > WORTH[list[b].id] ? i : b, 0), weak = run.charms.slice().sort((a, b) => WORTH[a.id] - WORTH[b.id])[0];
        if (weak && WORTH[list[top].id] > WORTH[weak.id] + 2) G.sellCharm(run, weak.uid);
        if (G.takePack(run, top)) G.sellPick(run, top);
      } else if (run.offer.pack === 'tricks' && run.tricks.length >= G.trickSlots(run)) { /* the same with tricks: the dearer, the better */
        const cost = id => RR.TRICKS[id].cost, top = list.reduce((b, o, i) => cost(o.id) > cost(list[b].id) ? i : b, 0), low = run.tricks.reduce((b, id, i) => cost(id) < cost(run.tricks[b]) ? i : b, 0);
        if (cost(list[top].id) > cost(run.tricks[low])) G.sellTrick(run, low);
        if (G.takePack(run, top)) G.sellPick(run, top);
      } else { const [i] = best(run, list, offerWorth); if (G.takePack(run, i)) G.takePack(run, -1); }
      if (run.offer) throw new Error('the pack is still open, seed ' + run.seed);
      invariants(run, 'pack'); continue;
    }
    const s = run.shop, wish = [];
    s.items.forEach((it, i) => { if (!it) return; const c = G.price(run, it.cost); if (c <= run.cheddar) {
      if (it.type === 'charm' && run.charms.length >= G.slots(run)) {
        const w = run.charms.slice().sort((a, b) => WORTH[a.id] - WORTH[b.id])[0];
        if (WORTH[it.id] > WORTH[w.id] + 2) wish.push(['swap', i, 15, w.uid]);
      } else wish.push(['items', i, offerWorth(run, it) - c * 0.6]); } });
    s.packs.forEach((it, i) => { if (it && G.price(run, it.cost) <= run.cheddar) wish.push(['packs', i, it.id === 'tricks' && run.tricks.length >= G.trickSlots(run) ? 5 : it.id === 'charms' && run.charms.length >= G.slots(run) ? 6 : 8]); });
    if (s.perk && G.price(run, s.perk.cost) <= run.cheddar) wish.push(['perk', 0, PERKW[s.perk.id]]);
    wish.sort((a, b) => b[2] - a[2]);
    if (!wish.length || wish[0][2] < 4) { if (run.cheddar >= 14 + G.rollCost(run) && s.rolls < 4) { G.reroll(run); continue; } break; }
    const w = wish[0];
    if (w[0] === 'swap') { G.sellCharm(run, w[3]); G.buy(run, 'items', w[1]); } else G.buy(run, w[0], w[1]);
    invariants(run, 'shop');
  }
}

/* Plays one run. o: {seed, rat, stake, iters, floors, onTable, tune} */
function playRun(o) {
  o = Object.assign({ iters: 120 }, o);
  if (o.tune) Object.assign(RR.TUNE, o.tune);
  let run = G.newRun(o); const tables = [];
  if (o.give) { run.charms = []; for (const id of o.give) G.addCharm(run, id); }
  let guard = 0;
  while (guard++ < 2000) {
    if (o.save) run = JSON.parse(JSON.stringify(run)); /* a run must survive saving at any point */
    if (run.phase === 'start' || run.phase === 'draft') {
      const [i, v] = best(run, run.offer.options, offerWorth);
      if (!G.takeDraft(run, v > 0 ? i : -1)) G.takeDraft(run, -1);
      invariants(run, 'draft');
    } else if (run.phase === 'tables') {
      const bw = { cheddar: 5, trick: 3, sheet: 6, fancy: 6, charm: 7 };
      const [i] = best(run, run.offer.options, (r, x) => bw[x.bounty] || 1);
      G.sit(run, i); invariants(run, 'sit');
    } else if (run.phase === 'table') {
      const f = run.fight, at = { floor: run.floor, table: run.table, d: f.d, dmg: [], hands: 0, antes: 0, charms: run.charms.map(c => c.id) };
      while (!f.over) { playHand(run, o); at.hands++; at.antes += f.h.ante; if (f.h.result === 'win') at.dmg.push(f.h.total); if (at.hands > 200) throw new Error('table never ends ' + run.seed); }
      at.won = f.over === 'bust'; at.bank = f.bankMax; at.stack = f.stack; at.money = run.cheddar; tables.push(at);
      if (at.won) G.cashOut(run);
      if (at.won) invariants(run, 'cash');
    } else if (run.phase === 'cashout') G.afterCash(run);
    else if (run.phase === 'shop') { shopping(run); G.leaveShop(run); }
    else if (run.phase === 'won') { if (o.endless) G.afterWin(run); else return { run, tables, won: true }; }
    else return { run, tables, won: run.won };
    if (o.floors && run.floor >= o.floors) return { run, tables, won: false, stopped: true };
  }
  throw new Error('run never ends ' + run.seed);
}
module.exports = { RR, G, playRun, playHand, invariants, WORTH };
