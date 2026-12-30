/* Deals exact hands and checks what every bet costs and pays, chip by chip. Run: node test/blind.js */
require('../js/core.js'); require('../js/content.js'); require('../js/game.js');
const RR = globalThis.RR, G = RR.G; let bad = 0, n = 0;
const ok = (what, got, want) => { n++; if (got !== want) { bad++; console.log(`WRONG ${what}: got ${got}, want ${want}`); } };
/* a clean deck gets the casino's own odds, so the hands below can use them right away */
const casino = {}; for (const k of RR.SIDE_IDS) if (!RR.SIDES[k].pot) casino[k] = RR.SIDES[k].rows.map(r => r[1]);
for (let i = 0; i < 25; i++) { const R = G.newRun({ seed: 'O' + i }); R.phase = 'tables'; R.offer = { options: [{ d: 'goat', bounty: null }] }; G.sit(R, 0); ok('clean deck odds', JSON.stringify(R.fight.odds), JSON.stringify(casino)); }
G.sideOdds = R => casino;
/* '14h' = ace of hearts */
const C = t => { const m = /^(\d+)([shcd])$/.exec(t); return [+m[1], 'shcd'.indexOf(m[2])]; };
function table(o) {
  const R = G.newRun({ seed: 'B' + n, rat: 'river', stake: o.stake || 0 }); R.tricks = o.tricks || []; for (const c of o.charms || []) G.addCharm(R, c); for (const p of o.perks || []) { R.perks[p] = 1; if (RR.PERKS[p].open) R.open[RR.PERKS[p].open] = 1; }
  R.offer = { options: [{ d: o.dealer || 'goat', bounty: null }] }; R.phase = 'tables'; R.floor = o.floor || 0; G.sit(R, 0); const f = R.fight; f.bank = f.bankMax = 1e15; f.hand = (o.hand || 2) - 1; if (o.stack) f.stack = o.stack; G.fit(R); return R;
}
/* cards come off the shoe in this order: you, you, dealer, dealer, board */
function play(o) {
  const R = table(o), f = R.fight, card = t => { const [r, s] = C(t); return R.deck.find(c => c.r === r && c.s === s); }, ids = [].concat(o.me, o.him, o.board).map(t => card(t).id);
  if (new Set(ids).size !== 9) throw new Error('same card twice');
  for (const t in o.buffs) card(t).b = o.buffs[t];
  f.shoe = f.shoe.filter(i => ids.indexOf(i) < 0).concat(ids.slice().reverse());
  if (o.ante) ok('ante ' + o.ante, G.bet(R, 'ante', o.ante), o.ante); for (const k in o.side) ok('side bet', G.bet(R, k, o.side[k]), o.side[k]);
  const from = f.stack, ev = G.deal(R), left = f.stack;
  for (const t of o.use || []) ev.push(...G.trick(R, R.tricks.indexOf(t), [{ place: 'hole', i: 0 }]));
  if (o.at !== 'pre') { ev.push(...G.check(R)); if (o.at === 'river' || o.at === 'fold') ev.push(...G.check(R)); }
  ev.push(...(o.at === 'fold' ? G.fold(R) : G.raise(R)));
  const one = t => ev.find(e => e.t === t), pay = one('blind'), tot = one('total');
  return { R, f, h: f.h, chips: f.stack - from, bet: from - left, blind: pay ? pay.v : 0, total: tot && tot.v, x: tot && tot.R, P: tot && tot.P, M: tot && tot.M, play: f.h.play, ev, one };
}
const dry = ['2c', '7d', '9h', '13s', '4d'];                                /* nobody gets much from this board */
const lose = { me: ['3s', '5h'], him: ['13d', '8c'], board: dry };          /* dealer has a pair of kings */
const loseNQ = { me: ['3s', '5h'], him: ['14d', '8c'], board: dry };        /* dealer has ace high: no pair */
const lose2 = { me: ['7s', '4h'], him: ['9d', '9c'], board: dry };          /* two pair loses to three nines */
const winQ = { me: ['14s', '13h'], him: ['7c', '8c'], board: dry };         /* pair of kings beats a pair of sevens */
const winNQ = { me: ['14s', '13h'], him: ['3c', '8c'], board: dry };        /* dealer has king high */
const cost = (o, x) => play(Object.assign({}, o, x)).chips;

