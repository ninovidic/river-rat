/* River Rat - one save on every device.
   The copy in the browser is instant and always there. On claude.ai a signed-in player also gets a private copy
   stored with the page (nobody else can read it), so a run started on a computer goes on on a phone.
   The newest run wins. Unlocks, records and discoveries from both sides add up. Settings stay with the device. */
(function (root) {
'use strict';
const RR = root.RR, { UI } = RR, doc = root.document, store = UI.store, raw = store.set, copy = v => JSON.parse(JSON.stringify(v === undefined ? null : v));
let ref = null, on = false, dirty = false, busy = null, timer = 0, due = 0, sent = 0, gap = 6000, moved = false, newcomer = false;
const me = store.get('device') || Math.random().toString(36).slice(2, 12); raw('device', me);

/* the same content, whatever order its fields come back in */
const canon = v => JSON.stringify(v === undefined ? null : v, (k, x) => { if (!x || typeof x !== 'object' || Array.isArray(x)) return x; const o = {}; for (const q of Object.keys(x).sort()) o[q] = x[q]; return o; });
const PROGRESS = ['unlocked', 'rats', 'stake', 'runs', 'wins', 'stats', 'seen', 'met', 'hints', 'best', 'daily'];
const progress = m => { const o = {}; for (const k of PROGRESS) if (m && m[k] !== undefined && m[k] !== null) o[k] = Array.isArray(m[k]) ? m[k].slice().sort() : m[k]; return o; };
const same = (a, b) => canon(progress(a)) === canon(progress(b));

/* every real change gets a stamp later than anything seen so far, so devices whose clocks disagree still agree on what is newest */
const stamp = k => store.get(k) || 0, latest = () => Math.max(stamp('runAt'), stamp('metaAt'), stamp('wiped')), tick = () => Math.max(Date.now(), latest() + 1);
for (const k of ['run', 'meta']) if (store.get(k) && !stamp(k + 'At')) raw(k + 'At', tick());
store.set = (k, v) => {
  if (k !== 'run' && k !== 'meta') { raw(k, v); return; }
  if (k === 'run' && moved) return; /* a newer copy just came in: the old table may not save over it */
  if (store.text(k) === (v == null ? null : JSON.stringify(v))) return; raw(k, v); raw(k + 'At', tick()); touch();
};

/* ---------- putting two copies together: the same result whichever way round ---------- */
const better = (a, b, by) => !a ? b : !b ? a : (a[by] || 0) !== (b[by] || 0) ? ((a[by] || 0) > (b[by] || 0) ? a : b) : canon(a) >= canon(b) ? a : b;
UI.mergeMeta = (a, b) => {
  const m = Object.assign({}, b, a);
  for (const k of ['unlocked', 'rats']) m[k] = Array.from(new Set((a[k] || []).concat(b[k] || [])));
  for (const k of ['stake', 'runs', 'wins']) m[k] = Math.max(a[k] || 0, b[k] || 0);
  for (const k of ['stats', 'seen', 'met', 'hints']) { m[k] = Object.assign({}, b[k], a[k]); for (const q in b[k]) if (b[k][q] > m[k][q]) m[k][q] = b[k][q]; }
  m.best = better(a.best, b.best, 'score'); m.daily = Object.assign({}, a.daily); for (const d in b.daily) m.daily[d] = better(m.daily[d], b.daily[d], 'd');
  return m;
};
const become = m => { const mine = UI.meta; for (const k in mine) delete mine[k]; Object.assign(mine, UI.blankMeta(), copy(m)); raw('meta', mine); };
/* no progress, but the sound stays as loud as it was */
const cleared = () => { const b = UI.blankMeta(), m = copy(UI.meta); for (const k of PROGRESS) m[k] = b[k]; m.last = b.last; return m; };

/* fold the stored copy into this device */
function take(d) {
  if (!d || d.v !== 1) return; d = copy(d);
  const fresh = !store.get('meta'), before = canon(progress(UI.meta)), wiped = d.wiped || 0, run = d.run && (d.run.v === 1 || d.run.v === 2) ? RR.G.upgrade(d.run) : null, mine = store.get('run'), unplayed = !mine || !mine.stats || !mine.stats.hands; let news = false;
  const adopt = () => { news = canon(mine) !== canon(run); raw('run', run); raw('runAt', d.runAt || 0); };
  if (wiped > latest()) { become(Object.assign(cleared(), progress(d.meta))); raw('metaAt', d.metaAt || 0); adopt(); raw('wiped', wiped); } /* erased on another device, after this one last saved */
  else if (stamp('wiped') > Math.max(d.metaAt || 0, d.runAt || 0)) { if (wiped < stamp('wiped')) dirty = true; } /* erased here since */
  else {
    if (wiped > stamp('wiped')) raw('wiped', wiped);
    if (d.meta) { const m = fresh ? d.meta : UI.mergeMeta(UI.meta, d.meta); if (fresh || !same(m, UI.meta)) { become(m); raw('metaAt', Math.max(stamp('metaAt'), d.metaAt || 0)); } }
    if (!same(UI.meta, d.meta)) dirty = true;
    if ((d.runAt || 0) > stamp('runAt') || newcomer && unplayed && run && run.phase !== 'over') adopt(); else if ((d.runAt || 0) < stamp('runAt')) dirty = true;
  }
  if (fresh) UI.applySettings(); if (news && UI.run) moved = true;
  if (news || before !== canon(progress(UI.meta))) settle();
}
/* show it: leave a table that is out of date, or draw the title again */
function settle() {
  root.clearTimeout(due); due = 0; if (UI.moving || UI.screen === 'title' && UI.topModal()) { due = root.setTimeout(settle, 200); return; }
  if (moved) { if (UI.screen !== 'title') UI.toast(newcomer ? '<b>Found your run</b><span>Saved from another device</span>' : '<b>Your run moved on</b><span>It was played on another device</span>', UI.icon('p_browse', '', 4)); UI.screens.title(); moved = false; }
  else if (UI.screen === 'title') UI.screens.title({ quick: true });
}

/* ---------- writing: one at a time, only after a change, and never before the stored copy has been read ---------- */
function touch() { dirty = true; if (on && !timer && !busy) timer = root.setTimeout(push, Math.min(gap, Math.max(1200, gap - (Date.now() - sent)))); }
function push() {
  root.clearTimeout(timer); timer = 0; if (!on || !dirty || busy) return; dirty = false; sent = Date.now();
  const body = copy({ v: 1, by: me, meta: store.get('meta'), metaAt: stamp('metaAt'), run: store.get('run'), runAt: stamp('runAt'), wiped: stamp('wiped') });
  busy = ref.set(body).then(() => { gap = 6000; }, e => { dirty = true; const c = e && e.code; if (c === 'unavailable' || c === 'resource_exhausted') gap = Math.min(gap * 3, 120000); else on = false; }).then(() => { busy = null; if (dirty) touch(); });
}
doc.addEventListener('visibilitychange', () => { if (doc.visibilityState === 'hidden') push(); }); root.addEventListener('pagehide', push);
UI.synced = () => on;
UI.erase = () => { const at = tick(); UI.run = null; UI.fresh = null; raw('run', null); raw('runAt', 0); become(cleared()); raw('metaAt', 0); raw('wiped', at); dirty = true; push(); if (dirty) touch(); UI.applySettings(); UI.screens.title(); };

/* ---------- connecting ---------- */
/* a device without a save waits a moment for one from elsewhere before it offers a first game */
UI.waiting = false; const answer = () => { if (UI.waiting) { UI.waiting = false; settle(); } };
UI.connect = async () => {
  const c = root.claude; if (!c || !c.use) return; if (!store.get('meta') && !store.get('run')) { newcomer = UI.waiting = true; root.setTimeout(answer, 2500); }
  try {
    const [db, user] = await Promise.all([c.use('db'), c.use('user')]), id = db && user && await user.id(); if (!id) { answer(); return; }
    ref = db.doc('data/users/' + id + '/save');
    ref.onSnapshot(s => {
      if (s.metadata && s.metadata.fromCache) return; const d = s.exists ? s.data() : null;
      if (!on) { on = true; if (d) take(d); else if (store.get('meta') || store.get('run')) dirty = true; newcomer = false; answer(); if (dirty) touch(); }
      else if (d) { if (d.by !== me) take(d); else if ((d.runAt || 0) < stamp('runAt') || (d.metaAt || 0) < stamp('metaAt')) dirty = true; /* a write of ours that was already on its way landed on top of something newer */ if (dirty) touch(); }
    }, () => { on = false; answer(); });
  } catch (e) { on = false; answer(); }
};
})(window);
