/* River Rat - game: the run, the table, scoring, drafts and the shop.
   Every action changes the run at once and returns a list of events for the screen to play back. */
(function (root) {
'use strict';
const RR = root.RR;
const { H, rnd, irnd, pick, shuffle, weighted, evaluate, handKey, keyCat, contains, pips, lv } = RR;
const G = RR.G = {};

/* ---------- setup numbers (tuned with test/sim.js) ---------- */
RR.TUNE = {
  stack: 25, burns: 3, burnMax: 2, slots: 5, trickSlots: 2, cheddar: 5,
  bank: [[1000, 1400, 3000], [11000, 18000, 50000], [66000, 120000, 340000], [560000, 950000, 2500000], [6000000, 9500000, 14000000]],
  endless: 2.1, shuffleAt: 18,
  time: 5, spare: 2, fee: 1,   /* hands before overtime, cheddar for each one left over, and how much the fee grows with every hand of overtime */
  /* cheddar. The Rules page shows all of these, and test/cheddar.js checks every number there against what the game pays */
  busted: [4, 5, 7], upstairs: 1,   /* the first dealer of a floor, the second and the boss, and how much more from the second floor on */
  kept: 5, won: 2,                  /* 1 for every 5 chips you brought and every 2 you won. No limit */
  interest: 5, interestMax: 5,      /* 1 for every 5 you hold, up to 5 */
  overkill: 2, extra: 5, noRoom: 3, skip: 3, cheeseMax: 20,
  jackpot: 25, trickSale: 1,   /* what a trick of yours sells for */
  resale: 1                    /* a charm or trick straight out of its pack sells for this much less than the pack cost */
};
const T = RR.TUNE;

/* ---------- cards in the run ---------- */
const maps = new WeakMap();
function cardMap(run) {
  let m = maps.get(run);
  if (!m || m.size !== run.deck.length || m.rev !== run.deckRev) {
    m = new Map(run.deck.map(c => [c.id, c])); m.rev = run.deckRev; maps.set(run, m);
  }
  return m;
}
G.card = (run, id) => cardMap(run).get(id);
const cards = (run, ids) => ids.map(id => G.card(run, id));
function addCard(run, r, s, b) {
  const c = { id: run.nextId++, r, s, b: b || null, x: 0 };
  run.deck.push(c); run.deckRev++;
  return c;
}
/* A card can carry every buff there is. The same one again goes up a level, up to 3; the others stay as they are. */
function applyBuff(c, id, n) { c.b = Object.assign({}, c.b, { [id]: Math.min(3, lv(c, id) + (n || 1)) }); }
G.applyBuff = applyBuff;

/* ---------- charms, perks and other rule changes, added together ---------- */
function resolveCharm(run, i, depth) {
  const v = run.charms[i];
  if (!v) return null;
  const def = RR.CHARMS[v.id];
  if (def.copy) return (depth || 0) > 8 ? null : resolveCharm(run, i + 1, (depth || 0) + 1);
  return { def, v };
}
/* Charms at work, left to right. Copycat shows up as the one it copies, `at` is the charm that jiggles. */
G.active = function (run) {
  const out = [], h = run.fight && run.fight.h;
  for (let i = 0; i < run.charms.length; i++) {
    const at = run.charms[i];
    if (h && h.webbed === at.uid) continue;
    const r = resolveCharm(run, i);
    if (r) out.push({ def: r.def, v: r.v, at, copied: r.v !== at });
  }
  return out;
};
const GOOD_RULES = ['xray', 'maxRank'];
G.rule = function (run) {
  const f = run.fight;
  if (!f) return {};
  const D = RR.DEALERS[f.d];
  const base = D.phases ? D.phases[f.life].rule : D.rule;
  if (!run.charms.some(c => c.id === 'key') || (f.h && f.h.webbed && run.charms.some(c => c.id === 'key' && c.uid === f.h.webbed))) return base;
  const kept = {};
  for (const k of GOOD_RULES) if (base[k]) kept[k] = base[k];
  return kept;
};
G.mods = function (run) {
  const m = { burns: 0, stack: 0, hole: 0, pre: 0, flop: 0, river: 0, xray: 0, qual: 0, tie: 0, burnBoard: 0, insured: 0,
    comp: 0, anteUp: 0, tripsTwo: 0, luck: 0, draft: 0, off: 0, pct: 0, rollOff: 0, freeRoll: 0, interestX: 0, interestCap: 0,
    slots: 0, trickSlots: 0, shoe: 0, bounty: 0, early: 0, time: 0, save: 0, towel: 0, twice: 0, phoenix: 0, dark: 0, tail: 0,
    guide: 0, mice: 0, bigBlind: 0, lowBlind: 0, safeGlass: 0, four: 0, gap: 0, smear: 0 };
  const add = o => { if (o) for (const k in o) m[k] = (m[k] || 0) + o[k]; };
  for (const a of G.active(run)) add(a.def.mod);
  for (const p in run.perks) for (let i = 0; i < run.perks[p]; i++) add(RR.PERKS[p].mod);
  add(RR.RATS[run.rat].mod);
  for (let i = 1; i <= run.stake; i++) add(RR.STAKES[i].mod);
  const r = G.rule(run);
  if (r.pre) m.pre += r.pre;
  if (r.qual) m.qual += r.qual;
  if (r.xray) m.xray += r.xray;
  return m;
};
G.slots = run => T.slots + G.mods(run).slots;
G.trickSlots = run => T.trickSlots + G.mods(run).trickSlots;
G.handMods = m => ({ four: !!m.four, gap: !!m.gap, smear: !!m.smear });
G.level = (run, cat) => run.pay[cat] || 1;
G.payFor = function (run, cat) {
  const p = RR.PAY[cat], l = G.level(run, cat) - 1;
  return [p.base[0] + p.step[0] * l, p.base[1] + p.step[1] * l];
};

/* ---------- a new run ---------- */
G.newRun = function (o) {
  o = o || {};
  const rat = RR.RATS[o.rat] ? o.rat : 'river', R = RR.RATS[rat];
  const run = {
    v: 2, seed: o.seed || RR.newSeed(), rat, stake: o.stake || 0, daily: o.daily || null, tutorial: !!o.tutorial,
    rc: {}, nextId: 1, deckRev: 0, floor: 0, table: 0, tables: 0,
    deck: [], charms: [], tricks: [], perks: {}, pay: {}, played: {},
    cheddar: R.cheddar || T.cheddar, ante: 1, side: { trips: 0, pockets: 0, flop: 0, bad: 0, jackpot: 0 },
    open: { trips: 1, pockets: 1 }, jackpot: T.jackpot,
    pool: o.pool || RR.CHARM_IDS.slice(), seen: [], bosses: [],
    phase: 'start', offer: null, shop: null, fight: null, cash: null, won: false, endless: false,
    stats: { hands: 0, wins: 0, best: 0, bestName: '', burned: 0, spent: 0, busted: 0, folds: 0, oneShot: 0, sideWon: 0, sideBet: 0, w72: 0, wHigh: 0, wA8: 0, wNuts: 0, lPre: 0, wPre: 0, wRiver: 0, wFlush: 0, wStr: 0, wBlind: 0, twoSides: 0, buffed: 0, cheddar: 0, fullCharms: 0, floor: 0, runsWon: 0, stakeWon: 0, handCounts: {} }
  };
  for (let s = 0; s < 4; s++) for (let r = 2; r <= 14; r++) {
    if (R.deck === 'royal') { if (r <= 4) continue; addCard(run, r, s); if (r >= 11 && r <= 13) addCard(run, r, s); }
    else addCard(run, r, s);
  }
  if (R.buffed) for (const c of shuffle(run, 'lab', run.deck.slice()).slice(0, R.buffed)) applyBuff(c, G.randomBuff(run, 'lab'));
  for (const t of R.tricks || []) run.tricks.push(t);
  run.bosses = shuffle(run, 'bosses', RR.DEALER_IDS.filter(id => RR.DEALERS[id].boss && !RR.DEALERS[id].final));
  /* the very first run offers charms that show how scoring works */
  const first = run.tutorial ? shuffle(run, 'start', ['thumb', 'smallball', 'paint', 'cheeseboard', 'snowball', 'pockets']).slice(0, 3) : G.rollCharms(run, 'start', 3, [6, 5, 0, 0]);
  run.offer = { kind: 'start', options: first.map(id => ({ type: 'charm', id })) };
  return run;
};
/* any buff this card could still use */
G.randomBuff = function (run, key, c) { const open = RR.BUFF_IDS.filter(b => !c || lv(c, b) < 3); return weighted(run, key, open.length ? open : RR.BUFF_IDS, b => RR.BUFFS[b].w); };

/* Distinct charms you don't own yet, picked by rarity weights. */
G.rollCharms = function (run, key, n, weights) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const free = run.pool.filter(id => out.indexOf(id) < 0 && !run.charms.some(c => c.id === id) && !(run.shop && run.shop.items.some(x => x && x.type === 'charm' && x.id === id)));
    if (!free.length) break;
    const rars = [0, 1, 2, 3].filter(r => weights[r] > 0 && free.some(id => RR.CHARMS[id].rar === r));
    const list = rars.length ? (r => free.filter(id => RR.CHARMS[id].rar === r))(weighted(run, key, rars, r => weights[r])) : free;
    out.push(pick(run, key, list));
  }
  return out;
};
G.addCharm = function (run, id) {
  if (run.charms.length >= G.slots(run)) return false;
  const def = RR.CHARMS[id], c = { uid: run.nextId++, id };
  if (def.n != null) c.n = def.n;
  run.charms.push(c);
  if (run.charms.length >= G.slots(run)) run.stats.fullCharms = 1;
  return c;
};
G.sellPrice = c => Math.max(1, Math.floor(RR.CHARMS[c.id].cost / 2));
G.sellCharm = function (run, uid) {
  const i = run.charms.findIndex(c => c.uid === uid);
  if (i < 0) return 0;
  const v = G.sellPrice(run.charms[i]);
  run.charms.splice(i, 1); gain(run, v); if (G.betting(run)) G.fit(run);
  return v;
};
G.sellTrick = function (run, i) {
  if (!run.tricks[i]) return 0;
  run.tricks.splice(i, 1); gain(run, T.trickSale);
  return T.trickSale;
};
/* no slot left for one more 'charm' or 'trick' */
G.full = (run, type) => type === 'charm' ? run.charms.length >= G.slots(run) : type === 'trick' ? run.tricks.length >= G.trickSlots(run) : false;
G.moveCharm = function (run, uid, to) {
  const i = run.charms.findIndex(c => c.uid === uid);
  if (i < 0) return;
  const c = run.charms.splice(i, 1)[0];
  run.charms.splice(Math.max(0, Math.min(run.charms.length, to)), 0, c); if (G.betting(run)) G.fit(run);
};
function gain(run, v) {
  run.cheddar = Math.max(0, run.cheddar + v);
  run.stats.cheddar = Math.max(run.stats.cheddar, run.cheddar);
}
G.gain = gain;
/* Money earned mid-hand: added now, shown by an event. */
G.pay = function (run, f, v, src) { gain(run, v); if (f && f.ev) f.ev.push({ t: 'money', v, src, now: run.cheddar }); };

