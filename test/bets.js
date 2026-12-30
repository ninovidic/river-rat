/* The rules for placing bets, side bets that always pay when they hit, the odds they pay, Misdeal, cheddar for chips, the charm box,
   buffs that stack, and runs saved by older versions.
   Run: node test/bets.js */
const fs = require('fs'), path = require('path');
require('../js/core.js'); require('../js/content.js'); require('../js/game.js');
const RR = globalThis.RR, G = RR.G, { H, lv } = RR; let bad = 0, n = 0;
const ok = (what, good, more) => { n++; if (!good) { if (bad++ < 25) console.log('WRONG ' + what + (more === undefined ? '' : ': ' + (typeof more === 'string' ? more : JSON.stringify(more)))); } };
const rand = RR.mulberry(11), int = k => Math.floor(rand() * k), any = list => list[int(list.length)], sum = o => Object.values(o).reduce((a, b) => a + b, 0);
function table(d, o) {
  o = o || {}; const R = G.newRun({ seed: 'P' + n, rat: 'river', stake: o.stake || 0 }); R.tricks = []; R.floor = o.floor || 0;
  for (const c of o.charms || []) G.addCharm(R, c); for (const p of o.perks || []) { R.perks[p] = 1; if (RR.PERKS[p].open) R.open[RR.PERKS[p].open] = 1; }
  R.offer = { options: [{ d, bounty: null }] }; R.phase = 'tables'; G.sit(R, 0); R.fight.bank = R.fight.bankMax = 1e15; if (o.hand) R.fight.hand = o.hand - 1; if (o.stack != null) R.fight.stack = o.stack; G.fit(R); return R;
}

/* ---------- the smallest stacks ---------- */
for (let stack = 3; stack <= 12; stack++) {
  const R = table('goat', { stack }), most = Math.floor(stack / 3);
  ok(`${stack} chips: biggest Ante`, G.bet(R, 'ante', 99) === most, R.ante); ok('the Blind matches', G.blindFor(R, R.ante) === most);
  ok('chips left for the Play bet', stack - G.placed(R) >= R.ante, stack - G.placed(R));
  G.bet(R, 'ante', 1); ok(`${stack} chips: Trips gets what is left over`, G.bet(R, 'trips', 99) === stack - 3, R.side.trips); ok('and one chip stays behind', G.inFront(R) === 1, G.inFront(R));
  ok('no room for a bigger Ante', G.bet(R, 'blind', 2) === 1); ok('nor for Pockets', G.bet(R, 'pockets', 1) === 0);
  G.deal(R); ok('dealt', R.fight.h.hole.length === 2); ok('one chip in front of you', R.fight.stack === 1); ok('4X is out of reach', !G.canRaise(R)); ok('checking is not', G.canCheck(R)); G.check(R); ok('2X is out of reach', !G.canRaise(R)); G.check(R); ok('1X is always there', G.canRaise(R)); G.raise(R); ok('the hand is over', R.fight.h.stage === 'end');
}
for (const stack of [0, 1, 2]) { const R = table('goat', { stack }); ok(`${stack} chips: no hand`, G.deal(R).length === 0 && !R.fight.h); }