/* what a hand costs, for Antes of 1, 2 and 4 */
for (const a of [1, 2, 4]) {
  const w = (o, x) => cost(o, Object.assign({ ante: a, stack: 40 }, x)), t = `ante ${a}: `;
  ok(t + 'fold', w(lose, { at: 'fold' }), -2 * a);
  ok(t + 'lose 4X', w(lose, { at: 'pre' }), -6 * a); ok(t + 'lose 2X', w(lose, { at: 'flop' }), -4 * a); ok(t + 'lose 1X', w(lose, { at: 'river' }), -3 * a);
  ok(t + 'lose 4X, dealer without a pair', w(loseNQ, { at: 'pre' }), -5 * a); ok(t + 'lose 2X, no pair', w(loseNQ, { at: 'flop' }), -3 * a); ok(t + 'lose 1X, no pair', w(loseNQ, { at: 'river' }), -2 * a);
  ok(t + 'win pays the Ante', w(winQ, { at: 'pre' }), a); ok(t + 'win at the river pays the same', w(winQ, { at: 'river' }), a); ok(t + 'win, dealer without a pair', w(winNQ, { at: 'pre' }), 0);
  ok(t + 'High Limit', w(winQ, { at: 'pre', perks: ['limit'] }), 2 * a);
  ok(t + 'tie', w({ me: ['3s', '5h'], him: ['3d', '5c'], board: ['10c', '11d', '9h', '13s', '14d'] }, { at: 'pre' }), 0);
  ok(t + 'guide dog: fold', w(lose, { at: 'fold', charms: ['guide'] }), -a); ok(t + 'guide dog: lose 4X', w(lose, { at: 'pre', charms: ['guide'] }), -5 * a);
  ok(t + 'insurance: lose 4X', w(lose, { at: 'pre', charms: ['umbrella'] }), -4 * a); ok(t + 'insurance: fold', w(lose, { at: 'fold', charms: ['umbrella'] }), -2 * a);
  ok(t + 'whale: fold', w(lose, { at: 'fold', dealer: 'whale', floor: 2 }), -3 * a); ok(t + 'whale: lose 4X', w(lose, { at: 'pre', dealer: 'whale', floor: 2 }), -7 * a); ok(t + 'whale: win', w(winQ, { at: 'pre', dealer: 'whale', floor: 2 }), a);
  ok(t + 'early bird, first hand', w(lose, { at: 'pre', perks: ['early'], hand: 1 }), -Math.max(0, 6 * a - 6)); ok(t + 'early bird, second hand', w(lose, { at: 'pre', perks: ['early'], hand: 2 }), -6 * a); ok(t + 'early bird: fold', w(lose, { at: 'fold', perks: ['early'], hand: 1 }), -Math.max(0, 2 * a - 6));
  ok(t + 'towel: two pair', w(lose2, { at: 'pre', charms: ['towel'] }), 0); ok(t + 'towel: less than two pair', w(lose, { at: 'pre', charms: ['towel'] }), -6 * a);
  ok(t + 'porcupine: fold', w(lose, { at: 'fold', dealer: 'porcupine' }), -2 * a - 2); ok(t + 'porcupine: lose 4X', w(lose, { at: 'pre', dealer: 'porcupine' }), -6 * a - 2);
  ok(t + 'cursed cards', w(lose, { at: 'pre', buffs: { '3s': { cursed: 1 }, '9h': { hot: 1, cursed: 2 }, '8c': { cursed: 1 } } }), -6 * a - 4);
  ok(t + 'double or nothing', w(lose, { at: 'river', dealer: 'donkey', tricks: ['double'], use: ['double'] }), -6 * a);
  ok(t + 'python: two checks', w(lose, { at: 'river', dealer: 'snake' }), -3 * a - 2);
  /* what a raise costs: never more than 4, 2 or 1 times the Ante, and less when the raise is smaller */
  const p = (o, x) => play(Object.assign({ ante: a, stack: 40 }, o, x));
  let r = p(winQ, { at: 'pre' }); ok(t + 'bets', r.bet, 2 * a); ok(t + '4X costs', r.play, 4 * a); ok(t + 'counts for', r.x, 4 * a);
  r = p(winQ, { at: 'pre', dealer: 'turtle' }); ok(t + 'tortoise 3X costs', r.play, 3 * a); ok(t + 'tortoise counts for', r.x, 3 * a);
  r = p(winQ, { at: 'pre', charms: ['trigger'] }); ok(t + 'itchy trigger costs', r.play, 4 * a); ok(t + 'itchy trigger counts for', r.x, 5 * a);
  r = p(winQ, { at: 'river', charms: ['snail'] }); ok(t + 'slow play costs', r.play, a); ok(t + 'slow play counts for', r.x, 3 * a);
}
/* extra losses stop at an empty stack */
ok('double or nothing takes no more than you have', play(Object.assign({ at: 'pre', ante: 2, stack: 15, tricks: ['double'], use: ['double'], dealer: 'donkey' }, lose)).f.stack, 0);
/* overtime: 5 hands, then 1 chip, 2 chips, 3 chips */
for (const [hand, fee] of [[5, 0], [6, 1], [7, 2], [8, 3], [12, 7]]) ok('overtime, hand ' + hand, cost(lose, { at: 'fold', hand, stack: 40 }), -2 - fee);
ok('overtime with a reserved seat', cost(lose, { at: 'fold', hand: 8, stack: 40, perks: ['seat'] }), -3); ok('overtime leaves enough for a hand', cost(lose, { at: 'fold', hand: 12, stack: 5 }), -4);

