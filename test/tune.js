/* Nudges each table's bankroll until the bot clears it at the target rate. node test/tune.js [iterations] [runs per core] */
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const { RR, playRun } = require('./bot.js');
if (!isMainThread) {
  parentPort.on('message', ({ bank, n, k }) => {
    RR.TUNE.bank = bank; const seen = Array(15).fill(0), won = Array(15).fill(0), hands = Array(15).fill(0); let wins = 0, errs = 0;
    for (let i = 0; i < n; i++) { let r; try { r = playRun({ seed: `T${k}_${workerData.w}_${i}`, iters: 80 }); } catch (e) { errs++; continue; } if (r.won) wins++; for (const t of r.tables) { const j = t.floor * 3 + t.table; seen[j]++; if (t.won) won[j]++; hands[j] += t.hands; } }
    parentPort.postMessage({ seen, won, hands, wins, errs });
  });
  return;
}
const target = [.96, .95, .92, .93, .91, .88, .92, .90, .86, .91, .89, .85, .90, .88, .72];
let bank = [].concat(...RR.TUNE.bank); const its = +process.argv[2] || 10, n = +process.argv[3] || 90, W = 4;
const ws = Array.from({ length: W }, (_, w) => new Worker(__filename, { workerData: { w } }));
const logit = p => Math.log(p / (1 - p)), nice = v => { const s = Math.pow(10, Math.floor(Math.log10(v)) - 1); return Math.round(v / s) * s; };
(async () => {
  for (let k = 0; k < its; k++) {
    const b = [0, 1, 2, 3, 4].map(f => bank.slice(f * 3, f * 3 + 3).map(nice));
    const rs = await Promise.all(ws.map(w => new Promise(ok => { w.once('message', ok); w.postMessage({ bank: b, n, k: k + '_' + Date.now() }); })));
    const sum = key => rs.reduce((a, r) => a.map((x, i) => x + r[key][i]), Array(15).fill(0)), seen = sum('seen'), won = sum('won'), hands = sum('hands');
    const rate = 1 / Math.sqrt(1 + k * 0.6);
    bank = bank.map((v, i) => { const p = Math.min(.995, Math.max(.05, (won[i] + 1.5) / (seen[i] + 2))); return v * Math.exp(Math.max(-1, Math.min(1.2, (logit(p) - logit(target[i])) * 0.75 * rate))); });
    for (let i = 1; i < 15; i++) bank[i] = Math.max(bank[i], bank[i - 1] * 1.05);
    console.log(`it ${k}: win ${(100 * rs.reduce((a, r) => a + r.wins, 0) / (n * W)).toFixed(1)}%  err ${rs.reduce((a, r) => a + r.errs, 0)}  clear ${won.map((w, i) => (100 * w / (seen[i] || 1)).toFixed(0)).join(' ')}  hands ${hands.map((h, i) => (h / (seen[i] || 1)).toFixed(1)).join(' ')}`);
  }
  console.log(JSON.stringify([0, 1, 2, 3, 4].map(f => bank.slice(f * 3, f * 3 + 3).map(nice)))); ws.forEach(w => w.terminate());
})();
