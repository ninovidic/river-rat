/* Checks the hand evaluator, then plays real casino Ultimate Texas Hold'em with it and compares
   the result with the published house edges. Run: node test/rules.js [million hands per core] */
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
require('../js/core.js'); require('../js/content.js');
const RR = globalThis.RR, { handKey, keyCat, NOMODS, H, evaluate } = RR;
const deck = []; for (let s = 0; s < 4; s++) for (let r = 2; r <= 14; r++) deck.push({ id: deck.length, r, s, b: null, x: 0 });

if (!isMainThread) {
  const N = workerData.n, rand = RR.mulberry(workerData.seed), d = deck.slice();
  let net = 0, sq = 0, bet = 0, folds = 0, four = 0, trips = 0, bad = 0, pockets = 0; const cats = new Array(13).fill(0);
  const seven = new Array(7), his = new Array(7), one = new Array(6);
  for (let t = 0; t < N; t++) {
    for (let i = 0; i < 9; i++) { const j = i + Math.floor(rand() * (52 - i)); const x = d[i]; d[i] = d[j]; d[j] = x; }
    const a = d[0], b = d[1], hi = Math.max(a.r, b.r), lo = Math.min(a.r, b.r), su = a.s === b.s;
    for (let i = 0; i < 2; i++) seven[i] = d[i], his[i] = d[2 + i];
    for (let i = 0; i < 5; i++) seven[2 + i] = his[2 + i] = d[4 + i];
    const me = handKey(seven, 7, NOMODS), him = handKey(his, 7, NOMODS), mc = keyCat(me), hc = keyCat(him);
    cats[mc]++;
    let play = 0;
    if (hi === lo ? hi >= 3 : hi === 14 || (hi === 13 && (su || lo >= 5)) || (hi === 12 && (su ? lo >= 6 : lo >= 8)) || (hi === 11 && (su ? lo >= 8 : lo >= 10))) { play = 4; four++; }
    else {
      const f = keyCat(handKey(seven, 5, NOMODS)), fl = [d[4], d[5], d[6]];
      const hidden = hi === lo ? hi > 2 : fl.some(c => c.r === a.r || c.r === b.r);
      const flush4 = [0, 1, 2, 3].some(s => seven.slice(0, 5).filter(c => c.s === s).length === 4 && [a, b].some(c => c.s === s && c.r >= 10));
      const boardCat = fl[0].r === fl[1].r && fl[1].r === fl[2].r ? 3 : 0;
      if ((f >= 2 && f > boardCat) || (hidden && f >= 1) || flush4) play = 2;
      else {
        /* river: hidden pair or better, or fewer than 21 dealer outs */
        const brd = d.slice(4, 9), bk = keyCat(handKey(brd, 5, NOMODS));
        let ok = mc > bk && (mc >= 2 || hi === lo || brd.some(c => c.r === a.r || c.r === b.r)) && (mc !== 2 || bk !== 1 || brd.some(c => c.r === a.r || c.r === b.r) || hi === lo);
        if (!ok) {
          let outs = 0; for (let i = 0; i < 5; i++) one[i] = brd[i];
          for (let i = 0; i < 52; i++) { if (i < 2 || (i >= 4 && i < 9)) continue; one[5] = d[i]; if (handKey(one, 6, NOMODS) > me) outs++; }
          ok = outs < 21;
        }
        if (ok) play = 1;
      }
    }
    let w;
    if (!play) { w = -2; folds++; bet += 2; }
    else {
      bet += 2 + play;
      const q = hc >= 1;
      if (me > him) w = play + (q ? 1 : 0) + RR.BLIND[mc];
      else if (me < him) w = -play - 1 - (q ? 1 : 0);
      else w = 0;
    }
    net += w; sq += w * w;
    trips += { 9: 50, 8: 40, 7: 30, 6: 8, 5: 7, 4: 4, 3: 3 }[mc] || -1;
    const lk = me === him ? -1 : me < him ? mc : hc;
    bad += { 8: 7500, 7: 500, 6: 50, 5: 30, 4: 20, 3: 9 }[lk] || -1;
    pockets += hi === lo ? (hi === 14 ? 30 : hi >= 11 ? 10 : 3) : hi === 14 && lo === 13 ? (su ? 25 : 15) : hi === 14 && lo >= 11 ? (su ? 20 : 5) : -1;
  }
  parentPort.postMessage({ N, net, sq, bet, folds, four, trips, bad, pockets, cats });
  return;
}