/* every hand the casino Blind pays on, at each raise size */
const him = ['3c', '8s'], wins = [
  ['High Card', 0, ['14s', '12h'], ['2c', '7d', '9h', '13s', '4d'], 0], ['Pair', 0, ['14s', '12h'], ['12c', '7d', '9h', '2s', '4d'], 0], ['Two Pair', 0, ['14s', '12h'], ['12c', '14d', '9h', '2s', '4d'], 0], ['Three of a Kind', 0, ['12s', '12h'], ['12c', '7d', '9h', '2s', '4d'], 0],
  ['Straight', 1, ['13s', '12h'], ['11c', '10d', '9h', '2s', '4d'], 0], ['Flush', 1.5, ['13h', '12h'], ['2h', '10d', '9h', '6h', '4d'], 0], ['Full House', 3, ['13h', '13d'], ['13c', '10d', '10h', '6h', '4d'], 1], ['Four of a Kind', 10, ['13h', '13d'], ['13c', '13s', '10h', '6h', '4d'], 1],
  ['Straight Flush', 50, ['9h', '10h'], ['8h', '7h', '6h', '2c', '4d'], 1], ['Royal Flush', 500, ['14h', '13h'], ['12h', '11h', '10h', '2c', '4d'], 0]];
wins.forEach(([name, odds, me, board, pays], cat) => {
  for (const ante of [1, 3]) for (const [at, x] of [['pre', 4], ['flop', 2], ['river', 1]]) {
    const r = play({ me, him, board, at, ante, stack: 40 }), t = `${name}, ante ${ante}: `; ok(t + 'type', r.h.mineCat, cat); ok(t + 'chips', r.chips, pays * ante); ok(t + 'blind', r.blind, odds * ante); ok(`${t}at ${x}X`, r.x, (x + odds) * ante); ok(t + 'damage', r.total, Math.floor(r.P * r.M * (x + odds) * ante));
  }
  const w = o => play(Object.assign({ me, him, board, at: 'pre' }, o)).blind, trips = [3, 6, 7].indexOf(cat) >= 0;
  ok(name + ' big blind', w({ charms: ['bigblind'] }), odds * 3); ok(name + ' mice', w({ charms: ['mice'] }), odds + (trips ? 5 : 0)); ok(name + ' mice + big blind', w({ charms: ['mice', 'bigblind'] }), (odds + (trips ? 5 : 0)) * 3);
  ok(name + ' low blinds', w({ perks: ['lowblind'] }), odds || (cat === 2 || cat === 3 ? 1 : 0)); ok(name + ' whale', w({ dealer: 'whale', floor: 2 }), odds * 2); ok(name + ' house key at the whale', w({ dealer: 'whale', floor: 2, charms: ['key'] }), odds);
  const c = play({ me, him, board, at: 'pre', charms: ['shades'] }).ev.filter(e => e.t === 'money' && e.uid).reduce((a, e) => a + e.v, 0); ok(name + ' window blinds', c, cat < 4 ? 2 : 0);
});