/* ---------- choosing a table ---------- */
G.bankroll = function (run, id, table, life) {
  const D = RR.DEALERS[id], fl = Math.min(run.floor, 4), t = table == null ? run.table : table;
  let b = T.bank[fl][t] * D.bank;
  if (D.final && life != null) b *= [0.55, 0.8, 1][life];
  if (run.floor > 4) b *= Math.pow(T.endless, (run.floor - 5) * 3 + t + 1);
  if (RR.RATS[run.rat].bank) b *= RR.RATS[run.rat].bank;
  for (let i = 1; i <= run.stake; i++) if (RR.STAKES[i].bank) b *= RR.STAKES[i].bank;
  const step = b > 1e6 ? 10000 : b > 1e5 ? 1000 : b > 1e4 ? 100 : 10;
  return Math.round(b / step) * step;
};
G.bossFor = function (run, floor) {
  if (floor % 5 === 4) return 'cat';
  const free = run.bosses.filter(id => RR.DEALERS[id].from <= floor);
  /* The boss order is fixed by the seed, so the screen can warn you at the start of a floor. */
  const used = [];
  for (let i = 0; i <= floor; i++) {
    if (i % 5 === 4) continue;
    const next = run.bosses.find(id => used.indexOf(id) < 0 && RR.DEALERS[id].from <= i) || free[i % free.length];
    used.push(next);
  }
  return used[used.length - 1];
};
G.rollTables = function (run) {
  run.phase = 'tables';
  if (run.table === 2) { run.offer = { kind: 'tables', options: [{ d: G.bossFor(run, run.floor), bounty: null }] }; return; }
  if (run.tutorial && run.floor === 0 && run.table === 0) { run.offer = { kind: 'tables', options: [{ d: 'fish', bounty: 'cheddar' }] }; run.seen.push('fish'); return; }
  const fl = Math.min(run.floor, 4);
  let free = RR.DEALER_IDS.filter(id => { const D = RR.DEALERS[id]; return !D.boss && D.from <= fl && fl <= D.to && run.seen.indexOf(id) < 0; });
  if (free.length < 2) { run.seen = []; free = RR.DEALER_IDS.filter(id => { const D = RR.DEALERS[id]; return !D.boss && D.from <= fl && fl <= D.to; }); }
  const a = pick(run, 'tables', free), b = pick(run, 'tables', free.filter(x => x !== a));
  const bounties = shuffle(run, 'tables', Object.keys(RR.BOUNTIES));
  run.offer = { kind: 'tables', options: [{ d: a, bounty: bounties[0] }, { d: b, bounty: bounties[1] }] };
};

/* ---------- sitting down ---------- */
G.sit = function (run, i) {
  if (run.phase !== 'tables' || !run.offer) return run.fight;
  const o = run.offer.options[i], D = RR.DEALERS[o.d];
  run.fight = null;
  const f = run.fight = { d: o.d, bounty: o.bounty, life: 0, hand: 0, wins: 0, losses: 0, burnsUsed: 0, types: [], lastType: -1, comped: 0, juiced: 0, lostAnte: 0, saved: 0, twiceUsed: 0, h: null, shoe: [], muck: [], over: '' };
  if (run.seen.indexOf(o.d) < 0) run.seen.push(o.d);
  const m = G.mods(run);
  f.bankMax = f.bank = G.bankroll(run, o.d, run.table, D.final ? 0 : null);
  f.stackMax = Math.max(4, T.stack + m.stack);
  f.stack = f.start = G.rule(run).half ? Math.ceil(f.stackMax / 2) : f.stackMax;
  f.burns = Math.max(0, T.burns + m.burns);
  f.shoe = shuffle(run, 'shoe', run.deck.map(c => c.id));
  run.phase = 'table'; run.offer = null;
  G.fit(run);
  return f;
};

/* ---------- drawing cards ---------- */
function draw(run, test) {
  const f = run.fight;
  if (!f.shoe.length) reshuffle(run);
  let k = f.shoe.length - 1;
  if (test) { while (k >= 0 && !test(G.card(run, f.shoe[k]))) k--; if (k < 0) k = f.shoe.length - 1; }
  return f.shoe.splice(k, 1)[0];
}
function reshuffle(run) {
  const f = run.fight;
  f.shoe = shuffle(run, 'shoe', f.shoe.concat(f.muck.filter(id => G.card(run, id))));
  f.muck = [];
}
function drawHole(run, m, first) {
  const f = run.fight;
  if (first && m.shoe && f.shoe.some(id => G.card(run, id).b)) return draw(run, c => c.b);
  if (f.shoe.some(id => lv(G.card(run, id), 'magnet')) && rnd(run, 'magnet') < 0.4) return draw(run, c => lv(c, 'magnet'));
  return draw(run);
}
function drawDealer(run) {
  const r = G.rule(run), h = run.fight.h, n = 2 + (r.hole || 0);
  h.dealer = [];
  while (h.dealer.length < n) {
    let id;
    if (r.maxRank) id = draw(run, c => c.r <= r.maxRank);
    else if (r.ace && !h.dealer.length) id = draw(run, c => c.r === 14);
    else if (r.pair && h.dealer.length) { const q = G.card(run, h.dealer[0]).r; id = draw(run, c => c.r === q); }
    else id = draw(run);
    h.dealer.push(id);
  }
}
function seeDealer(run, m) {
  const h = run.fight.h;
  h.seen = h.dealer.slice(0, Math.min(h.dealer.length, m.xray));
}

/* ---------- bets ---------- */
/* One pile of chips pays for everything. You choose the Ante and the Blind matches it; side bets take whatever you like.
   The one rule: enough stays behind for the smallest Play bet, so a hand you start is a hand you can finish. */
const PLAY = { pre: 4, flop: 2, river: 1 };
G.betting = run => { const f = run.fight; return !!(f && run.phase === 'table' && !f.over && (!f.h || f.h.stage === 'end')); };
G.blindFor = (run, ante) => ante * (G.rule(run).bigBlind ? 2 : 1);
/* chips a hand takes for each chip of Ante: the Ante, the Blind and the last Play bet on offer */
G.perAnte = run => 1 + G.blindFor(run, 1) + (G.rule(run).noRiver ? PLAY.flop : PLAY.river);
/* Table time: so many hands, then it's overtime and every hand costs a fee that keeps growing. It always leaves you enough to play. */
G.time = run => T.time + G.mods(run).time;
G.timeLeft = run => Math.max(0, G.time(run) - run.fight.hand);
G.fee = function (run) { const f = run.fight, over = f.hand + 1 - G.time(run); return over > 0 ? Math.max(0, Math.min(over * T.fee, f.stack - G.perAnte(run))) : 0; };
G.purse = run => run.fight.stack - G.fee(run); /* chips you can bet with */
G.sideTotal = run => RR.SIDE_IDS.reduce((sum, k) => sum + (run.open[k] ? run.side[k] : 0), 0);
G.maxAnte = run => Math.floor((G.purse(run) - G.sideTotal(run)) / G.perAnte(run));
G.maxSide = (run, id) => G.purse(run) - run.ante * G.perAnte(run) - G.sideTotal(run) + run.side[id];
/* The lowest Ante is 1, unless the dealer or the stake raises it. Never more than you can pay. */
G.minAnte = function (run) {
  const f = run.fight; let every = 0;
  for (let i = 1; i <= run.stake; i++) every = RR.STAKES[i].minEvery || every;
  every = G.rule(run).charge || every;
  return Math.max(1, Math.min(1 + (every ? Math.floor(f.hand / every) : 0), Math.floor(G.purse(run) / G.perAnte(run))));
};
/* Bets stay where you left them. When the stack can't carry them any more they come down, side bets first. */
G.fit = function (run) {
  const per = G.perAnte(run), purse = G.purse(run);
  run.ante = Math.max(G.minAnte(run), Math.min(run.ante, Math.floor(purse / per)));
  let left = Math.max(0, purse - run.ante * per);
  for (const k of RR.SIDE_IDS) { run.side[k] = run.open[k] ? Math.min(run.side[k], left) : 0; left -= run.side[k]; }
};
/* Put v chips on a circle, or as many as fit. Returns how many are on it now. The Ante and the Blind move together. */
G.bet = function (run, id, v) {
  const main = id === 'ante' || id === 'blind';
  if (!G.betting(run) || (!main && !run.open[id])) return main ? run.ante : 0;
  if (main) return (run.ante = Math.max(G.minAnte(run), Math.min(v, G.maxAnte(run))));
  return (run.side[id] = Math.max(0, Math.min(v, G.maxSide(run, id))));
};
/* chips on the table, and what is left in front of you while you are still placing them */
G.placed = run => run.ante + G.blindFor(run, run.ante) + G.sideTotal(run);
G.inFront = run => run.fight.stack - (G.betting(run) ? G.placed(run) + G.fee(run) : 0);

/* ---------- a hand ---------- */
G.deal = function (run) {
  const f = run.fight, ev = f.ev = [];
  if (!G.betting(run) || f.stack < G.perAnte(run)) return done(run, ev);
  G.fit(run);
  const fee = G.fee(run);
  if (fee) { f.stack -= fee; ev.push({ t: 'chips', v: -fee, now: f.stack, why: 'Overtime' }); }
  f.hand++; run.stats.hands++;
  const h = f.h = { stage: 'pre', ante: run.ante, blind: G.blindFor(run, run.ante), play: 0, hole: [], board: [], dealer: [], seen: [], extra: [], next: [], burnedIds: [], checks: 0, burned: 0, raise: 0, raisedAt: '', catAtRaise: null, side: {}, paid: {}, gone: {}, comped: 0, fee, squeezed: 0, sideHits: 0, riding: 0, sideWon: 0,
    hideHole: 0, hideFlop: 0, dark: 0, stink: -1, webbed: 0, snuffed: 0, double: 0, penny: 0, spike: 0, sizes: null, result: '', choose: null };
  for (const k of RR.SIDE_IDS) if (run.open[k] && run.side[k]) { h.side[k] = h.paid[k] = run.side[k]; h.riding += run.side[k]; }
  f.stack -= h.ante + h.blind + h.riding; run.stats.sideBet += h.riding;
  ev.push({ t: 'bets', ante: h.ante, blind: h.blind, side: Object.assign({}, h.side), now: f.stack });
  if (run.open.jackpot) run.jackpot += 1 + (h.side.jackpot || 0);
  if (f.shoe.length < T.shuffleAt) { reshuffle(run); ev.push({ t: 'shuffle' }); }
  const r = G.rule(run);
  if (r.web && run.charms.length) { h.webbed = pick(run, 'web', run.charms).uid; ev.push({ t: 'web', uid: h.webbed }); }
  h.easy = G.easing(run);
  if (r.stink) { h.stink = irnd(run, 'stink', 4); ev.push({ t: 'stink', s: h.stink }); }
  if (r.chaos) { h.sizes = { pre: 2 + irnd(run, 'chaos', 7), flop: 1 + irnd(run, 'chaos', 5), river: 1 + irnd(run, 'chaos', 4) }; ev.push({ t: 'chaos', sizes: h.sizes }); }
  const m = G.mods(run);
  for (let i = 0; i < 2 + m.hole; i++) h.hole.push(drawHole(run, m, i === 0));
  drawDealer(run); seeDealer(run, m);
  if (r.hideHole) h.hideHole = 1;
  if (m.dark) h.dark = 1;
  ev.push({ t: 'deal', hole: h.hole.slice(), dealer: h.dealer.slice(), seen: h.seen.slice(), hideHole: h.hideHole, dark: h.dark });
  if (!h.hideHole && !h.dark) payPockets(run, ev);
  return done(run, ev);
};
function done(run, ev) { run.fight.ev = null; return ev; }

