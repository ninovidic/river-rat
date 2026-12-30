/* The rules for placing bets, buffs that stack, and runs saved by older versions. Run: node test/bets.js */
const fs = require('fs'), path = require('path');
require('../js/core.js'); require('../js/content.js'); require('../js/game.js');
const RR = globalThis.RR, G = RR.G, { H, lv } = RR; let bad = 0, n = 0; RR.TUNE.oddsHands = 300;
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
console.log(`${n} checks, ${bad} wrong. ${hands} random hands, ${short} times a raise was out of reach, ${allin} all-in raises, ${folds} folds. Most buffs on one card: ${most}. ${old} old saves.`);
console.log(`longest offer title: ${long[0]}\nlongest offer text: ${long[1]}`); process.exitCode = bad ? 1 : 0;