/* ---------- any bet you can think of, at every kind of table ---------- */
const spots = [['goat', {}], ['whale', { floor: 2 }], ['mole', { floor: 2 }], ['bull', { floor: 2 }], ['snake', {}], ['monkey', {}], ['turtle', {}], ['vulture', {}], ['goat', { stake: 6 }], ['whale', { floor: 2, charms: ['key'] }], ['mole', { floor: 2, charms: ['blindfold', 'snail'] }], ['cat', { floor: 4 }], ['porcupine', { floor: 1 }], ['goat', { charms: ['guide'] }], ['porcupine', { floor: 1, perks: ['oflop', 'obad', 'ojack', 'early'], hand: 1 }]];
let hands = 0, allin = 0, short = 0, folds = 0;
for (let t = 0; t < 6000; t++) {
  const [d, o] = any(spots), R = table(d, Object.assign({ perks: ['oflop', 'obad', 'ojack'], hand: 1 + int(12), stack: 3 + int(rand() < 0.5 ? 12 : 60) }, o)), f = R.fight;
  const blind = d === 'whale' && !(o.charms || []).includes('key') ? 2 : 1, last = d === 'mole' ? 2 : 1, need = 1 + blind + last;
  if (f.stack < need) continue;
  const fair = where => {
    const lies = R.ante * (1 + blind) + sum(R.side), fee = G.fee(R);
    ok(where + ': whole chips', [R.ante].concat(Object.values(R.side)).every(v => v >= 0 && v % 1 === 0), R.side); ok(where + ': at least 1 on the Ante', R.ante >= 1 && R.ante >= G.minAnte(R), R.ante);
    ok(where + ': the last Play bet stays behind', f.stack - fee - lies >= R.ante * last, { stack: f.stack, fee, ante: R.ante, side: R.side, d }); ok(where + ': the count in front of you', G.inFront(R) === f.stack - fee - lies);
  };
  fair('sit');
  for (let k = 0; k < 6; k++) {
    const id = any(['ante', 'blind', 'trips', 'pockets', 'flop', 'bad', 'jackpot']), v = any([-3, 0, 1, 2, 3, 5, 25, 1000]), was = JSON.stringify([R.ante, R.side]), got = G.bet(R, id, v), main = id === 'ante' || id === 'blind', now = [R.ante, Object.assign({}, R.side)];
    fair(`${v} on ${id}`); ok('it says what lies there', got === (main ? R.ante : R.side[id]));
    const others = JSON.parse(was); if (main) others[0] = R.ante; else others[1][id] = R.side[id]; ok('nothing else moves', JSON.stringify(others) === JSON.stringify(now), [id, v, was, now]);
    if (got < v) { /* you asked for more than fits: one more chip would break the rule */
      const free = G.inFront(R) - R.ante * last; ok('no chip less than what fits', main ? free < need : free === 0, { id, v, got, free });
    } else ok('exactly what you asked for', got === Math.max(v, main ? G.minAnte(R) : 0), { id, v, got });
  }
  const lies = G.placed(R), fee = G.fee(R), stack = f.stack; G.deal(R); const h = f.h; hands++; if (rand() < 0.1) h.double = 1;
  ok('the bets leave the stack', stack - fee - lies === f.stack - h.sideWon, { stack, fee, lies, now: f.stack, won: h.sideWon }); ok('Ante and Blind', h.ante === R.ante && h.blind === R.ante * blind);
  while (h.stage !== 'end') {
    const size = G.raiseSize(R, h.stage), cost = Math.min({ pre: 4, flop: 2, river: 1 }[h.stage], size) * h.ante, dead = h.stage === 'river' && last === 2;
    ok('a raise costs 4, 2 or 1 Antes, or less', G.raiseCost(R, h.stage) === cost); ok('raise only with the chips for it', G.canRaise(R) === (!dead && f.stack >= cost), { d, stage: h.stage, stack: f.stack, cost });
    if (!G.canRaise(R)) short++;
    const lastCall = !G.canCheck(R); if (lastCall) ok('the last raise is always affordable', G.canRaise(R), { d, stage: h.stage, stack: f.stack, ante: h.ante });
    const before = f.stack; if (G.canRaise(R) && (lastCall ? rand() < 0.8 : rand() < 0.3)) { const ev = G.raise(R); ok('the raise is paid', ev.find(e => e.t === 'raise').now === before - cost); if (h.allin) allin++; } else if (lastCall) { const say = G.foldCost(R), won = h.sideWon, ev = G.fold(R), s = ev.find(e => e.t === 'settle'); folds++; /* a side bet that pays at the same moment can cover more of the extra cost */ ok('folding costs what the button says', s && (s.gone + s.more === say || h.sideWon > won && s.gone + s.more > say), { d, say, s }); } else G.check(R);
    ok('never below zero', f.stack >= 0, f.stack);
  }
  if (f.over) { ok('out of chips only when a hand is out of reach', f.over === 'ruin' ? f.stack < need && R.phase === 'over' : true, f.stack); continue; }
  ok('enough for one more hand', f.stack >= need, f.stack); fair('next hand');
}