/* side bets: the chips you bet leave the stack, a hit pays the odds on every one of them and gives them back */
const S = (o, side, x) => play(Object.assign({ at: 'fold', stack: 60, side, him, perks: ['oflop', 'obad', 'ojack'] }, o, x));
for (const v of [1, 3, 10]) {
  const hit = (what, o, side, rate) => { const r = S(o, { [side]: v }); const e = r.ev.find(x => x.t === 'side' && x.id === side); ok(`${what} ${v}`, e && e.win, rate * v + v); ok(`${what} ${v} chips`, r.chips, -2 + rate * v); };
  hit('trips, three of a kind', { me: wins[3][2], board: wins[3][3] }, 'trips', 3); hit('trips, straight', { me: wins[4][2], board: wins[4][3] }, 'trips', 4); hit('trips, flush', { me: wins[5][2], board: wins[5][3] }, 'trips', 7); hit('trips, full house', { me: wins[6][2], board: wins[6][3] }, 'trips', 8); hit('trips, quads', { me: wins[7][2], board: wins[7][3] }, 'trips', 30); hit('trips, royal', { me: wins[9][2], board: wins[9][3] }, 'trips', 50);
  hit('pockets, low pair', { me: ['5s', '5h'], board: dry }, 'pockets', 3); hit('pockets, A-K suited', { me: ['14h', '13h'], board: dry }, 'pockets', 25); hit('pockets, aces', { me: ['14h', '14s'], board: dry }, 'pockets', 30);
  hit('flop, pair', { me: ['5s', '6h'], board: ['12c', '12d', '9h', '2s', '4d'] }, 'flop', 1); hit('flop, trips', { me: ['5s', '6h'], board: ['12c', '12d', '12h', '2s', '4d'] }, 'flop', 30);
  ok('trips miss ' + v, S({ me: ['3s', '5h'], board: dry }, { trips: v }).chips, -2 - v); ok('trips miss, loose slots ' + v, S({ me: ['7s', '4h'], board: dry, charms: ['slots'] }, { trips: v }).chips, -2); ok('miss with a comp card ' + v, S({ me: ['3s', '5h'], board: dry, charms: ['comp'] }, { trips: v }).chips, -2 - Math.max(0, v - 5));
  const j = S({ me: wins[6][2], board: wins[6][3] }, { jackpot: v }); ok('jackpot, full house ' + v, j.one('side').win, v + Math.floor(26 * 0.2)); ok('jackpot pot after ' + v, j.R.jackpot, 26 - Math.floor(26 * 0.2));
  const b = S(lose2, { bad: v }, { at: 'pre' }); ok('bad beat needs a big loser ' + v, b.chips, -6 - v); const b3 = S({ me: ['9d', '9c'], him: ['7s', '7c'], board: dry }, { bad: v }, { at: 'pre' }); ok('bad beat, three of a kind loses ' + v, b3.one('side').win, 10 * v);
  /* a hand you throw away can still be the bad beat, whichever side was behind */
  const f1 = S({ me: ['9d', '9c'], him: ['13h', '13d'], board: dry }, { bad: v }); ok('bad beat, folded three of a kind ' + v, f1.one('side') && f1.one('side').win, 10 * v); ok('and it is just a fold otherwise ' + v, f1.chips, -2 + 9 * v); const f2 = S({ me: ['13h', '13d'], him: ['9d', '9c'], board: dry }, { bad: v }); ok('bad beat, folded the better hand ' + v, f2.one('side') && f2.one('side').win, 10 * v); ok('bad beat, fold without a big loser ' + v, S({ me: ['3s', '5h'], board: dry }, { bad: v }).chips, -2 - v);
}

let hit = 0; for (let i = 0; i < 1500; i++) { n++; const r = play({ me: wins[1][2], him, board: wins[1][3], at: 'pre', charms: ['blindluck'] }); if (r.blind === 10) hit++; else if (r.blind) bad++; } if (Math.abs(hit / 1500 - 0.2) > 0.04) { bad++; console.log('Blind Luck hits', hit / 1500); }
console.log(`${n} checks, ${bad} wrong. Blind Luck paid ${(hit / 15).toFixed(1)}% of wins (should be 20%)`); process.exitCode = bad ? 1 : 0;
