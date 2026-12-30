/* What is each charm worth? Average damage per hand and chip of Ante with it, divided by without it, early and late in a run.
   node test/power.js [hands] [only,these,charms] [ante, 1 if left out] */
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const { RR, G, playHand } = require('./bot.js');
function measure(ids, late, hands, seed) {
  const dmg = []; let wins = 0, money = 0, chips = 0, n = 0; const ante = +process.argv[4] || 1;
  for (let k = 0; n < hands; k++) {
    const run = G.newRun({ seed: seed + k }); run.charms = []; run.tricks = []; run.cheddar = 10;
    if (late) { for (let c = 0; c < 9; c++) run.pay[c] = 3; ['kicker', 'twotone', 'album', 'streak'].forEach(id => { if (!ids.includes(id)) G.addCharm(run, id); }); for (let i = 0; i < 4; i++) G.applyOffer(run, G.rollCardOffers(run, 'x', 1, 0)[0]); run.perks.bracelet = 1; run.floor = 3; }
    ids.forEach(id => { const c = G.addCharm(run, id); if (c && c.n != null) c.n = { chair: 16, ashtray: 22, snowball: 18, streak: 1.25, hustle: 24, towel: 1.75, trophy: 2 }[id] || c.n; });
    run.phase = 'tables'; run.offer = { kind: 'tables', options: [{ d: 'fish', bounty: null }] }; const D = RR.DEALERS.fish.rule; RR.DEALERS.fish.rule = {};
    const f = G.sit(run, 0); f.bank = f.bankMax = 1e15; const m0 = run.cheddar;
    while (!f.over && n < hands && f.hand < 5) { const c0 = f.stack; playHand(run, { iters: 90, ante }); n++; chips += f.stack - c0; if (f.h.result === 'win') { wins++; dmg.push(f.h.total / f.h.ante); } else dmg.push(0); }
    money += run.cheddar - m0; RR.DEALERS.fish.rule = D;
  }
  dmg.sort((a, b) => a - b); const cut = Math.floor(n * 0.96); /* a Royal now and then would drown out everything else */
  return { dmg: dmg.slice(0, cut).reduce((a, b) => a + b, 0) / cut, win: wins / n, money: money / n, chips: chips / n };
}
if (!isMainThread) { parentPort.postMessage(workerData.ids.map(id => ({ id, e: measure(id ? [id] : [], 0, workerData.n, 'e'), l: measure(id ? [id] : [], 1, workerData.n, 'l') }))); return; }
const n = +process.argv[2] || 3000, ids = [''].concat(process.argv[3] ? process.argv[3].split(',') : RR.CHARM_IDS), W = 4; let res = [], left = W;
for (let w = 0; w < W; w++) new Worker(__filename, { workerData: { n, ids: ids.filter((_, i) => i % W === w) } }).on('message', m => {
  res = res.concat(m); if (--left) return;
  const b = res.find(r => !r.id);
  console.log(`baseline early: ${b.e.dmg.toFixed(0)}/hand, wins ${(100 * b.e.win).toFixed(0)}%, money ${b.e.money.toFixed(2)}   late: ${b.l.dmg.toFixed(0)}, wins ${(100 * b.l.win).toFixed(0)}%, money ${b.l.money.toFixed(2)}, chips ${b.l.chips.toFixed(2)}`);
  for (let rar = 0; rar < 4; rar++) console.log(['COMMON', 'UNCOMMON', 'RARE', 'LEGENDARY'][rar] + '\n' + res.filter(r => r.id && RR.CHARMS[r.id].rar === rar).sort((x, y) => y.l.dmg - x.l.dmg).map(r => `  ${r.id.padEnd(12)} early x${(r.e.dmg / b.e.dmg).toFixed(2)}  late x${(r.l.dmg / b.l.dmg).toFixed(2)}  win ${(100 * (r.l.win - b.l.win)).toFixed(0).padStart(3)}  money ${(r.l.money - b.l.money).toFixed(2)}  chips ${(r.l.chips - b.l.chips).toFixed(2)}`).join('\n'));
});
