/* River Rat - start-up: sizes the page, wires the effects and opens the title (or the run you were in). */
(function (root) {
'use strict';
const RR = root.RR, { FX, UI } = RR, doc = root.document;
UI.boot(); UI.layout(); FX.init(UI.$('#bg'), UI.$('#fx'), UI.$('#app')); UI.applySettings(); FX.theme('title');
let t = 0; const fit = () => { root.clearTimeout(t); t = root.setTimeout(() => { UI.untip(); UI.layout(); FX.size(); if (UI.screen === 'table') UI.table.resize(); else UI.fit(); }, 60); };
root.addEventListener('resize', fit); root.addEventListener('orientationchange', fit);
if (root.matchMedia) { const q = root.matchMedia('(prefers-reduced-motion: reduce)'); q.addEventListener && q.addEventListener('change', UI.applySettings); }
/* a new version of the page puts you back in the run you were playing */
const hot = root.claude && root.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ run: UI.run && UI.run.phase !== 'over' ? UI.run : null, meta: UI.meta }));
const start = d => {
  if (d && d.meta && !UI.store.get('meta')) Object.assign(UI.meta, d.meta);
  const run = RR.G.upgrade(d && d.run); if (run && run.v === 2) UI.resume(run); else UI.screens.title({ quick: true });
};
let began = false; const once = d => { if (began) return; began = true; start(d); };
const go = () => { UI.connect(); if (hot && hot.ready) { hot.ready(once); root.setTimeout(() => once(null), 1500); } else once(hot && hot.data); };
if (doc.fonts && doc.fonts.load) Promise.race([Promise.all([doc.fonts.load("20px 'Jersey 10'"), doc.fonts.load("20px 'Jersey 20'")]), new Promise(k => root.setTimeout(k, 1200))]).then(go, go); else go();
})(window);