/* ---------- a side bet that hits is paid, however the hand ends ---------- */
const CIRCLES = ['oflop', 'obad', 'ojack'], hits = {}, misses = {}, count = (o, k) => { o[k] = (o[k] || 0) + 1; };
/* decks a run can turn into: the last three hit some side bets in nearly every hand */
const decks = [() => {}, () => {}, R => R.deck.forEach(c => { if (rand() < 0.3) c.r = 13; }), R => R.deck.forEach(c => { if (rand() < 0.7) c.s = 1; }), R => R.deck.forEach(c => { c.r = 10 + c.id % 5; }), R => R.deck.forEach(c => { c.r = 13; c.s = c.id % 2; })];
/* what every bet should have done, worked out from the cards alone. Pockets and Flop look at the cards as they lay when they were settled */
function truth(R, ev) {
  const h = R.fight.h, m = G.mods(R), out = {}, hole = [], board = [], C = ids => ids.map(i => G.anyCard(R, i));
  for (const e of ev) {
    if (e.t === 'deal') hole.push(...e.hole); if (e.t === 'burn') (e.place === 'hole' ? hole : board)[e.i] = e.now; if (e.t === 'board') board.push(...e.ids);
    if ((e.t === 'side' || e.t === 'sidelost') && e.id === 'pockets') { const [a, b] = C(hole); out.pockets = G.pocketsRow(a, b); } if ((e.t === 'side' || e.t === 'sidelost') && e.id === 'flop') out.flop = G.flopRow(...C(board.slice(0, 3)));
  }
  if (h.board.length < 5) return out;
  const mine = C(h.hole.concat(h.board)), key = RR.handKey(mine, mine.length, G.handMods(m)), cat = RR.keyCat(key); out.trips = cat < H.TRIPS ? -1 : Math.min(6, cat - H.TRIPS); out.jackpot = cat < H.FULL ? -1 : Math.min(2, cat - H.FULL); out.two = cat === H.TWOP;
  if (!G.rule(R).chameleon) { const his = C(h.dealer.concat(h.extra, h.board)).filter(c => !lv(c, 'ghost')), him = RR.handKey(his, his.length, RR.NOMODS), low = RR.keyCat(Math.min(key, him)); out.bad = (key === him && !m.tie) || low < H.TRIPS ? -1 : Math.min(5, low - H.TRIPS); }
  return out;
}
/* What a side bet pays, written down a second time: the casino's table for every deck, but two charms turn the hands they make easy into 1 to 1 */
const TABLE = { trips: [3, 4, 7, 8, 30, 40, 50], pockets: [3, 5, 10, 15, 20, 25, 30], flop: [1, 4, 5, 30, 40], bad: [9, 20, 30, 50, 200, 500] };
const oddsFor = ids => Object.assign({}, TABLE, { trips: TABLE.trips.map((v, i) => i === 2 && (ids.includes('glasses') || ids.includes('faucet')) || i === 1 && ids.includes('faucet') ? 1 : v) });
/* the charms at work: a web takes one out, and a Copycat is whatever stands to its right */
const atWork = (charms, web) => charms.map((c, i) => c.uid === web ? '' : (charms.slice(i).find(x => x.id !== 'copycat') || { id: '' }).id);
let own = []; const easyHits = { cut: 0, sold: 0, webbed: 0 };
function settled(R, ev, bets, how) {
  const web = (ev.find(e => e.t === 'web') || {}).uid, odds = oddsFor(atWork(own, web)), want = truth(R, ev), d = R.fight.d, easy = c => c.id === 'glasses' || c.id === 'faucet';
  for (const k of RR.SIDE_IDS) {
    if (!bets[k]) continue; const mine = ev.filter(e => (e.t === 'side' || e.t === 'sidelost' || e.t === 'sideback') && e.id === k), e = mine[0], row = want[k];
    ok(`${k} is settled once (${how})`, mine.length === 1, [d, mine]); if (!e || row === undefined) continue;
    if (row < 0) { ok(`${k} missed (${how})`, e.t === 'sidelost' || (e.t === 'sideback' && k === 'trips' && want.two && G.mods(R).tripsTwo), [d, e]); count(misses, how); continue; }
    ok(`${k} hit and paid (${how})`, e.t === 'side' && e.stake === bets[k] && e.win >= bets[k] + 1, [d, row, e]); count(hits, how);
    if (k !== 'jackpot') ok(`${k} pays the odds on the table (${how})`, e.win === bets[k] * (1 + odds[k][row]) && e.rate === odds[k][row], [e, odds[k], own.map(c => c.id), web]);
    if (k === 'trips' && (row === 1 || row === 2)) { if (odds.trips[row] === 1) { easyHits.cut++; if (!R.charms.some(easy)) easyHits.sold++; } else if (own.some(c => c.uid === web && easy(c))) easyHits.webbed++; }
  }
}
const putBets = (R, most) => { own = R.charms.slice(); for (const k of RR.SIDE_IDS) G.bet(R, k, rand() < 0.8 ? 1 + int(most) : 0); return Object.assign({}, R.side); };
const burnSome = R => rand() < 0.3 && G.canBurn(R) ? G.burn(R, [{ place: 'hole', i: int(2) }]) : [];
const places = ['goat', 'fish', 'donkey', 'mole', 'mole', 'mole', 'owl', 'bat', 'fox', 'raccoon', 'snake', 'hyena', 'porcupine', 'chameleon', 'monkey', 'whale', 'cat', 'spider', 'spider'], extras = [[], [], ['garter'], ['slots'], ['comp'], ['twice'], ['blindfold'], ['twotone'], ['garter', 'paint'], ['xray'], ['glasses'], ['faucet'], ['glasses', 'faucet'], ['copycat', 'glasses'], ['faucet', 'slots', 'copycat', 'glasses']];
const doctored = (o, d) => { const R = table(d || any(places), Object.assign({ floor: 2, perks: CIRCLES, stack: 40 + int(60), charms: any(extras) }, o)); any(decks)(R); return R; };
for (let t = 0; t < 12000; t++) {
  const R = t % 4 ? doctored() : doctored({ charms: any(extras.slice(-5)) }, 'spider'), f = R.fight, bets = putBets(R, 9), ev = G.deal(R).slice(), h = f.h;
  while (h.stage !== 'end') { if (rand() < 0.1 && R.charms.length) G.sellCharm(R, any(R.charms).uid); /* a charm sold halfway changes nothing about the odds of this hand */ ev.push(...burnSome(R)); if (G.canCheck(R) && rand() < 0.75) ev.push(...G.check(R)); else if (G.canFold(R) && rand() < 0.6) ev.push(...G.fold(R)); else if (G.canRaise(R)) ev.push(...G.raise(R)); }
  settled(R, ev, bets, h.result);
  if (h.result === 'fold') ok('a fold still shows the whole board when a side bet needs it', h.board.length === 5 || !(bets.trips || bets.bad || bets.jackpot), [f.d, h.board.length]);
}
for (const how of ['win', 'lose', 'push', 'fold']) ok('enough side bets hit in hands that end in a ' + how, hits[how] > 100, hits);
for (const k in easyHits) ok(`enough Flushes and Straights on Trips with one of the two charms (${k})`, easyHits[k] > 30, easyHits);