/* ---------- side bets ---------- */
/* Which line of the pay table a hand is on, -1 for none. */
const tripsRow = cat => cat < H.TRIPS ? -1 : Math.min(cat - H.TRIPS, 6), badRow = cat => cat < H.TRIPS ? -1 : Math.min(cat - H.TRIPS, 5);
G.pocketsRow = function (a, b) {
  const hi = Math.max(a.r, b.r), lo = Math.min(a.r, b.r), su = a.s === b.s || lv(a, 'wild') || lv(b, 'wild');
  if (hi === lo) return hi === 14 ? 6 : hi >= 11 ? 2 : 0;
  if (hi !== 14 || lo < 11) return -1;
  return lo === 13 ? (su ? 5 : 3) : su ? 4 : 1;
};
G.flopRow = function (a, b, c) {
  const k = [a.r, b.r, c.r].sort((x, y) => x - y);
  let suits = 15; for (const x of [a, b, c]) suits &= lv(x, 'wild') ? 15 : 1 << x.s;
  const st = (k[1] === k[0] + 1 && k[2] === k[1] + 1) || (k[0] === 2 && k[1] === 3 && k[2] === 14);
  return st && suits ? 4 : k[0] === k[2] ? 3 : st ? 2 : suits ? 1 : k[0] === k[1] || k[1] === k[2] ? 0 : -1;
};
/* Side bets pay the same odds whatever is in your deck. Two charms make some hands so easy that a side bet pays only 1 to 1 on them
   (`easy` in content.js), and these are the ones you have. A hand keeps the odds it was dealt with, also when you sell the charm halfway. */
G.easing = function (run) {
  const h = run.fight && run.fight.h, live = h && h.stage !== 'end', out = [];
  if (live && h.easy) return h.easy;
  run.charms.forEach((c, i) => {
    const r = live && h.webbed === c.uid ? null : resolveCharm(run, i);
    if (r && r.def.easy && out.indexOf(r.def.id) < 0) out.push(r.def.id);
  });
  return out;
};
G.sideOdds = function (run) {
  const odds = {};
  for (const k of RR.SIDE_IDS) if (!RR.SIDES[k].pot) odds[k] = RR.SIDES[k].rows.map(r => r[1]);
  for (const id of G.easing(run)) { const E = RR.CHARMS[id].easy; for (const k in E) for (const i of E[k]) odds[k][i] = 1; }
  return odds;
};
/* Winnings are chips, on top of the chips you bet. */
function sideWins(run, ev, id, name, rate, win) {
  const f = run.fight, h = f.h, stake = h.side[id];
  h.side[id] = h.paid[id] = 0; h.sideHits++; h.sideWon += win; run.stats.sideWon += win; f.stack += win;
  if (h.sideHits === 2) run.stats.twoSides++;
  ev.push({ t: 'side', id, name, rate, stake, win, now: f.stack });
  hook(run, ev, 'side', id, win);
}
function sideLoses(run, ev, id) {
  const f = run.fight, h = f.h, stake = h.side[id], back = G.mods(run).comp ? Math.min(stake, 5 - f.comped) : 0;
  h.side[id] = h.paid[id] = 0; f.comped += back; f.stack += back; run.stats.sideBet -= back;
  if (h.gone) { h.gone[id] = stake - back; h.comped += back; } /* Misdeal can still undo it */
  ev.push({ t: 'sidelost', id, stake, back, now: f.stack });
}
/* the bet comes back without having won or lost */
function sideReturns(run, ev, id, v, lost) {
  const f = run.fight, h = f.h;
  h.side[id] = h.paid[id] = 0; f.stack += v; run.stats.sideBet -= v;
  ev.push({ t: 'sideback', id, v, lost: !!lost, now: f.stack });
}
/* A hand on the pay table always pays: the odds, plus the chips you bet. */
function sidePays(run, ev, id, row, name) {
  const stake = run.fight.h.side[id];
  if (!stake) return;
  if (row < 0) return sideLoses(run, ev, id);
  const rate = G.sideOdds(run)[id][row];
  sideWins(run, ev, id, name || RR.SIDES[id].rows[row][0], rate, stake * (1 + rate));
}
function payPockets(run, ev) { const c = cards(run, run.fight.h.hole); sidePays(run, ev, 'pockets', G.pocketsRow(c[0], c[1])); }
function payFlop(run, ev) { const c = cards(run, run.fight.h.board); sidePays(run, ev, 'flop', G.flopRow(c[0], c[1], c[2])); }
function payRiverSides(run, ev, me) {
  const h = run.fight.h;
  if (h.side.trips && me.cat === H.TWOP && G.mods(run).tripsTwo) sideReturns(run, ev, 'trips', h.side.trips);
  sidePays(run, ev, 'trips', tripsRow(me.cat), me.cat > H.ROYAL ? RR.HANDS[me.cat] : '');
  const stake = h.side.jackpot;
  if (stake) {
    const part = me.cat >= H.SF ? 1 : me.cat === H.QUADS ? 0.6 : me.cat === H.FULL ? 0.2 : 0;
    if (part) { /* your own chips come out of the pot first */
      const rest = run.jackpot - stake, take = Math.max(1, Math.floor(rest * part)); run.jackpot = part === 1 ? T.jackpot : Math.max(0, rest - take);
      sideWins(run, ev, 'jackpot', 'JACKPOT', Math.round(part * 100) + '%', stake + take);
    } else sideLoses(run, ev, 'jackpot');
  }
}
/* Bad Beat looks at the hand that is behind, also when you threw yours away. A tie has no loser. */
const payBadBeat = (run, ev, j) => sidePays(run, ev, 'bad', j.cmp ? badRow((j.cmp > 0 ? j.him : j.me).cat) : -1);
/* Side bets are bets on the cards, so a hand that ends early still owes them their cards: the rest of the board comes out.
   Says whether there is a whole board to settle on. */
function runOut(run, ev) {
  const h = run.fight.h;
  if (h.board.length === 5) return true;
  if (!RR.SIDE_IDS.some(k => h.side[k])) return false;
  ev.push({ t: 'runout' });
  if (!h.board.length) dealFlop(run, ev);
  dealRiver(run, ev);
  return true;
}

/* Growth hooks: fold, lose, win, burn, check, side. A returned string is shown over the charm. */
function hook(run, ev, name) {
  const args = Array.prototype.slice.call(arguments, 3), f = run.fight, h = f.h;
  for (const a of G.active(run)) {
    if (a.copied || !a.def[name]) continue;
    const say = a.def[name].apply(null, [run, f, h, a.v].concat(args));
    if (say) ev.push({ t: 'charm', uid: a.at.uid, say: String(say) });
  }
}

/* What can be done right now. */
G.canAct = run => { const f = run.fight, h = f && f.h; return !!(h && !f.over && !h.raise && !h.choose && h.stage !== 'end'); };
G.canCheck = run => G.canAct(run) && run.fight.h.stage !== 'river' && !(run.fight.h.stage === 'flop' && G.rule(run).noRiver);
G.canFold = run => G.canAct(run) && !G.canCheck(run);
G.canRaise = run => G.canAct(run) && !(run.fight.h.stage === 'river' && G.rule(run).noRiver) && run.fight.stack >= G.raiseCost(run, run.fight.h.stage);
G.canBurn = run => G.canAct(run) && run.fight.burns > 0 && !run.fight.h.dark;

/* Chips a fold costs right now, side bets aside. */
G.foldCost = function (run) {
  const f = run.fight, h = f.h, m = G.mods(run), home = m.guide ? h.blind : 0; let gone = h.ante + h.blind - home;
  const saved = m.early && f.hand === 1 ? Math.min(gone, 6) : 0; gone -= saved;
  return gone + Math.min(f.stack + home + saved, (h.double ? gone : 0) + (G.rule(run).sting || 0));
};

/* What the Blind adds to your winnings, for each chip on the Ante, when you win with this type of hand. */
const blindTimes = (run, m) => (1 + 2 * m.bigBlind) * (G.rule(run).bigBlind ? 2 : 1);
function blindBase(m, cat) {
  const v = RR.BLIND[cat] || (m.lowBlind && cat >= H.TWOP ? 1 : 0);
  return v + (m.mice && contains(cat, H.TRIPS) ? 5 * m.mice : 0);
}
G.blindPay = function (run, cat) { const m = G.mods(run); return blindBase(m, cat) * blindTimes(run, m); };

/* How hard a raise hits on this street, in Antes. next = the coming hand, whose surprises nobody knows yet. */
G.raiseSize = function (run, stage, next) {
  const h = next ? {} : run.fight.h, m = G.mods(run);
  let v = h.sizes ? h.sizes[stage] : PLAY[stage];
  if (stage === 'pre' && (next ? m.dark : h.dark)) v = Math.max(8, v);
  v += m[stage] + (m.tail ? run.fight.wins * m.tail : 0);
  return Math.max(1, v);
};
/* What it costs: 4, 2 or 1 times the Ante, less when the raise itself is smaller. Size you get from charms is free. */
G.raiseX = (run, stage, next) => Math.min(PLAY[stage], G.raiseSize(run, stage, next));
G.raiseCost = (run, stage) => G.raiseX(run, stage) * run.fight.h.ante;
/* While you are betting: the biggest raise the chips you keep can pay for. */
G.reach = function (run) { const left = G.inFront(run); return ['pre', 'flop', 'river'].map(s => G.raiseX(run, s, true)).find(x => x * run.ante <= left) || 0; };

function boardDraw(run, n) {
  const h = run.fight.h, out = [];
  while (out.length < n) out.push(h.next.length ? h.next.shift() : draw(run));
  return out;
}
function dealFlop(run, ev) {
  const f = run.fight, h = f.h, r = G.rule(run);
  h.board = boardDraw(run, 3);
  if (r.hideFlop) h.hideFlop = 1;
  ev.push({ t: 'board', ids: h.board.slice(), from: 0, hide: h.hideFlop });
  if (h.hideHole) { h.hideHole = 0; ev.push({ t: 'unhide', place: 'hole', i: 1 }); payPockets(run, ev); }
  if (h.dark) { h.dark = 0; ev.push({ t: 'peeked' }); payPockets(run, ev); }
  payFlop(run, ev);
  if (r.fox) {
    const [a, b] = cards(run, h.dealer), lo = a.r <= b.r ? 0 : 1, low = lo ? b : a;
    if (a.r !== b.r && !cards(run, h.board).some(c => c.r === low.r)) {
      const old = h.dealer[lo], now = draw(run);
      h.dealer[lo] = now; h.burnedIds.push(old);
      const k = h.seen.indexOf(old); if (k >= 0) h.seen[k] = now;
      ev.push({ t: 'swapdealer', i: lo, old, now, seen: k >= 0 });
    }
    h.foxDone = 1;
  }
}
function dealRiver(run, ev) {
  const h = run.fight.h, two = boardDraw(run, 5 - h.board.length);
  const from = h.board.length;
  h.board = h.board.concat(two);
  if (h.hideFlop) { h.hideFlop = 0; ev.push({ t: 'unhide', place: 'board', i: 0 }); }
  ev.push({ t: 'board', ids: two, from });
}