/* evaluator: the chosen best five must be worth exactly the seven-card value, with every rule change */
const r0 = RR.mulberry(7), pickN = n => { const d = deck.slice(), o = []; while (o.length < n) o.push(d.splice(Math.floor(r0() * d.length), 1)[0]); return o; };
let bad = 0, checked = 0;
for (const mods of [NOMODS, { four: true }, { gap: true }, { smear: true }, { four: true, gap: true, smear: true }]) for (let t = 0; t < 60000; t++) {
  const c = pickN(5 + (t % 4)).map(x => Object.assign({}, x, { b: r0() < 0.06 ? { hot: 1, wild: 2 } : null }));
  if (t % 3 === 0) c[1] = Object.assign({}, c[0]), c[2] = Object.assign({}, r0() < 0.5 ? c[0] : c[2]);
  if (t % 9 === 0) c[3] = Object.assign({}, c[0]), c[4] = Object.assign({}, r0() < 0.5 ? c[0] : c[4]);
  const e = evaluate(c, mods, 2), five = e.best.map(i => c[i]), k = handKey(five, five.length, mods);
  checked++;
  const need = mods.four ? 65536 : 1; /* with 4-card hands the fifth card is only a kicker */
  if (e.best.length !== 5 || new Set(e.best).size !== 5 || keyCat(k) !== e.cat || Math.floor(k / need) !== Math.floor(e.key / need)) { if (bad++ < 5) console.log('MISMATCH', mods, c.map(x => RR.cardName(x) + (x.b ? '*' : '')).join(' '), e.name, RR.HANDS[keyCat(k)]); }
}
console.log(`evaluator: ${checked} random hands, ${bad} mismatches`);
const t0 = Date.now(), sample = []; for (let i = 0; i < 20000; i++) sample.push(pickN(7));
for (let k = 0; k < 100; k++) for (const s of sample) handKey(s, 7, NOMODS);
console.log(`speed: ${(2e6 / (Date.now() - t0) / 1000).toFixed(1)} million hands/s`);

const cores = 4, per = Math.round((+process.argv[2] || 3) * 1e6), all = [];
for (let i = 0; i < cores; i++) new Worker(__filename, { workerData: { n: per, seed: 1000 + i } }).on('message', m => {
  all.push(m); if (all.length < cores) return;
  const s = k => all.reduce((a, x) => a + x[k], 0), N = s('N');
  const pc = v => (100 * v).toFixed(2) + '%', se = Math.sqrt(s('sq') / N / N);
  const cats = all[0].cats.map((_, i) => all.reduce((a, x) => a + x.cats[i], 0) / N);
  const real = [.1741, .4383, .2350, .0483, .0462, .0303, .0260, .00168, .00031];
  console.log(`\n${(N / 1e6).toFixed(0)} million hands of casino Ultimate Texas Hold'em`);
  console.log(`house edge on the ante: ${pc(-s('net') / N)} +/- ${pc(se)}   published: 2.19% perfect play, about 2.4% with the simple strategy used here`);
  console.log(`edge per unit bet:      ${pc(-s('net') / s('bet'))}   published: 0.53%`);
  console.log(`4X raises:              ${pc(s('four') / N)}   published: 37.7%`);
  console.log(`folds:                  ${pc(s('folds') / N)}`);
  console.log(`Trips side bet edge:    ${pc(-s('trips') / N)}   published: 3.50%`);
  console.log(`Pockets side bet edge:  ${pc(-s('pockets') / N)}   exact: 8.90%`);
  console.log(`Bad Beat edge:          ${pc(-s('bad') / N)}   published: 14.79% (huge variance)`);
  console.log('hand frequencies (seen / known):', cats.slice(0, 8).map((c, i) => `${RR.HANDS[i]} ${pc(c)}/${pc(real[i])}`).join(', '));
});