/* ---------- Skim can empty a bankroll in the middle of a hand: the side bets are still settled ---------- */
for (let t = 0; t < 1500; t++) {
  const R = doctored(), f = R.fight; if (G.rule(R).noTricks || f.d === 'cat') continue; const bets = putBets(R, 9), before = f.stack, ev = G.deal(R).slice(), h = f.h; for (let k = int(3); k > 0 && G.canCheck(R); k--) ev.push(...G.check(R));
  R.tricks = ['skim']; f.bank = 1; ev.push(...G.trick(R, 0, [])); ok('the dealer is out', f.over === 'bust' && h.stage === 'end', f.d); settled(R, ev, bets, 'skim'); const paid = ev.reduce((a, e) => a + (e.t === 'side' ? e.win - e.stake : e.t === 'sidelost' ? e.back - e.stake : e.t === 'chips' ? e.v : 0), 0); ok('Ante and Blind come home', f.stack === before + paid, [f.stack, before, paid]);
}

/* ---------- Misdeal: as if the hand was never dealt ---------- */
let undone = 0, lostBack = 0;
for (let t = 0; t < 6000; t++) {
  const R = doctored({ hand: 1 + int(12) }), f = R.fight; if (G.rule(R).noTricks) continue; f.comped = R.charms.some(c => c.id === 'comp') ? int(6) : 0; const bets = putBets(R, 12), was = { stack: f.stack, hand: f.hand, comped: f.comped, pot: R.jackpot, bet: R.stats.sideBet, hands: R.stats.hands, side: JSON.stringify(R.side), ante: R.ante };
  const ev = G.deal(R).slice(), h = f.h; for (let k = int(3); k > 0 && G.canCheck(R); k--) { ev.push(...burnSome(R)); ev.push(...G.check(R)); }
  const lost = ev.filter(e => e.t === 'sidelost'), paid = ev.filter(e => e.t === 'side'); R.tricks = ['misdeal']; const out = G.trick(R, 0, []); undone++; if (lost.length) lostBack++;
  ok('Misdeal: every chip is back', f.stack === was.stack + paid.reduce((a, e) => a + e.win - e.stake, 0), { d: f.d, was, now: f.stack, bets, lost, paid, out }); ok('Misdeal: each bet is shown coming back', Object.keys(bets).every(k => !bets[k] || paid.some(e => e.id === k) || lost.some(e => e.id === k && e.back === e.stake) || out.some(e => e.t === 'sideback' && e.id === k)), [bets, out]);
  ok('Misdeal: the hand did not count', f.hand === was.hand && R.stats.hands === was.hands && h.stage === 'end' && h.result === 'misdeal' && !f.over); ok('Misdeal: the Comp Card has its chips again', f.comped === was.comped, [f.comped, was.comped]); ok('Misdeal: your chips are out of the jackpot', R.jackpot === was.pot + 1, [R.jackpot, was.pot]);
  ok('Misdeal: the statistics too', R.stats.sideBet === was.bet + paid.reduce((a, e) => a + e.stake, 0)); ok('Misdeal: the same bets lie there again', R.ante === was.ante && JSON.stringify(R.side) === was.side, [was, R.side, R.ante]);
}
ok('Misdeal had side bets to fetch back', lostBack > 500, lostBack);