G.peekHole = function (run) {
  const h = run.fight.h, ev = [];
  if (!h.dark) return ev;
  run.fight.ev = ev;
  h.dark = 0; ev.push({ t: 'peeked' });
  if (!h.hideHole) payPockets(run, ev);
  return done(run, ev);
};

G.check = function (run) {
  const f = run.fight, h = f.h, ev = f.ev = [];
  if (!G.canCheck(run)) return done(run, ev);
  h.checks++;
  const r = G.rule(run);
  if (r.squeeze && f.stack - r.squeeze >= h.ante) { f.stack -= r.squeeze; h.squeezed = (h.squeezed || 0) + r.squeeze; ev.push({ t: 'chips', v: -r.squeeze, now: f.stack, why: 'Squeezed' }); } /* never the chips for your last raise */
  ev.push({ t: 'check' });
  if (h.stage === 'pre') { dealFlop(run, ev); h.stage = 'flop'; }
  else { dealRiver(run, ev); h.stage = 'river'; }
  return done(run, ev);
};

/* picks: [{place:'hole'|'board', i}] */
G.burnable = (run, p) => { const h = run.fight.h; return p.place === 'hole' ? p.i < h.hole.length : p.i < h.board.length && !!G.mods(run).burnBoard && !(p.i === 0 && h.hideFlop); };
G.burn = function (run, picks) {
  const f = run.fight, h = f.h, ev = f.ev = [], m = G.mods(run), r = G.rule(run);
  picks = picks.filter(p => G.burnable(run, p)).slice(0, T.burnMax);
  if (!G.canBurn(run) || !picks.length) return done(run, ev);
  f.burns--; f.burnsUsed++; h.burned++;
  const burnt = [];
  ev.push({ t: 'burnstart', left: f.burns });
  for (const p of picks) {
    const row = h[p.place], old = row[p.i], now = p.place === 'hole' ? drawHole(run, m, false) : draw(run);
    row[p.i] = now; h.burnedIds.push(old); burnt.push(G.card(run, old));
    if (r.digs) h.extra.push(old);
    ev.push({ t: 'burn', place: p.place, i: p.i, old, now, hidden: p.place === 'hole' && p.i === 1 && h.hideHole, dug: !!r.digs });
  }
  run.stats.burned += picks.length;
  if (m.phoenix && !h.phoenixed) { h.phoenixed = 1; const c = G.card(run, h[picks[0].place][picks[0].i]); applyBuff(c, 'hot'); ev.push({ t: 'buffed', id: c.id, b: 'hot', l: lv(c, 'hot') }); }
  hook(run, ev, 'burn', picks.length, burnt);
  return done(run, ev);
};

G.fold = function (run) {
  const f = run.fight, h = f.h, ev = f.ev = [];
  if (!G.canFold(run)) return done(run, ev);
  const m = G.mods(run);
  h.result = 'fold'; run.stats.folds++; f.losses++;
  /* folding gives up the Ante and the Blind. Side bets are settled on the cards, the same as in a hand you play out */
  const early = h.board.length < 5, j = runOut(run, ev) ? judge(run, m) : null;
  if (j) payRiverSides(run, ev, j.me);
  ev.push(j ? { t: 'fold', me: j.me.key, him: j.him.key, suit: j.him.suit, early } : { t: 'fold' });
  if (j) payBadBeat(run, ev, j);
  hook(run, ev, 'fold');
  settle(run, ev, 'fold', m);
  healDealer(run, ev);
  endHand(run, ev);
  return done(run, ev);
};

G.raise = function (run) {
  const f = run.fight, h = f.h, ev = f.ev = [];
  if (!G.canRaise(run)) return done(run, ev);
  const m = G.mods(run);
  h.play = G.raiseCost(run, h.stage); h.raise = G.raiseSize(run, h.stage); h.raisedAt = h.stage; h.wasDark = h.dark; f.stack -= h.play; h.allin = f.stack ? 0 : 1;
  h.catAtRaise = keyCat(handKey(cards(run, h.hole.concat(h.board)), h.hole.length + h.board.length, G.handMods(m)));
  ev.push({ t: 'raise', v: h.raise, at: h.stage, cost: h.play, now: f.stack, allin: h.allin });
  if (h.dark) { h.dark = 0; ev.push({ t: 'peeked' }); if (!h.hideHole) payPockets(run, ev); }
  if (h.board.length < 3) dealFlop(run, ev);
  if (h.board.length < 5) dealRiver(run, ev);
  showdown(run, ev);
  return done(run, ev);
};

/* ---------- showdown ---------- */
function dealerHand(run) {
  const f = run.fight, h = f.h, r = G.rule(run);
  let mine = cards(run, h.dealer);
  if (h.spike) { mine = [mine.slice().sort((a, b) => a.r - b.r)[0]]; }
  mine = mine.concat(cards(run, h.extra)).filter(c => c && !lv(c, 'ghost'));
  let suit = -1;
  if (r.chameleon) {
    const cnt = [0, 0, 0, 0];
    cards(run, h.board).forEach(c => cnt[c.s]++);
    suit = 0; for (let s = 1; s < 4; s++) if (cnt[s] > cnt[suit]) suit = s;
    mine = mine.map(c => ({ id: c.id, r: c.r, s: suit, b: null, x: 0 }));
  }
  const all = mine.concat(cards(run, h.board).filter(c => !lv(c, 'ghost')));
  const e = evaluate(all.map(c => lv(c, 'wild') ? { id: c.id, r: c.r, s: c.s, b: null } : c), RR.NOMODS, mine.length);
  e.ids = e.best.map(i => all[i].id); e.suit = suit;
  return e;
}
/* Both hands, and who is ahead: 1 you, -1 the dealer, 0 nobody. */
function judge(run, m) {
  const h = run.fight.h, me = evaluate(cards(run, h.hole.concat(h.board)), G.handMods(m), h.hole.length), him = dealerHand(run);
  return { me, him, cmp: me.key > him.key || (me.key === him.key && m.tie) ? 1 : me.key < him.key ? -1 : 0 };
}
function showdown(run, ev) {
  const f = run.fight, h = f.h, m = G.mods(run), hm = G.handMods(m);
  let j = judge(run, m);
  const ids = h.hole.concat(h.board);
  const reveal = first => ev.push({ t: 'show', dealer: h.dealer.slice(), extra: h.extra.slice(), mine: j.me.cat, his: j.him.cat, mineBest: j.me.best.map(i => h.hole.concat(h.board)[i]), hisBest: j.him.ids, qualifies: j.him.cat >= H.PAIR + m.qual, cmp: j.cmp, suit: j.him.suit, spike: h.spike, again: !first });
  reveal(true);
  if (j.cmp < 0 && m.twice && !f.twiceUsed) {
    f.twiceUsed = 1;
    const old = h.board.splice(3, 2);
    h.burnedIds = h.burnedIds.concat(old);
    const two = [draw(run), draw(run)];
    h.board = h.board.concat(two);
    ev.push({ t: 'twice', old, ids: two });
    j = judge(run, m); reveal(false);
  }
  const { me, him, cmp } = j, qualifies = him.cat >= H.PAIR + m.qual;
  h.mineCat = me.cat; h.hisCat = him.cat; h.qualifies = qualifies;
  run.played[me.cat] = (run.played[me.cat] || 0) + 1;
  payRiverSides(run, ev, me);
  payBadBeat(run, ev, j);
  if (cmp > 0) win(run, ev, me, him, qualifies, m, hm);
  else if (cmp < 0) lose(run, ev, me, qualifies, m);
  else { h.result = 'push'; ev.push({ t: 'push' }); settle(run, ev, 'push', m); }
  endHand(run, ev);
}

function lose(run, ev, me, qualifies, m) {
  const f = run.fight, h = f.h, s = run.stats, r = G.rule(run);
  h.result = 'lose'; f.losses++;
  if (h.raisedAt === 'pre') s.lPre++;
  ev.push({ t: 'lose', qualifies });
  hook(run, ev, 'lose');
  settle(run, ev, 'lose', m);
  if (r.steal) { const v = Math.min(run.cheddar, r.steal); if (v) { gain(run, -v); ev.push({ t: 'money', v: -v, src: 'dealer', now: run.cheddar }); } }
  healDealer(run, ev);
}
function healDealer(run, ev) {
  const f = run.fight, r = G.rule(run);
  if (r.heal && f.bank < f.bankMax) { const v = Math.min(f.bankMax - f.bank, Math.round(f.bankMax * r.heal)); f.bank += v; ev.push({ t: 'heal', v, bank: f.bank }); }
}
/* The hand is over: the chips on the Ante, the Blind and Play come back or go to the dealer.
   Win and they all come back, and a dealer who qualifies pays the Ante 1 to 1. A dealer who doesn't gives the Ante back even when you lose. */
function settle(run, ev, how, m) {
  const f = run.fight, h = f.h, r = G.rule(run), lost = how === 'lose' || how === 'fold', safe = !lost || (how === 'lose' && m.towel && h.mineCat >= H.TWOP);
  const back = { ante: safe || (how === 'lose' && !h.qualifies) ? h.ante : 0, blind: safe || m.guide ? h.blind : 0, play: safe ? h.play : 0 };
  const won = how === 'win' && h.qualifies ? h.ante * (1 + m.anteUp) : 0;
  let gone = h.ante + h.blind + h.play - back.ante - back.blind - back.play, saved = 0, more = 0;
  if (m.insured && how === 'lose') saved = Math.floor(gone / 3);
  if (m.early && f.hand === 1) saved = Math.max(saved, Math.min(gone, 6));
  f.stack += back.ante + back.blind + back.play + saved + won; gone -= saved;
  if (!safe) {
    if (h.double) more += gone;
    if (r.sting) more += r.sting;
    if (how === 'lose') more += 2 * cards(run, h.hole.concat(h.board)).filter(c => lv(c, 'cursed')).length;
    more = Math.min(more, f.stack); f.stack -= more;
  }
  f.lostAnte = lost ? h.ante : how === 'win' ? 0 : f.lostAnte;
  ev.push({ t: 'settle', how, back, won, saved, gone, more, now: f.stack });
}
/* Too few chips for another hand: a charm or a drink may still help. */
function broke(run, ev) {
  const f = run.fight, m = G.mods(run), left = f.stack;
  if (m.save && !f.saved) { f.saved = 1; f.stack = 6; const c = run.charms.find(x => x.id === 'lastchip'); ev.push({ t: 'saved', uid: c && c.uid, v: 6 - left, now: 6 }); return; }
  const i = G.rule(run).noTricks ? -1 : run.tricks.indexOf('drink');
  if (i >= 0) { run.tricks.splice(i, 1); f.stack += 8; ev.push({ t: 'trick', id: 'drink' }, { t: 'chips', v: 8, now: f.stack }); return; }
  f.over = 'ruin';
}

