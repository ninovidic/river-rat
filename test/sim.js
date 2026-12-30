/* Balance report. node test/sim.js [runs per core] [rat] [stake] [options for the player, like '{"ante":1}' or '{"aim":3,"nerve":1}'] */
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const { RR, playRun } = require('./bot.js');
if (!isMainThread) {
  const out = [], err = [];
  for (let i = 0; i < workerData.n; i++) {
    try { const r = playRun(Object.assign({ seed: 'S' + workerData.w + '_' + i, rat: workerData.rat, stake: workerData.stake, save: i % 10 === 0, iters: 100 }, workerData.o)); out.push({ won: r.won, tables: r.tables, stats: r.run.stats }); }
    catch (e) { err.push(e.stack.split('\n').slice(0, 4).join('\n')); }
  }
  parentPort.postMessage({ out, err }); return;
}
const n = +process.argv[2] || 100, rat = process.argv[3] || 'river', stake = +process.argv[4] || 0, o = JSON.parse(process.argv[5] || '{}'), W = 4; let all = [], err = [], left = W; const t0 = Date.now();
for (let w = 0; w < W; w++) new Worker(__filename, { workerData: { n, w, rat, stake, o } }).on('message', m => { all = all.concat(m.out); err = err.concat(m.err); if (--left === 0) report(); });
const med = a => { a = a.slice().sort((x, y) => x - y); return a.length ? a[a.length >> 1] : 0; }, avg = a => a.reduce((x, y) => x + y, 0) / (a.length || 1), pc = v => (100 * v).toFixed(0) + '%';
function report() {
  console.log(`${all.length} runs, ${((Date.now() - t0) / 1000).toFixed(0)}s, ${err.length} errors`); err.slice(0, 5).forEach(e => console.log(e));
  console.log('win rate ' + pc(avg(all.map(r => r.won ? 1 : 0))) + `, tables cleared avg ${avg(all.map(r => r.tables.filter(t => t.won).length)).toFixed(1)}`);
  console.log('table   reached  cleared  hands  ante  wins   med hit      bank   hits/bank  cheddar  chips');
  for (let fl = 0; fl < 5; fl++) for (let t = 0; t < 3; t++) {
    const x = [].concat(...all.map(r => r.tables.filter(a => a.floor === fl && a.table === t))); if (!x.length) continue;
    const d = [].concat(...x.map(a => a.dmg));
    console.log(`${fl + 1}-${t + 1}`.padEnd(8) + pc(x.length / all.length).padStart(7) + pc(avg(x.map(a => a.won ? 1 : 0))).padStart(9) + avg(x.map(a => a.hands)).toFixed(1).padStart(7) + avg(x.map(a => a.antes / a.hands)).toFixed(1).padStart(6) + avg(x.map(a => a.dmg.length)).toFixed(1).padStart(6) + RR.fmt(med(d)).padStart(10) + RR.fmt(med(x.map(a => a.bank))).padStart(10) + (med(x.map(a => a.bank)) / med(d)).toFixed(1).padStart(10) + avg(x.map(a => a.money)).toFixed(0).padStart(9) + avg(x.filter(a => a.won).map(a => a.stack)).toFixed(0).padStart(7));
  }
  const tb = [].concat(...all.map(r => r.tables)).length; console.log(`spent per run ${avg(all.map(r => r.stats.spent)).toFixed(0)}, side bets staked ${avg(all.map(r => r.stats.sideBet)).toFixed(0)} won ${avg(all.map(r => r.stats.sideWon)).toFixed(0)}`);
  const D = {}; all.forEach(r => r.tables.forEach(t => { const k = D[t.d] = D[t.d] || { n: 0, w: 0, h: 0 }; k.n++; k.w += t.won ? 1 : 0; k.h += t.hands; }));
  console.log('\ndealer clear rates: ' + Object.keys(D).sort((a, b) => D[a].w / D[a].n - D[b].w / D[b].n).map(k => `${k} ${pc(D[k].w / D[k].n)}(${D[k].n})`).join('  '));
}