/* ---------- odds: the same for every deck ---------- */
const says = (R, what, ids) => { const o = G.sideOdds(R); ok(what, JSON.stringify(o) === JSON.stringify(oddsFor(ids)), [ids, o]); ok('no line pays less than 1 to 1', Object.values(o).every(l => l.every(v => v >= 1 && v % 1 === 0 && /^\d+ to 1$/.test(RR.oddsText(v))))); };
for (let t = 0; t < 300; t++) for (const mix of decks) { const R = table(any(['goat', 'spider', 'bat']), { floor: 1, charms: any(extras), perks: CIRCLES }); mix(R); says(R, 'the odds before a hand', atWork(R.charms)); }
for (const [ids, trips] of [[[], [3, 4, 7, 8, 30, 40, 50]], [['glasses'], [3, 4, 1, 8, 30, 40, 50]], [['faucet'], [3, 1, 1, 8, 30, 40, 50]], [['glasses', 'faucet'], [3, 1, 1, 8, 30, 40, 50]], [['faucet', 'glasses'], [3, 1, 1, 8, 30, 40, 50]]]) { const R = table('goat', { charms: ids }); ok('Trips with ' + (ids.join(' and ') || 'neither charm'), JSON.stringify(G.sideOdds(R).trips) === JSON.stringify(trips), G.sideOdds(R).trips); }
for (const id of ['glasses', 'faucet']) for (let checks = 0; checks < 3; checks++) {
  const R = table('goat', { charms: [id], stack: 60 }), end = () => { while (R.fight.h.stage !== 'end') G.canCheck(R) ? G.check(R) : G.fold(R); }; G.bet(R, 'trips', 5); G.deal(R); for (let k = 0; k < checks; k++) G.check(R);
  G.sellCharm(R, R.charms[0].uid); says(R, `${id} sold in the middle of a hand: this hand keeps its odds`, [id]); end(); says(R, 'full odds are back for the next one', []); G.deal(R); says(R, 'and in it', []); end();
  G.addCharm(R, id); says(R, `${id} counts as soon as you own it`, [id]); G.sellCharm(R, R.charms[0].uid); says(R, 'sold between two hands: full odds at once', []);
}
for (let t = 0; t < 200; t++) { /* the Spider webs one charm for one hand. Between two hands nothing is webbed */
  const R = table('spider', { floor: 1, charms: ['glasses', 'thumb'], stack: 90 }), ev = G.deal(R), web = ev.find(e => e.t === 'web').uid === R.charms[0].uid; says(R, 'Glasses ' + (web ? 'in a web' : 'at work'), web ? [] : ['glasses']); while (R.fight.h.stage !== 'end') G.canCheck(R) ? G.check(R) : G.fold(R); says(R, 'after the Spider', ['glasses']);
}
{ /* a table from before, with the shortened odds of that time, halfway through a hand */
  const R = table('goat', { charms: ['glasses'] }); G.bet(R, 'trips', 4); G.deal(R); delete R.fight.h.easy; R.fight.odds = { trips: [.5, 1, 1, 2, 6, 8, 10], pockets: [1, 2, 3, 5, 6, 8, 9] }; says(G.upgrade(JSON.parse(JSON.stringify(R))), 'an old table plays with the new odds', ['glasses']);
}

/* ---------- cheddar for chips: 1 for every 5 you kept and every 2 you won, but at most 20 for those ---------- */
for (let stack = 0; stack < 1e6; stack += stack < 140 ? 1 : stack) {
  const R = table('goat', { perks: any([[], ['buyin']]) }), f = R.fight, start = f.start, had = R.cheddar; f.stack = stack; f.bank = 0; f.over = 'bust'; const cash = G.cashOut(R), row = re => cash.rows.find(r => re.test(r[0])) || ['', 0], won = Math.max(0, stack - start), w = row(/^Chips won/);
  ok(`${stack} chips: the ones you kept`, row(/^Chips left/)[1] === Math.floor(Math.min(stack, start) / 5), cash.rows); ok(`${stack} chips: the ones you won`, w[1] === Math.min(20, Math.floor(won / 2)), cash.rows); ok('it says when you hit the limit', /\(20 at most\)$/.test(w[0]) === (won >= 42), w); ok('and you get what it says', R.cheddar === had + cash.total && cash.total === cash.rows.reduce((a, r) => a + r[1], 0));
}