/* ---------- scoring ---------- */
function win(run, ev, me, him, qualifies, m, hm) {
  const f = run.fight, h = f.h, s = run.stats, r = G.rule(run);
  const hole = cards(run, h.hole), board = cards(run, h.board), all = hole.concat(board);
  const bestIds = new Set(me.best.map(i => all[i].id));
  h.result = 'win'; f.wins++; s.wins++;
  s.handCounts[me.cat] = (s.handCounts[me.cat] || 0) + 1;
  if (h.raisedAt === 'pre') s.wPre++; if (h.raisedAt === 'river') s.wRiver++;
  if (contains(me.cat, H.FLU)) s.wFlush++; if (contains(me.cat, H.STR)) s.wStr++;
  if (me.cat === H.HC) s.wHigh++;
  if (hole.some(c => c.r === 7) && hole.some(c => c.r === 2)) s.w72++;
  if (all.some(c => c.r === 14) && all.some(c => c.r === 8)) s.wA8++;
  ev.push({ t: 'win', qualifies, cat: me.cat });

  const [P0, M0] = G.payFor(run, me.cat);
  const S = {
    run, f, h, P: P0, M: M0, B: blindBase(m, me.cat), cat: me.cat, dealerCat: him.cat, qualifies, hole, board, all, dealerCards: cards(run, h.dealer), me: hm, scoring: [], src: null,
    has: part => contains(me.cat, part),
    suit: (c, x) => lv(c, 'wild') > 0 || (hm.smear ? (c.s & 1) === (x & 1) : c.s === x),
    emit(o) { o.P = S.P; o.M = S.M; if (S.src) Object.assign(o, S.src); ev.push(o); },
    pot(v) { S.P += v; S.emit({ t: 'pot', v }); },
    mult(v) { S.M += v; S.emit({ t: 'mult', v }); },
    x(v) { S.M *= v; S.emit({ t: 'x', v }); },
    blind(v) { S.B += v; S.emit({ t: 'blindup', v }); },
    money(v) { gain(run, v); S.emit({ t: 'money', v, now: run.cheddar }); },
    chip(v) { f.stack += v; S.emit({ t: 'chips', v, now: f.stack }); },
    say(text) { S.emit({ t: 'say', text }); },
    chance: (n, d) => rnd(run, 'luck') < Math.min(1, n * (1 + m.luck) / d),
    isNuts() {
      if (S._nuts == null) {
        const used = new Set(h.hole.concat(h.board)), rest = run.deck.filter(c => !used.has(c.id)), b = board.filter(c => !lv(c, 'ghost')), n = b.length + 2;
        S._nuts = true;
        for (let i = 0; i < rest.length && S._nuts; i++) for (let j = i + 1; j < rest.length; j++)
          if (handKey([rest[i], rest[j]].concat(b), n, RR.NOMODS) > me.key) { S._nuts = false; break; }
      }
      return S._nuts;
    }
  };
  if (S.isNuts()) s.wNuts++;
  ev.push({ t: 'base', cat: me.cat, level: G.level(run, me.cat), P: S.P, M: S.M });

  const act = G.active(run);
  const order = h.board.map((id, i) => ['board', i, id]).concat(h.hole.map((id, i) => ['hole', i, id]));
  const dead = c => h.stink >= 0 && c.s === h.stink && !lv(c, 'wild');
  const small = c => r.snob && c.r >= 2 && c.r <= 9;
  S.scoring = order.map(o => G.card(run, o[2])).filter(c => (bestIds.has(c.id) || lv(c, 'echo')) && !dead(c));
  /* every buff on the card goes off, one after the other */
  const fireBuffs = (c, place) => {
    if (!c.b) return;
    if (r.snuff && (!h.snuffed || h.snuffed === c.id)) { if (!h.snuffed) S.emit({ t: 'snuff' }); h.snuffed = c.id; return; }
    const src = S.src;
    for (const id of RR.buffsOn(c)) {
      const l = c.b[id], v = RR.BUFFS[id].v(l); S.src = Object.assign({ buff: id }, src);
      switch (id) {
        case 'hot': case 'wild': case 'ghost': S.mult(v); break;
        case 'loaded': S.pot(v); break;
        case 'gilded': S.money(v); break;
        case 'magnet': if (place === 'hole') S.mult(v); break;
        case 'sticky': S.chip(v); break;
        case 'cursed': S.x(v); break;
        case 'glass': S.x(v); if (!m.safeGlass && rnd(run, 'luck') < 1 / 8) c.cracked = 1; break;
        case 'lucky':
          if (S.chance(1, 3)) S.mult(v); else S.say('Nope');
          if (S.chance(1, 10)) S.money([8, 14, 20][l - 1]);
      }
    }
    S.src = src;
  };
  for (const [place, i, id] of order) {
    const c = G.card(run, id), scores = bestIds.has(id) || lv(c, 'echo') > 0;
    if (!scores && !c.b) continue;
    S.src = { card: id, place, i };
    if (dead(c)) { S.say('Stinks!'); continue; }
    let times = 1; const by = []; /* which charm asked for each repeat */
    if (scores) {
      times += lv(c, 'echo');
      if (h.penny) times += 1;
      for (const a of act) if (a.def.again) for (let n = a.def.again(S, c, place) || 0; n > 0; n--) by[++times - 1] = a.at.uid;
    }
    for (let k = 0; k < times; k++) {
      if (k) { S.src = { card: id, place, i }; S.emit(by[k] == null ? { t: 'again' } : { t: 'again', by: by[k] }); }
      if (scores) {
        const v = (small(c) ? 0 : pips(c)) + (c.x || 0);
        if (v) S.pot(v); else S.say('Snubbed');
      }
      fireBuffs(c, place);
      if (scores) for (const a of act) if (a.def.card) { S.src = { card: id, place, i, uid: a.at.uid }; a.def.card(S, c, a.v, place); S.src = { card: id, place, i }; }
    }
  }
  for (const a of act) if (a.def.score) { S.src = { uid: a.at.uid }; a.def.score(S, a.v); }
  S.src = null;

  /* the chips your Play bet wins: raise size times Ante, plus what the Blind pays */
  let chips = h.raise * h.ante;
  ev.push({ t: 'raisex', v: chips, x: h.raise, P: S.P, M: S.M });
  const pay = S.B * blindTimes(run, m) * h.ante;
  if (pay) {
    s.wBlind++; chips += pay;
    const uids = act.filter(a => a.def.mod && (a.def.mod.bigBlind || (a.def.mod.mice && S.has(H.TRIPS)))).map(a => a.at.uid);
    ev.push({ t: 'blind', v: pay, R: chips, P: S.P, M: S.M, uids });
  }
  let total = S.P * S.M * chips;
  if (h.double) { total *= 2; ev.push({ t: 'times', v: 2, why: 'Double or nothing' }); }
  if (r.armor && f.wins === 1) { total *= 0.5; ev.push({ t: 'times', v: 0.5, why: 'Rolled up' }); }
  if (r.memory && f.lastType === me.cat) { total *= 0.5; ev.push({ t: 'times', v: 0.5, why: 'Remembered' }); }
  if (r.once && f.types.indexOf(me.cat) >= 0) { total *= 0.25; ev.push({ t: 'times', v: 0.25, why: 'Nevermore' }); }
  total = Math.floor(total);
  if (r.cap && total > f.bankMax * r.cap) { total = Math.floor(f.bankMax * r.cap); ev.push({ t: 'times', v: 0, why: 'Thick skin' }); }
  f.lastType = me.cat; if (f.types.indexOf(me.cat) < 0) f.types.push(me.cat);
  if (total > s.best) { s.best = total; s.bestName = me.name; }
  const need = f.bank;
  f.bank = Math.max(0, f.bank - total);
  h.total = total;
  ev.push({ t: 'total', v: total, P: S.P, M: S.M, R: chips, bank: f.bank, need, max: f.bankMax });
  f.overkill = f.bank <= 0 && total >= need * 2 && total >= f.bankMax * 0.5 ? 1 : 0;

  settle(run, ev, 'win', m);
  hook(run, ev, 'win');
  for (const id of h.board.concat(h.hole)) { const c = G.card(run, id); if (c.cracked) { delete c.cracked; c.gone = true; ev.push({ t: 'shatter', id }); } }
  if (r.eats) {
    const menu = S.scoring.filter(c => !c.gone);
    if (menu.length && run.deck.length > 30) { const c = pick(run, 'croc', menu); c.gone = true; ev.push({ t: 'eat', id: c.id }); }
  }
  if (f.bank <= 0) dealerDown(run, ev);
}
function dealerDown(run, ev) {
  const f = run.fight, D = RR.DEALERS[f.d];
  if (D.lives && f.life < D.lives - 1) {
    f.life++;
    f.bank = f.bankMax = G.bankroll(run, f.d, run.table, f.life);
    f.stack += 10; f.burns += 1; f.hand = 0;
    ev.push({ t: 'life', life: f.life, bank: f.bank, text: D.phases[f.life].text, stack: f.stack, burns: f.burns });
  } else {
    f.over = 'bust'; run.stats.busted++;
    if (f.wins === 1 && f.losses === 0) run.stats.oneShot++;
    ev.push({ t: 'bust' });
  }
}
function endHand(run, ev) {
  const f = run.fight, h = f.h;
  h.stage = 'end';
  const used = h.hole.concat(h.board, h.dealer, h.extra, h.burnedIds, h.next);
  const seen = new Set();
  for (const id of used) { const c = G.card(run, id); if (c && !c.gone && !seen.has(id)) { seen.add(id); f.muck.push(id); } }
  const lost = run.deck.filter(c => c.gone);
  if (lost.length) {
    /* keep a copy for the screen, which still shows this hand */
    h.ghosts = (h.ghosts || []).concat(lost.map(c => Object.assign({}, c)));
    run.deck = run.deck.filter(c => !c.gone); run.deckRev++;
    f.shoe = f.shoe.filter(id => G.card(run, id));
  }
  if (!f.over && f.stack < G.perAnte(run)) broke(run, ev);
  if (f.over === 'ruin') { ev.push({ t: 'ruin' }); run.phase = 'over'; } else if (!f.over) G.fit(run);
}
G.anyCard = (run, id) => G.card(run, id) || ((run.fight && run.fight.h && run.fight.h.ghosts) || []).find(c => c.id === id);

/* ---------- odds ---------- */
G.odds = function (run) {
  const f = run.fight, h = f.h, r = G.rule(run), m = G.mods(run);
  const hole = h.hole.map((id, i) => (h.dark || (h.hideHole && i === 1)) ? null : G.card(run, id));
  const board = h.board.concat(h.next).map((id, i) => (h.hideFlop && i === 0) ? null : G.card(run, id));
  const known = new Set(hole.concat(board).filter(Boolean).map(c => c.id).concat(h.seen, h.extra, h.burnedIds, f.muck));
  let pool = run.deck.filter(c => !known.has(c.id));
  if (pool.length < 12) pool = pool.concat(run.deck.filter(c => known.has(c.id)).slice(0, 12));
  return RR.makeOdds({
    hole, board, shown: cards(run, h.seen), extra: cards(run, h.extra), dealerCards: h.dealer.length, pool,
    me: G.handMods(m), him: RR.NOMODS, tieWins: !!m.tie, foxDone: h.foxDone,
    rule: { maxRank: r.maxRank, pair: r.pair, ace: r.ace, fox: r.fox, chameleon: r.chameleon, oneCard: h.spike }
  });
};

