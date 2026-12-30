/* Plays the real page by clicking it, and checks that the screen always agrees with the engine.
   node test/play.js [seconds] [phone,desk,...] [speed] [rat] [setup js, R = run]
   FORCE=fox,owl/bull,cat sends page 1 to the fox then the owl, page 2 to the bull then the cat. EASY=0.02 shrinks every bankroll */
const { chromium } = require('playwright'), path = require('path');
const SIZES = { phone: [390, 700], small: [360, 640], pane: [720, 800], desk: [1280, 720], land: [844, 390] };
const [, , SECS, sizes, speed, rat, setup] = process.argv, secs = +(SECS || 45), page0 = process.env.PAGE || 'file://' + path.resolve(__dirname, '../index.html');
const BRAIN = require('./brain.js');
(async () => {
  const b = await chromium.launch(), list = (sizes || 'phone,desk').split(',');
  const res = await Promise.all(list.map(async (sz, n) => {
    const [W, H] = SIZES[sz], p = await b.newPage({ viewport: { width: W, height: H } }), errs = [];
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 400)); }); p.on('pageerror', e => errs.push('PAGEERROR ' + (e.stack || e.message).slice(0, 500)));
    await p.goto(page0); await p.waitForTimeout(700);
    const prep = `(()=>{const UI=RR.UI,G=RR.G;UI.meta.speed=${+(speed || 10)};UI.meta.sfx=0;UI.meta.music=0;UI.meta.rats=RR.RAT_IDS.slice();UI.meta.stake=${n % 3};window.RAT=${JSON.stringify(rat || '')};})()`;
    await p.evaluate(prep); await p.evaluate(BRAIN);
    const patch = `(()=>{const G=RR.G,F=${JSON.stringify((process.env.FORCE || '').split('/')[n] || '')}.split(',').filter(Boolean),E=${+(process.env.EASY || 1)},rt=G.rollTables,br=G.bankroll; if(E!==1)G.bankroll=(...a)=>Math.max(50,Math.round(br(...a)*E)); if(F.length)G.rollTables=r=>{const o=rt(r);const k=r.forceN||0;r.forceN=k+1;if(k<F.length)r.offer.options=[{d:F[k],bounty:['cheddar','trick','sheet','fancy','charm'][k%5]}];else window.ALLDONE=1;return o;};addEventListener('pagehide',()=>sessionStorage.setItem('_mem',JSON.stringify(RR.UI.run&&RR.UI.run.phase!=='over'?RR.UI.run:null)));window.NOSHOP=${+(process.env.NOSHOP || 0)};})()`;
    await p.evaluate(patch);
    if (setup) await p.evaluate(`(()=>{const G=RR.G,UI=RR.UI,R=G.newRun({seed:'PLAY${n}',rat:'${rat || 'river'}',pool:RR.CHARM_IDS.slice()});UI.run=R;${setup};UI.saveRun();UI.resume(R);})()`);
    const t0 = Date.now(); let last = '', since = Date.now(), reloads = 0, nextReload = 9000 + n * 2500, stuck = '';
    while (Date.now() - t0 < secs * 1000) {
      let s = ''; try { s = await p.evaluate(`(()=>{const a=STEP(),r=RR.UI.run,f=r&&r.fight;return a+'|'+RR.UI.screen+'|'+(r?r.phase+r.floor+r.table+r.cheddar+(f?f.hand+f.stack+f.bank+(f.h?f.h.stage+f.h.hole:''):''):'')})()`); } catch (e) { errs.push('STEP ' + e.message.slice(0, 500)); await p.waitForTimeout(300); if (errs.length > 8) break; continue; }
      if (s !== last) { last = s; since = Date.now(); } else if (Date.now() - since > 12000) { stuck = s; await p.screenshot({ path: require("os").tmpdir() + `/stuck-${sz}-${n}.png` }); break; }
      if (await p.evaluate('!!window.ALLDONE')) break;
      if (Date.now() - t0 > nextReload) { /* a visitor reloads mid-hand: the run must come back exactly */
        nextReload += 14000; const keep = await p.evaluate(`JSON.stringify(LOG)`);
        await p.reload(); await p.waitForTimeout(500); const before = await p.evaluate(`sessionStorage.getItem('_mem')||'null'`); /* the run as it was when the page went away */ await p.evaluate(patch); await p.evaluate(BRAIN); await p.evaluate(`Object.assign(LOG,${keep});window.RAT=${JSON.stringify(rat || '')};`); reloads++;
        const saved = await p.evaluate(`JSON.stringify(RR.UI.store.get('run'))`); if (before !== 'null' && saved !== before) { const x = JSON.parse(before), y = JSON.parse(saved); errs.push('RELOAD changed the run: ' + (y ? Object.keys(x).filter(k => JSON.stringify(x[k]) !== JSON.stringify(y[k])).join(',') : 'gone') + ' in ' + s.slice(0, 60)); }
        since = Date.now();
      }
      await p.waitForTimeout(35);
    }
    const log = await p.evaluate(`JSON.stringify(LOG)`).catch(() => '{}'); await p.close(); return { sz, log: JSON.parse(log), errs, stuck, reloads };
  }));
  await b.close(); let ok = true;
  for (const r of res) { const L = r.log, clean = !r.errs.length && !(L.bad || []).length && !r.stuck; ok = ok && clean;
    console.log(`${r.sz}: ${clean ? 'clean' : 'PROBLEMS'}  hands ${L.hands} (won ${L.wins}, blind paid ${L.blind}) tables ${L.tables} runs ${L.runs} beaten ${L.won} deepest ${L.deepest}  bets ${L.bets} (sides ${L.sides}, cleared ${L.clears}) raise shut ${L.shut} all in ${L.allin} overtime ${L.overtime} cards with several buffs ${L.stacked}  tricks ${L.tricks} burns ${L.burns} packs ${L.packs} (trick bags ${L.bags}, full slots ${L.boxfull}, sold the new one ${L.boxsold}, sold an own one ${L.boxswap}) bought ${L.bought} rerolls ${L.rerolls} sold ${L.sold} reloads ${r.reloads}`);
    console.log('   results ' + JSON.stringify(L.results) + '  dealers ' + Object.keys(L.dealers || {}).join(' '));
    if (r.stuck) console.log('   STUCK at ' + r.stuck); for (const x of [...new Set(r.errs)].slice(0, 8)) console.log('   ERR ' + x); for (const x of (L.bad || []).slice(0, 12)) console.log('   BAD ' + x); }
  process.exit(ok ? 0 : 1);
})();