/* ---------- the charm box and the trick bag: they open with full slots too, and what comes out can go in or be sold ---------- */
const packs = { charms: { n: 0, swap: 0, sell: 0 }, tricks: { n: 0, swap: 0, sell: 0 } };
for (let t = 0; t < 5000; t++) {
  const bag = t % 2 > 0, id = bag ? 'tricks' : 'charms', word = bag ? 'trick' : 'charm', P = packs[id], worth = x => bag ? 1 : Math.max(1, Math.floor(RR.CHARMS[x].cost / 2)), pocket = int(3), room = R => bag ? 2 + pocket : G.slots(R), yours = R => bag ? R.tricks : R.charms, all = R => JSON.stringify([R.charms, R.tricks]);
  let R = G.newRun({ seed: 'BOX' + t, rat: any(['river', 'pack', 'king']) }); R.offer = null; R.cheddar = 2 + int(40); R.charms = []; R.perks.pocket = pocket; for (let k = int(9); k > 0 && R.charms.length < G.slots(R); k--) G.addCharm(R, any(RR.CHARM_IDS)); if (rand() < 0.3) R.perks.vip = 1;
  R.tricks = []; for (let k = int(6); k > 0 && R.tricks.length < 2 + pocket; k--) R.tricks.push(any(RR.TRICK_IDS));
  G.openShop(R); R.shop.packs = [{ type: 'pack', id, cost: RR.PACKS[id].cost }]; const cost = G.price(R, RR.PACKS[id].cost), had = R.cheddar, before = all(R), why = G.buy(R, 'packs', 0);
  if (had < cost) { ok('no pack without the cheddar', /cheddar/.test(why) && !R.offer && R.cheddar === had, why); continue; }
  P.n++; ok(`the ${word} pack opens, full or not`, why === '' && R.offer.options.length === 3 && R.offer.options.every(o => o.type === word) && R.cheddar === had - cost && all(R) === before, why); if (rand() < 0.5) R = JSON.parse(JSON.stringify(R)); if (rand() < 0.1) delete R.offer.paid; /* opened in the version before */
  const i = int(3), c = R.offer.options[i], full = yours(R).length >= room(R);
  if (full) ok('full: it says what to do, and nothing is lost', G.takePack(R, i) === `No free ${word} slot. Sell one of yours first` && all(R) === before && !!R.offer && R.cheddar === had - cost);
  if (rand() < 0.5) { /* sell the new one */
    const want = Math.max(cost - 1, worth(c.id)); P.sell += full; ok('it sells for one less than the pack cost, or for its own price', G.pickPrice(R, i) === want && G.sellPick(R, i) === want && R.cheddar === had - cost + want, [cost, c.id, want]); ok('and yours stay as they are', all(R) === before && !R.offer); ok('once', G.sellPick(R, i) === 0 && G.pickPrice(R, i) === 0 && R.cheddar === had - cost + want); if (bag) ok('a trick bag never pays for itself', R.cheddar <= had, [had, cost, want]);
  } else { let got = 0; while (yours(R).length >= room(R)) { P.swap++; if (bag) { const k = int(R.tricks.length), rest = R.tricks.filter((_, j) => j !== k); got++; ok('a trick of yours sells for 1, and only that one goes', G.sellTrick(R, k) === 1 && R.tricks.join() === rest.join()); } else { const o = any(R.charms); got += worth(o.id); G.sellCharm(R, o.uid); } }
    ok('sold one, took the other', G.takePack(R, i) === '' && !R.offer && (bag ? R.tricks[R.tricks.length - 1] : R.charms[R.charms.length - 1].id) === c.id && R.cheddar === had - cost + got && yours(R).length <= room(R), [full, R.cheddar, got]); }
}
for (const id in packs) ok(`enough ${id} packs with full slots`, packs[id].n > 1500 && packs[id].swap > 150 && packs[id].sell > 150, packs[id]);
{ const R = G.newRun({ seed: 'BC', rat: 'river' }); R.offer = null; R.cheddar = 11; R.tricks = ['peek', 'bigcheese']; G.openShop(R); R.shop.packs = [{ type: 'pack', id: 'tricks', cost: 4 }]; R.shop.items = [{ type: 'trick', id: 'ace', cost: 5 }, { type: 'charm', id: 'heart', cost: 5 }];
  ok('a single trick still needs a free slot', G.buy(R, 'items', 0) === 'No free trick slot. Sell one first' && R.cheddar === 11 && R.shop.items[0].id === 'ace' && R.tricks.length === 2); G.buy(R, 'packs', 0); const list = JSON.stringify(R.offer), id = R.offer.options[2].id;
  ok('Peek does nothing in the shop', G.trick(R, 0, [])[0].t === 'nope' && R.tricks.length === 2); ok('Big Cheese works while the bag is open, and makes room', G.trick(R, 1, []).some(e => e.t === 'money' && e.v === 7) && R.cheddar === 14 && JSON.stringify(R.offer) === list && G.takePack(R, 2) === '' && R.tricks.join() === 'peek,' + id, [R.cheddar, R.tricks]); ok('no trick there, nothing to sell', G.sellTrick(R, 7) === 0 && R.cheddar === 14); }