/* ---------- tricks ---------- */
G.trickOk = function (run, i, sel) {
  const id = run.tricks[i], t = RR.TRICKS[id], f = run.fight;
  if (!t) return 'No trick there';
  if (id === 'bigcheese' && run.phase !== 'over') return '';
  if (run.phase !== 'table' || !f || f.over) return 'Only at a table';
  if (G.rule(run).noTricks) return 'Billy ate your tricks';
  if (t.any) return f.h && f.h.choose ? 'Finish choosing first' : '';
  if (!G.canAct(run)) return 'Use it during a hand';
  if (f.h.dark && (t.need || id === 'bump')) return 'Peek at your cards first';
  if (t.board && !f.h.board.length) return 'No board cards yet';
  if (id === 'crystal' && (f.h.stage === 'river' || f.h.next.length)) return 'Nothing left to see';
  if (t.need && !(sel || []).some(p => p.place === 'hole')) return 'Pick a hole card first';
  if (id === 'glue') { const k = sel.find(p => p.place === 'hole').i; if (!f.h.hole.some((c, i) => i !== k && G.card(run, c).b)) return 'Your other card has no buffs'; }
  return '';
};
G.trick = function (run, i, sel) {
  const why = G.trickOk(run, i, sel);
  if (why) return [{ t: 'nope', text: why }];
  const id = run.tricks.splice(i, 1)[0], f = run.fight, ev = [], h = f && f.h;
  if (f) f.ev = ev;
  ev.push({ t: 'trick', id });
  const m = G.mods(run), one = (sel || []).filter(p => p.place === 'hole')[0], card = one && h ? G.card(run, h.hole[one.i]) : null;
  const morph = (c, say) => ev.push({ t: 'morph', id: c.id, say });
  switch (id) {
    case 'peek': h.seen = h.dealer.slice(); ev.push({ t: 'seen', ids: h.seen.slice() }); break;
    case 'ace': card.r = 14; morph(card); break;
    case 'switch': {
      const known = h.seen.map(x => G.card(run, x)).sort((a, b) => b.r - a.r)[0];
      const k = known ? h.dealer.indexOf(known.id) : irnd(run, 'trick', h.dealer.length);
      const theirs = h.dealer[k], mine = h.hole[one.i];
      h.dealer[k] = mine; h.hole[one.i] = theirs;
      h.seen = h.seen.filter(x => x !== theirs).concat([mine]);
      ev.push({ t: 'switch', i: one.i, k, mine, theirs }); break;
    }
    case 'copy': h.hole.forEach((cid, k) => { if (k === one.i) return; const c = G.card(run, cid); c.r = card.r; c.s = card.s; c.b = card.b; c.x = card.x; morph(c); }); break;
    case 'stacked': {
      const opts = [draw(run), draw(run), draw(run)];
      h.choose = { i: one.i, options: opts }; ev.push({ t: 'choose', options: opts.slice(), i: one.i }); break;
    }
    case 'misdeal': {
      /* As if it was never dealt. Every chip the hand took comes back: the bets still lying there, the side bets the dealer already has,
         and any fee. What a side bet has paid stays yours. */
      for (const k of RR.SIDE_IDS) { const lost = (h.gone || {})[k] || 0, v = (h.side[k] || 0) + lost; if (!v) continue; if (k === 'jackpot') run.jackpot -= v; sideReturns(run, ev, k, v, lost); }
      f.comped -= h.comped || 0; h.gone = {}; h.comped = 0;
      const fees = (h.fee || 0) + (h.squeezed || 0); if (fees) { f.stack += fees; ev.push({ t: 'chips', v: fees, now: f.stack, why: 'Fee back' }); }
      h.result = 'misdeal'; f.hand--; run.stats.hands--; ev.push({ t: 'misdeal' }); settle(run, ev, 'misdeal', m); endHand(run, ev); break;
    }
    case 'wetfloor': {
      const old = h.board.slice(); h.burnedIds = h.burnedIds.concat(old);
      h.board = old.map(() => draw(run)); h.hideFlop = 0; ev.push({ t: 'reboard', old, ids: h.board.slice() }); break;
    }
    case 'crystal': h.next = boardDraw(run, h.stage === 'pre' ? 3 : 2); ev.push({ t: 'next', ids: h.next.slice(), from: h.board.length }); break;
    case 'bump': h.hole.forEach(cid => { const c = G.card(run, cid); if (c.r < 14) c.r++; morph(c); }); break;
    case 'spray': h.hole.forEach((cid, k) => { if (k === one.i) return; const c = G.card(run, cid); c.s = card.s; morph(c); }); break;
    case 'varnish': { const b = G.randomBuff(run, 'trick', card); applyBuff(card, b); ev.push({ t: 'buffed', id: card.id, b, l: lv(card, b) }); break; }
    case 'glue': {
      const got = {}; h.hole.forEach((cid, k) => { const c = G.card(run, cid); if (k !== one.i) for (const b in c.b) got[b] = Math.min(3, (got[b] || 0) + c.b[b]); });
      for (const b of RR.BUFF_IDS) if (got[b]) { applyBuff(card, b, got[b]); ev.push({ t: 'buffed', id: card.id, b, l: lv(card, b) }); }
      break;
    }
    case 'shredder': for (const p of sel.filter(q => q.place === 'hole')) {
      const c = G.card(run, h.hole[p.i]), now = drawHole(run, m, false);
      c.gone = true; h.burnedIds.push(c.id); h.hole[p.i] = now; ev.push({ t: 'shred', i: p.i, old: c.id, now, hidden: p.i === 1 && h.hideHole });
    } break;
    case 'drink': f.stack += 8; ev.push({ t: 'chips', v: 8, now: f.stack }); break;
    case 'matches': f.burns += 2; ev.push({ t: 'burns', v: 2, now: f.burns }); break;
    case 'distract': { h.burnedIds = h.burnedIds.concat(h.dealer); drawDealer(run); seeDealer(run, m); ev.push({ t: 'redealer', ids: h.dealer.slice(), seen: h.seen.slice() }); break; }
    case 'spike': h.spike = 1; ev.push({ t: 'spiked' }); break;
    case 'double': h.double = 1; ev.push({ t: 'doubled' }); break;
    case 'penny': h.penny = 1; ev.push({ t: 'pennied' }); break;
    case 'skim': {
      const v = Math.min(f.bank, Math.round(f.bankMax * 0.2)); f.bank -= v; ev.push({ t: 'skim', v, bank: f.bank });
      if (f.bank <= 0) {
        const D = RR.DEALERS[f.d], ends = !(D.lives && f.life < D.lives - 1) && h && h.stage !== 'end';
        if (ends) {
          h.result = 'push';
          if (RR.SIDE_IDS.some(k => h.side[k]) && runOut(run, ev)) { ev.push({ t: 'seen', ids: h.dealer.slice() }); const j = judge(run, m); payRiverSides(run, ev, j.me); payBadBeat(run, ev, j); }
          settle(run, ev, 'push', m);
        }
        dealerDown(run, ev); if (ends) endHand(run, ev);
      }
      break;
    }
    case 'bigcheese': { const v = Math.min(T.cheeseMax, run.cheddar); gain(run, v); ev.push({ t: 'money', v, src: 'trick', now: run.cheddar }); }
  }
  if (f) f.ev = null;
  return ev;
};
G.choose = function (run, k) {
  const f = run.fight, h = f.h, c = h.choose, ev = [];
  if (!c) return ev;
  const now = c.options[k], old = h.hole[c.i];
  for (const id of c.options) if (id !== now) f.shoe.splice(irnd(run, 'trick', f.shoe.length + 1), 0, id);
  h.hole[c.i] = now; h.burnedIds.push(old); h.choose = null;
  ev.push({ t: 'chosen', i: c.i, old, now, hidden: c.i === 1 && h.hideHole });
  return ev;
};

/* ---------- after a table ---------- */
/* what the first (0), second (1) and third (2) dealer of this floor pay when they are busted, and how much interest you can get */
G.bustPay = (run, seat) => T.busted[seat] + (run.floor > 0 ? T.upstairs : 0);
G.interest = (run, held) => { const m = G.mods(run); return Math.min(T.interestMax + m.interestCap, Math.floor(held / T.interest)) * (1 + m.interestX); };
G.cashOut = function (run) {
  const f = run.fight, m = G.mods(run), rows = [], D = RR.DEALERS[f.d];
  rows.push([D.name + ' busted', G.bustPay(run, D.boss ? 2 : run.table === 0 ? 0 : 1)]);
  const spare = G.timeLeft(run); if (spare && !D.final) rows.push([`Hands to spare: ${spare}`, spare * T.spare]);
  /* chips you sat down with are worth a little, chips you won are worth a lot */
  const kept = Math.min(f.stack, f.start), won = f.stack - kept;
  if (kept >= T.kept) rows.push([`Chips left: ${kept}`, Math.floor(kept / T.kept)]);
  if (won >= T.won) rows.push([`Chips won: +${RR.fmt(won)}`, Math.floor(won / T.won)]);
  if (f.overkill) rows.push(['Overkill', T.overkill]);
  if (m.bounty) rows.push(['Bounty Hunter', m.bounty]);
  if (f.bounty === 'cheddar') rows.push(['Table bonus', T.extra]);
  for (const a of G.active(run)) if (!a.copied && a.def.clear) { const v = a.def.clear(run, f, a.v); if (v) rows.push([a.def.name, v]); }
  const interest = G.interest(run, run.cheddar);
  if (interest) rows.push(['Interest', interest]);
  const extra = [];
  if (f.bounty === 'trick' && run.tricks.length < G.trickSlots(run)) { const t = G.rollTricks(run, 'bounty', 1)[0]; run.tricks.push(t); extra.push({ type: 'trick', id: t }); }
  if (f.bounty === 'trick' && !extra.length) rows.push(['No room for a trick', T.noRoom]);
  if (f.bounty === 'sheet') { const c = G.mostPlayed(run); run.pay[c] = G.level(run, c) + 1; extra.push({ type: 'sheet', cat: c }); }
  run.cash = { rows, extra, total: rows.reduce((a, r) => a + r[1], 0), d: f.d, bounty: f.bounty };
  gain(run, run.cash.total);
  run.stats.buffed = Math.max(run.stats.buffed, run.deck.filter(c => c.b).length);
  run.phase = 'cashout';
  return run.cash;
};
G.mostPlayed = run => { let b = 1, n = -1; for (let c = 0; c < 13; c++) if ((run.played[c] || 0) > n) { n = run.played[c] || 0; b = c; } return n > 0 ? b : 1; };