for (const id of ['cards', 'cards2', 'sheets']) { const R = G.newRun({ seed: 'PK' + id }); R.offer = null; R.cheddar = 50; G.openShop(R); R.shop.packs = [{ type: 'pack', id, cost: 5 }]; G.buy(R, 'packs', 0); ok(`nothing to sell in ${id}`, R.offer && G.pickPrice(R, 0) === 0 && G.sellPick(R, 0) === 0 && !!R.offer); }

/* ---------- buffs ---------- */
/* what a card with these buffs must score, in the order the game plays them */
const V = { hot: [7, 14, 25], loaded: [45, 100, 200], ghost: [4, 9, 18], magnet: [8, 16, 30], wild: [4, 8, 15], glass: [1.5, 2, 3], cursed: [2, 3, 4], sticky: [1, 2, 3], gilded: [2, 3, 5] };
for (let t = 0; t < 1500; t++) {
  const R = table('goat', { charms: ['rabbit'] }), f = R.fight, pickCard = (r, s) => R.deck.find(c => c.r === r && c.s === s), place = any(['hole', 'board']);
  const me = [pickCard(14, 0), pickCard(12, 1)], him = [pickCard(3, 2), pickCard(8, 0)], board = [14, 7, 9, 2, 4].map((r, i) => pickCard(r, [2, 3, 1, 0, 3][i])), star = place === 'hole' ? me[0] : board[0];
  const b = {}; for (let k = 1 + int(6); k > 0; k--) { const id = any(RR.BUFF_IDS.filter(x => x !== 'lucky')); b[id] = Math.min(3, (b[id] || 0) + 1); }
  for (const id in b) for (let k = 0; k < b[id]; k++) G.applyBuff(star, id);
  ok('every buff is on the card', JSON.stringify(RR.buffsOn(star).map(x => [x, star.b[x]])) === JSON.stringify(RR.BUFF_IDS.filter(x => b[x]).map(x => [x, b[x]])), star.b);
  const ids = [].concat(me, him, board).map(c => c.id); f.shoe = f.shoe.filter(i => ids.indexOf(i) < 0).concat(ids.slice().reverse());
  /* a magnetic card jumps the queue, so it gets its magnet back after the deal */
  const magnet = b.magnet; if (magnet) delete star.b.magnet; if (!Object.keys(star.b).length) star.b = null;
  const money = R.cheddar; G.deal(R); if (magnet) G.applyBuff(star, 'magnet', magnet); const chips = f.stack, ev = G.raise(R), tot = ev.find(e => e.t === 'total');
  if (!tot) { ok('a pair of aces wins', false, f.h.result); continue; }
  let P = 15 + 11 + 10 + 9 + 7, M = 4; const again = b.echo || 0, val = id => V[id][b[id] - 1]; let gold = 0, back = 0;
  /* P so far: a pair and the four scoring cards beside the star, A Q 9 7 */
  for (let k = 0; k <= again; k++) { P += 11 + (b.loaded ? val('loaded') : 0); M += (b.hot ? val('hot') : 0) + (b.ghost ? val('ghost') : 0) + (b.magnet && place === 'hole' ? val('magnet') : 0) + (b.wild ? val('wild') : 0); if (b.glass) M *= val('glass'); if (b.cursed) M *= val('cursed'); gold += b.gilded ? val('gilded') : 0; back += b.sticky ? val('sticky') : 0; }
  const near = (a, c) => Math.abs(a - c) < 1e-6 * Math.max(1, c);
  ok('Pot with ' + JSON.stringify(b), near(tot.P, P), [tot.P, P]); ok(`Mult with ${JSON.stringify(b)} (${place})`, near(tot.M, M), [tot.M, M]); ok('cheddar', R.cheddar - money === gold, [R.cheddar - money, gold]); ok('chips', f.stack - chips === 2 + back + (f.h.qualifies ? 1 : 0), [f.stack - chips, back]);
}
/* drafts never take a buff off a card, and give exactly what they show */
let most = 0, long = ['', ''];
for (let t = 0; t < 300; t++) {
  const R = G.newRun({ seed: 'D' + t, rat: any(['river', 'lab', 'king']) }); R.phase = 'draft';
  for (let k = 0; k < 40; k++) {
    R.floor = k >> 3; const o = any(G.rollCardOffers(R, 'x', 3, int(2))), was = new Map(R.deck.map(c => [c.id, Object.assign({}, c.b)])), text = G.offerText(R, o), show = G.offerCards(R, o);
    ok('an offer has words and cards', text.title && text.text && show.length > 0 && !/undefined|NaN/.test(text.title + text.text + text.note), [o, text]); if (text.title.length > long[0].length) long[0] = text.title; if (text.text.length > long[1].length) long[1] = text.text;
    const seen = show.map(c => Object.assign({}, c.b)); G.applyOffer(R, o); let up = 0;
    for (const c of R.deck) { const old = was.get(c.id); if (!old) continue; for (const b in old) ok('a buff stays', lv(c, b) >= old[b], [o, old, c.b]); for (const b in c.b) if (c.b[b] !== (old[b] || 0)) { up++; ok('one level at a time', c.b[b] === (old[b] || 0) + 1 && (o.bs || [o.b]).includes(b), [o, old, c.b]); } most = Math.max(most, RR.buffsOn(c).length); }
    if (['rank', 'some', 'suit', 'level'].includes(o.type)) ok('an offer always does something', up > 0, o);
    if (['rank', 'some', 'level', 'suit'].includes(o.type)) show.forEach((c, i) => ok('the picture is right', JSON.stringify(RR.buffsOn(G.card(R, c.id) || c).map(b => lv(G.card(R, c.id) || c, b))) === JSON.stringify(RR.buffsOn({ b: seen[i] }).map(b => seen[i][b])), o));
  }
}