/* Move on: draft, then shop or the next table. */
G.afterCash = function (run) {
  if (run.phase !== 'cashout' || !run.fight) return;
  const f = run.fight, boss = RR.DEALERS[f.d].boss;
  if (RR.DEALERS[f.d].final && !run.won) { run.won = true; run.stats.runsWon = 1; run.stats.stakeWon = run.stake; run.phase = 'won'; return; }
  const kind = boss ? 'boss' : f.bounty === 'charm' ? 'charm' : f.bounty === 'fancy' ? 'fancy' : 'cards';
  G.rollDraft(run, kind);
};
G.afterWin = function (run) { run.endless = true; G.rollDraft(run, 'boss'); };

/* ---------- drafts ---------- */
const RAR_W = floor => [[60, 32, 8, 0], [50, 38, 12, 0], [42, 40, 17, 1], [36, 41, 21, 2], [30, 42, 25, 3]][Math.min(4, floor)];
G.rollDraft = function (run, kind) {
  const n = 3 + G.mods(run).draft;
  run.phase = 'draft';
  if (kind === 'charm' || kind === 'boss') {
    const w = kind === 'boss' ? [0, 60, 36, 4] : RAR_W(run.floor);
    run.offer = { kind, options: G.rollCharms(run, 'draft', n, w).map(id => ({ type: 'charm', id })) };
  } else run.offer = { kind, options: G.rollCardOffers(run, 'draft', n, kind === 'fancy' ? 1 : 0) };
};
/* Offers that change the deck. rar: 0 common, 1 uncommon, 2 rare, 3 legendary.
   Buffs stack, so half the offers go for cards that are buffed already: that is how a card becomes something special. */
G.rollCardOffers = function (run, key, n, luck) {
  const out = [], usedR = [];
  const w = [[52, 34, 13, 1], [18, 46, 31, 5]][luck ? 1 : 0].slice();
  if (run.floor >= 2) { w[0] -= 14; w[1] += 6; w[2] += 7; w[3] += 1; }
  const ranks = []; for (let r = 2; r <= 14; r++) if (run.deck.some(c => c.r === r)) ranks.push(r);
  const shiny = ranks.filter(r => run.deck.some(c => c.r === r && c.b)), half = () => rnd(run, key) < 0.5;
  for (let i = 0; i < n; i++) {
    const rar = weighted(run, key, [0, 1, 2, 3], x => w[x]);
    let o = null, guard = 0;
    while (!o && guard++ < 30) {
      const kind = weighted(run, key, [['rank', 10], ['add', 7], ['some', 6], ['cut', rar < 2 ? 3 : 0], ['promote', rar === 2 ? 4 : 0], ['suit', rar === 3 ? 12 : 0], ['level', rar >= 1 && run.deck.filter(c => c.b).length >= 6 ? 3 : 0]], k => k[1])[0];
      const free = ranks.filter(x => usedR.indexOf(x) < 0), freeShiny = shiny.filter(x => usedR.indexOf(x) < 0);
      if (kind === 'rank') {
        const r = pick(run, key, freeShiny.length && half() ? freeShiny : free); if (!r) continue;
        const mine = run.deck.filter(c => c.r === r), grows = b => mine.some(c => lv(c, b) < 3), on = RR.BUFF_IDS.filter(b => grows(b) && mine.some(c => lv(c, b)));
        const rs = [r], bs = [on.length && rnd(run, key) < 0.4 ? pick(run, key, on) : G.buffOf(run, key, rar)];
        if (!grows(bs[0])) continue;
        /* rare: two ranks, or two buffs at once. Legendary: three buffs at once */
        if (rar === 2 && half()) { const r2 = pick(run, key, free.filter(x => x !== r)); if (r2) rs.push(r2); }
        else if (rar >= 2) for (let k = 0; bs.length < rar && k < 20; k++) { const b = G.buffOf(run, key, rar); if (bs.indexOf(b) < 0 && grows(b)) bs.push(b); }
        o = { type: 'rank', rs, bs, rar: Math.max(rar, bs.some(b => b === 'glass' || b === 'cursed') ? 2 : 0) };
        usedR.push.apply(usedR, rs);
      } else if (kind === 'add') {
        const r = rar === 0 ? 5 + irnd(run, key, 10) : rar === 1 ? 9 + irnd(run, key, 6) : rar === 2 ? 12 + irnd(run, key, 3) : 14, s = irnd(run, key, 4);
        const b = { [G.buffOf(run, key, rar)]: rar === 3 ? 3 : 1 };
        if (rar >= 2) for (let k = 0; Object.keys(b).length < 2 && k < 20; k++) { const x = G.buffOf(run, key, rar); if (!b[x]) b[x] = 1; }
        o = { type: 'add', rar, cards: [] };
        for (let k = 0; k < (rar ? 2 : 1); k++) o.cards.push({ r, s: (s + k * 2) % 4, b });
      } else if (kind === 'some') {
        const b = G.buffOf(run, key, rar), all = shuffle(run, key, run.deck.filter(c => lv(c, b) < 3)), had = all.filter(c => c.b);
        const list = (had.length >= 3 + rar && half() ? had : all).slice(0, 3 + rar);
        if (list.length < 3) continue;
        o = { type: 'some', rar, b, ids: list.map(c => c.id) };
      } else if (kind === 'cut') {
        const r = pick(run, key, free.filter(x => x <= 9)); if (!r || run.deck.length < 40) continue;
        usedR.push(r); o = { type: 'cut', r, rar };
      } else if (kind === 'promote') {
        const r = pick(run, key, free.filter(x => x <= 8)); if (!r) continue;
        const to = pick(run, key, [11, 12, 13, 14]); usedR.push(r); o = { type: 'promote', r, to, rar };
      } else if (kind === 'suit') {
        o = { type: 'suit', s: irnd(run, key, 4), b: pick(run, key, ['loaded', 'hot', 'gilded', 'lucky', 'ghost']), rar };
      } else if (kind === 'level') {
        const by = {}; run.deck.forEach(c => { for (const b in c.b) if (c.b[b] < 3) by[b] = (by[b] || 0) + 1; });
        const b = Object.keys(by).sort((a, z) => by[z] - by[a])[0]; if (!b || by[b] < 3 || out.some(x => x.type === 'level')) continue;
        o = { type: 'level', b, rar };
      }
    }
    if (o) out.push(o);
  }
  return out;
};
G.buffOf = function (run, key, rar) {
  return weighted(run, key, RR.BUFF_IDS, b => { const w = RR.BUFFS[b].w; return rar === 0 ? (w >= 6 ? w : 0) : rar === 1 ? w : (w <= 7 ? 12 - w : 4); });
};
/* the cards an offer puts buffs on */
function touched(run, o) {
  switch (o.type) {
    case 'rank': return run.deck.filter(c => o.rs.indexOf(c.r) >= 0);
    case 'some': return o.ids.map(id => G.card(run, id)).filter(Boolean);
    case 'suit': return run.deck.filter(c => c.s === o.s);
    case 'level': return run.deck.filter(c => lv(c, o.b));
  }
  return [];
}
G.touched = touched;
const both = list => list.length > 1 ? list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1] : list[0];
G.offerText = function (run, o) {
  const B = RR.BUFFS, plural = RR.RANK_PLURAL, names = bs => bs.map(b => B[b].name), mine = touched(run, o), bs = o.bs || (o.b ? [o.b] : []);
  /* what each buff does at the level most of these cards will reach */
  const does = (list, level) => list.length > 1 ? list.map(b => `${B[b].name}: ${B[b].text(level(b))}.`).join(' ') : B[list[0]].text(level(list[0]));
  const next = b => Math.min(3, Math.max.apply(null, mine.map(c => lv(c, b)).concat(0)) + 1);
  const ups = b => mine.filter(c => lv(c, b)).length, kept = mine.some(c => c.b && Object.keys(c.b).some(b => bs.indexOf(b) < 0));
  const keeps = kept ? 'Buffs they already have stay on' : '';
  const becomes = who => bs.length === 1 && ups(bs[0]) === mine.length ? `${who} goes up a level.` : `${who} becomes ${both(names(bs))}.`;
  switch (o.type) {
    case 'rank': return { title: `${names(bs).join(' ')} ${both(o.rs.map(r => plural[r]))}`, text: `${becomes(`Every ${both(o.rs.map(r => RR.RANK_NAMES[r]))}${bs.length > 1 ? '' : ' in the deck'}`)} ${does(bs, next)}`, note: keeps };
    case 'add': { const c = o.cards[0], on = RR.buffsOn(c), name = names(on).join(' '); return { title: o.cards.length > 1 ? `Two ${name} ${plural[c.r]}` : `${name} ${RR.RANK_NAMES[c.r]} of ${RR.SUIT_NAMES[c.s]}`, text: `Added to the deck. ${does(on, b => c.b[b])}`, note: '' }; }
    case 'some': return { title: `${B[o.b].name} ×${o.ids.length}`, text: `These cards become ${B[o.b].name}. ${B[o.b].text(1)}`, note: ups(o.b) ? 'The ones that are already go up a level' : keeps };
    case 'cut': return { title: `Cut the ${plural[o.r]}`, text: `Take every ${RR.RANK_NAMES[o.r]} out of the deck, so your good cards come up more often.`, note: run.deck.some(c => c.r === o.r && c.b) ? 'Some of them are buffed' : '' };
    case 'promote': return { title: `${plural[o.r]} to ${plural[o.to]}`, text: `Every ${RR.RANK_NAMES[o.r]} becomes ${o.to === 14 ? 'an' : 'a'} ${RR.RANK_NAMES[o.to]}. Buffs stay on.`, note: '' };
    case 'suit': return { title: `${B[o.b].name} ${RR.SUIT_NAMES[o.s]}`, text: `${becomes(`Every ${RR.SUITS[o.s]} in the deck`)} ${B[o.b].text(1)}`, note: keeps };
    case 'level': return { title: `Polish the ${B[o.b].name} cards`, text: `${B[o.b].name} goes up a level on all ${mine.length} cards that have it. ${B[o.b].text(2)}`, note: '' };
  }
  return { title: '', text: '', note: '' };
};
/* Cards to picture for an offer, the shiniest first. */
G.offerCards = function (run, o) {
  const look = c => { const k = Object.assign({}, c); (o.bs || [o.b]).forEach(b => applyBuff(k, b)); return k; }, top = list => list.sort((a, b) => RR.shine(b) - RR.shine(a));
  switch (o.type) {
    case 'rank': case 'level': case 'suit': return top(touched(run, o).map(look)).slice(0, 4);
    case 'some': return touched(run, o).map(look).slice(0, 5);
    case 'add': return o.cards;
    case 'cut': return run.deck.filter(c => c.r === o.r).slice(0, 4);
    case 'promote': return top(run.deck.filter(c => c.r === o.r)).slice(0, 4).map(c => Object.assign({}, c, { r: o.to }));
  }
  return [];
};
G.applyOffer = function (run, o) {
  switch (o.type) {
    case 'rank': case 'some': case 'suit': case 'level': for (const c of touched(run, o)) for (const b of o.bs || [o.b]) applyBuff(c, b); break;
    case 'add': o.cards.forEach(c => addCard(run, c.r, c.s, c.b)); break;
    case 'cut': run.deck = run.deck.filter(c => c.r !== o.r); run.deckRev++; break;
    case 'promote': run.deck.filter(c => c.r === o.r).forEach(c => { c.r = o.to; }); break;
    case 'charm': return !!G.addCharm(run, o.id);
    case 'trick': if (run.tricks.length >= G.trickSlots(run)) return false; run.tricks.push(o.id); break;
    case 'sheet': run.pay[o.cat] = G.level(run, o.cat) + (o.n || 1); break;
    case 'perk': run.perks[o.id] = (run.perks[o.id] || 0) + 1; if (RR.PERKS[o.id].open) run.open[RR.PERKS[o.id].open] = 1; break;
  }
  run.stats.buffed = Math.max(run.stats.buffed, run.deck.filter(c => c.b).length);
  return true;
};
/* i < 0 skips the draft for cheddar. */
G.takeDraft = function (run, i) {
  if (!run.offer || (run.phase !== 'start' && run.phase !== 'draft')) return true;
  const o = run.offer.options[i];
  if (i >= 0) { if (!o || !G.applyOffer(run, o)) return false; }
  else if (run.phase === 'draft') gain(run, T.skip);
  const start = run.offer.kind === 'start';
  run.offer = null;
  if (start) { G.rollTables(run); return true; }
  run.fight = null;
  run.tables++;
  const after = run.table;
  run.table++;
  if (run.table > 2) { run.table = 0; run.floor++; run.stats.floor = Math.max(run.stats.floor, run.floor); }
  if (after >= 1) G.openShop(run); else G.rollTables(run);
  return true;
};