/* ---------- runs saved before version 2 ---------- */
const file = path.join(__dirname, 'old-saves.json'); let old = 0;
if (fs.existsSync(file)) for (const was of JSON.parse(fs.readFileSync(file, 'utf8'))) {
  const R = G.upgrade(JSON.parse(JSON.stringify(was))); old++; const f = R.fight, what = `old save ${was.seed}, ${was.phase}`;
  ok(what + ' keeps its cards', R.v === 2 && R.deck.length === was.deck.length && R.deck.every((c, i) => c.r === was.deck[i].r && c.s === was.deck[i].s && !('l' in c) && (was.deck[i].b ? c.b[was.deck[i].b] === was.deck[i].l : c.b === null)));
  ok(what + ' keeps the rest', ['cheddar', 'floor', 'table'].every(k => R[k] === was[k]) && JSON.stringify([R.charms, R.tricks, R.perks, R.pay]) === JSON.stringify([was.charms, was.tricks, was.perks, was.pay]));
  if (R.offer) for (const o of R.offer.options) if (['rank', 'add', 'some', 'cut', 'promote', 'suit', 'level'].includes(o.type)) { const x = G.offerText(R, o); ok(what + ' offer', x.title && !/undefined/.test(x.title + x.text)); G.offerCards(R, o); }
  if (f && R.phase === 'table') { ok(what + ' keeps the table', f.bank === was.fight.bank && f.d === was.fight.d); const { playHand, invariants } = require('./bot.js'); try { if (f.h && f.h.stage !== 'end') { ok(what + ' can finish the hand', f.stack >= 1); while (f.h.stage !== 'end') { if (f.h.choose) G.choose(R, 0); else if (G.canCheck(R)) G.check(R); else G.raise(R); } } invariants(R, what); for (let k = 0; k < 3 && !f.over; k++) playHand(R, { iters: 20 }); } catch (e) { ok(what, false, e.message); } }
}
console.log(`${n} checks, ${bad} wrong. ${hands} random hands, ${short} times a raise was out of reach, ${allin} all-in raises, ${folds} folds. Side bets that hit, all paid: ${JSON.stringify(hits)}. ${undone} misdeals. ${packs.charms.n} charm boxes and ${packs.tricks.n} trick bags. Most buffs on one card: ${most}. ${old} old saves.`);
console.log(`longest offer title: ${long[0]}\nlongest offer text: ${long[1]}`); process.exitCode = bad ? 1 : 0;