/* ---------- shop ---------- */
G.rollTricks = function (run, key, n, not) {
  const out = [];
  while (out.length < n) out.push(weighted(run, key, RR.TRICK_IDS.filter(t => out.indexOf(t) < 0 && (not || []).indexOf(t) < 0), t => RR.TRICKS[t].w));
  return out;
};
G.rollSheet = function (run, key, not) {
  const w = [6, 14, 14, 10, 9, 9, 8, 4, 2, 0, 0, 0, 0];
  if ((run.played[H.FIVE] || 0) > 0) w[H.FIVE] = 5;
  if ((run.played[H.FHOUSE] || 0) > 0) w[H.FHOUSE] = 5;
  if ((run.played[H.FFIVE] || 0) > 0) w[H.FFIVE] = 5;
  const list = []; for (let c = 0; c < 13; c++) if (w[c] && (not || []).indexOf(c) < 0) list.push(c);
  return weighted(run, key, list, c => w[c] + Math.min(6, run.played[c] || 0) / 2);
};
G.price = function (run, base) {
  const m = G.mods(run);
  return Math.max(1, Math.floor(base * (1 - Math.min(50, m.pct) / 100)) - m.off);
};
function rollShelf(run) {
  const items = [];
  run.shop.items = items;
  for (let i = 0; i < 3; i++) {
    const kind = weighted(run, 'shop', [['charm', 58], ['trick', 20], ['sheet', 22]], k => k[1])[0];
    if (kind === 'charm') { const id = G.rollCharms(run, 'shop', 1, RAR_W(run.floor))[0]; if (id) { items.push({ type: 'charm', id, cost: RR.CHARMS[id].cost }); continue; } }
    if (kind === 'trick') { const id = G.rollTricks(run, 'shop', 1, items.filter(x => x.type === 'trick').map(x => x.id))[0]; items.push({ type: 'trick', id, cost: RR.TRICKS[id].cost }); continue; }
    /* later floors sell thicker stacks of flyers */
    const n = run.floor >= 2 && rnd(run, 'shop') < 0.55 ? (run.floor >= 4 ? 3 : 2) : 1;
    items.push({ type: 'sheet', cat: G.rollSheet(run, 'shop', items.filter(x => x.type === 'sheet').map(x => x.cat)), n, cost: [4, 7, 10][n - 1] });
  }
}
RR.PACKS = {
  cards:  { name: 'Card pack', cost: 5, w: 10, show: 3, text: 'Pick 1 of 3 buffs for your deck', brief: '1 of 3 buffs' },
  cards2: { name: 'Big card pack', cost: 8, w: 4, show: 5, text: 'Pick 1 of 5 better buffs for your deck', brief: '1 of 5, better' },
  charms: { name: 'Charm box', cost: 7, w: 5, show: 3, text: 'Pick 1 of 3 charms, to keep or to sell', brief: '1 of 3 charms' },
  tricks: { name: 'Trick bag', cost: 4, w: 6, show: 3, text: 'Pick 1 of 3 tricks, to keep or to sell', brief: '1 of 3 tricks' },
  sheets: { name: 'Level-up pack', cost: 5, w: 7, show: 4, text: 'Pick 1 of 4 level-ups for your hands', brief: '1 of 4 level-ups' }
};
G.openShop = function (run) {
  run.phase = 'shop';
  run.shop = { items: [], packs: [], perk: null, rolls: 0, visit: (run.shop ? run.shop.visit : 0) + 1 };
  rollShelf(run);
  const ids = Object.keys(RR.PACKS);
  const a = weighted(run, 'packs', ids, p => RR.PACKS[p].w), b = weighted(run, 'packs', ids.filter(x => x !== a), p => RR.PACKS[p].w);
  run.shop.packs = [a, b].map(id => ({ type: 'pack', id, cost: RR.PACKS[id].cost }));
  const perks = RR.PERK_IDS.filter(p => (run.perks[p] || 0) < RR.PERKS[p].max);
  if (perks.length) { const id = pick(run, 'perk', perks); run.shop.perk = { type: 'perk', id, cost: RR.PERKS[id].cost }; }
};
G.rollCost = function (run) {
  const m = G.mods(run);
  if (m.freeRoll && !run.shop.rolls) return 0;
  return Math.max(0, 4 + run.shop.rolls - (m.freeRoll ? 1 : 0) - m.rollOff);
};
G.reroll = function (run) {
  const c = G.rollCost(run);
  if (run.cheddar < c) return false;
  gain(run, -c); run.stats.spent += c; run.shop.rolls++;
  rollShelf(run);
  return true;
};
/* what: 'items'|'packs'|'perk', i. Returns '' when bought, or why not. */
G.buy = function (run, what, i) {
  const shop = run.shop, it = what === 'perk' ? shop.perk : shop[what][i];
  if (!it) return 'Sold out';
  const cost = G.price(run, it.cost);
  if (run.cheddar < cost) return 'Not enough cheddar';
  if (G.full(run, it.type)) return `No free ${it.type} slot. Sell one first`; /* packs always open: what you can't keep, you can sell */
  gain(run, -cost); run.stats.spent += cost;
  if (what === 'perk') shop.perk = null; else shop[what][i] = null;
  if (it.type === 'pack') { G.openPack(run, it.id); run.offer.paid = cost; return ''; }
  G.applyOffer(run, it);
  return '';
};
G.openPack = function (run, id) {
  const n = RR.PACKS[id].show;
  let options;
  if (id === 'cards') options = G.rollCardOffers(run, 'pack', n, 0);
  else if (id === 'cards2') options = G.rollCardOffers(run, 'pack', n, 1);
  else if (id === 'charms') options = G.rollCharms(run, 'pack', n, RAR_W(run.floor)).map(c => ({ type: 'charm', id: c }));
  else if (id === 'tricks') options = G.rollTricks(run, 'pack', n).map(t => ({ type: 'trick', id: t }));
  else { options = []; while (options.length < n) options.push({ type: 'sheet', cat: G.rollSheet(run, 'pack', options.map(o => o.cat)), n: run.floor >= 3 ? 2 : 1 }); }
  run.offer = { kind: 'pack', pack: id, options };
};
G.takePack = function (run, i) {
  if (!run.offer) return '';
  if (i >= 0) { const o = run.offer.options[i]; if (!o) return 'Nothing there'; if (G.full(run, o.type)) return `No free ${o.type} slot. Sell one of yours first`; G.applyOffer(run, o); }
  run.offer = null;
  return '';
};
G.leaveShop = function (run) { if (run.phase !== 'shop') return; run.offer = null; G.rollTables(run); };

/* Or sell a charm or a trick straight out of its pack: for a little less than the pack cost, or for its own price if that is more. */
G.pickPrice = function (run, i) {
  const o = run.offer, x = o && o.kind === 'pack' && o.options[i], own = !x ? 0 : x.type === 'charm' ? G.sellPrice(x) : x.type === 'trick' ? T.trickSale : 0;
  return own && Math.max((o.paid || G.price(run, RR.PACKS[o.pack].cost)) - T.resale, own);
};
G.sellPick = function (run, i) {
  const v = G.pickPrice(run, i);
  if (v) { run.offer = null; gain(run, v); }
  return v;
};

/* ---------- runs from before ---------- */
/* Version 1: bets were set by the table, side bets took cheddar and a card held one buff. Brings such a run up to date. */
G.upgrade = function (run) {
  if (!run || run.v !== 1) return run;
  const f = run.fight, h = f && f.h, live = h && h.stage !== 'end';
  const card = c => { c.b = c.b ? { [c.b]: c.l || 1 } : null; delete c.l; }, offer = o => { if (o.cards) o.cards.forEach(card); if (o.type === 'rank') { o.rs = [o.r].concat(o.r2 || []); o.bs = [o.b]; delete o.r; delete o.r2; delete o.b; } };
  run.deck.forEach(card); run.deckRev++; if (h && h.ghosts) h.ghosts.forEach(card); if (run.offer) run.offer.options.forEach(offer);
  run.v = 2; run.ante = 1; for (const k of RR.SIDE_IDS) run.side[k] = 0;
  if (f) {
    for (const k of ['ante', 'shut', 'sideWon']) delete f[k];
    f.comped = f.juiced = f.lostAnte = 0; delete f.odds; f.start = f.stackMax;
    if (!f.over) f.stack = Math.max(f.stack, G.perAnte(run)); /* enough for the hand you were in, or for one more */
    if (live) { h.ante = 1; h.blind = G.blindFor(run, 1); h.play = 0; f.stack -= h.ante + h.blind; }
  }
  return run;
};

/* ---------- numbers ---------- */
const BIG = [[1e33, 'De'], [1e30, 'No'], [1e27, 'Oc'], [1e24, 'Sp'], [1e21, 'Sx'], [1e18, 'Qi'], [1e15, 'Qa'], [1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']];
RR.fmt = function (v) {
  if (!isFinite(v)) return '∞';
  if (v < 1000) return String(Math.round(v * 10) / 10);
  return v < 1e7 ? String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, ',') : brief(v); /* the browser's own way of setting commas takes long the first time */
};
/* where there is little room: never more than seven signs */
RR.short = v => v < 1e5 || !isFinite(v) ? RR.fmt(v) : brief(v);
/* three figures and a letter, never rounded up */
function brief(v) {
  if (v >= 1e36) return v.toExponential(2).replace('+', '');
  for (const [k, s] of BIG) if (v >= k) { const q = v / k, d = q >= 100 ? 0 : q >= 10 ? 1 : 2, p = Math.pow(10, d); return (Math.floor(q * p + 1e-9) / p).toFixed(d) + s; }
}
})(typeof window !== 'undefined' ? window : globalThis);
