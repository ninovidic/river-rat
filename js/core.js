/* River Rat - core: random numbers, cards, hand ranking, odds.
   Pure logic, no DOM. Runs in the browser and in Node (tests, balance bots). */
(function (root) {
'use strict';
const RR = root.RR = root.RR || {};

/* ---------- random ---------- */

function hash(str) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (a ^ b) >>> 0;
}

function mulberry(seed) {
  let t = seed >>> 0;
  return function () {
    t = (t + 0x6D2B79F5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/* Every purpose (shuffle, shop, draft...) has its own counter, so a seed gives the
   same shops however the hands were played, and a saved run continues identically. */
function rnd(run, key) {
  const n = run.rc[key] = (run.rc[key] || 0) + 1;
  return hash(run.seed + '|' + key + '|' + n) / 4294967296;
}
const irnd = (run, key, n) => Math.floor(rnd(run, key) * n);
const pick = (run, key, list) => list[irnd(run, key, list.length)];
function shuffle(run, key, list) {
  const r = mulberry(hash(run.seed + '|' + key + '|' + (run.rc[key] = (run.rc[key] || 0) + 1)));
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    const t = list[i]; list[i] = list[j]; list[j] = t;
  }
  return list;
}
function weighted(run, key, list, weightOf) {
  let sum = 0;
  for (const it of list) sum += weightOf(it);
  let x = rnd(run, key) * sum;
  for (const it of list) { x -= weightOf(it); if (x < 0) return it; }
  return list[list.length - 1];
}
function newSeed() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 8; i++) s += abc[Math.floor(Math.random() * abc.length)];
  return s;
}

/* ---------- cards ---------- */

const SUITS = ['♠', '♥', '♣', '♦'];
const SUIT_NAMES = ['Spades', 'Hearts', 'Clubs', 'Diamonds'];
const RANK_NAMES = { 2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five', 6: 'Six', 7: 'Seven', 8: 'Eight', 9: 'Nine', 10: 'Ten', 11: 'Jack', 12: 'Queen', 13: 'King', 14: 'Ace' };
const RANK_PLURAL = { 2: 'Twos', 3: 'Threes', 4: 'Fours', 5: 'Fives', 6: 'Sixes', 7: 'Sevens', 8: 'Eights', 9: 'Nines', 10: 'Tens', 11: 'Jacks', 12: 'Queens', 13: 'Kings', 14: 'Aces' };
const RANK_CHAR = { 10: '10', 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
const rankChar = r => RANK_CHAR[r] || String(r);
const cardName = c => rankChar(c.r) + SUITS[c.s];
/* Points a card adds to the Pot when it scores. */
const pips = c => c.r === 14 ? 11 : c.r > 10 ? 10 : c.r;
/* Buffs on a card: c.b is null, or every buff it has with its level, like { hot: 2, glass: 1 }.
   Cards may share a map, so a change always makes a new one (see applyBuff in game.js). */
const lv = (c, id) => c.b ? c.b[id] || 0 : 0;
const shine = c => { let v = 0; if (c.b) for (const id in c.b) v += 10 + c.b[id]; return v; };

/* ---------- hand ranking ---------- */

const HANDS = ['High Card', 'Pair', 'Two Pair', 'Three of a Kind', 'Straight', 'Flush', 'Full House',
  'Four of a Kind', 'Straight Flush', 'Royal Flush', 'Five of a Kind', 'Flush House', 'Flush Five'];
const HC = 0, PAIR = 1, TWOP = 2, TRIPS = 3, STR = 4, FLU = 5, FULL = 6, QUADS = 7, SF = 8, ROYAL = 9, FIVE = 10, FHOUSE = 11, FFIVE = 12;

const NOMODS = { four: false, gap: false, smear: false };
const sr = new Int32Array(4), sc = new Int32Array(4);
const top = m => m ? 31 - Math.clz32(m) : 0;

function suitMask(c, smear) {
  if (c.b && c.b.wild) return 15;
  if (smear) return (c.s & 1) ? 10 : 5;
  return 1 << c.s;
}

/* Highest card of a straight in a rank bitmask, 0 if none. need = cards needed; gap = may skip one rank per step. */
function topStraight(mask, need, gap) {
  if (mask & 0x4000) mask |= 2;
  if (!gap) {
    for (let i = 1; i < need; i++) mask &= mask << 1;
    return top(mask);
  }
  let best = 0, a = 0, b = 0;
  for (let r = 1; r <= 14; r++) {
    let len = 0;
    if (mask & (1 << r)) { len = 1 + (a > b ? a : b); if (len >= need) best = r; }
    b = a; a = len;
  }
  return best;
}

function packTop(mask, n) {
  let v = 0;
  for (let i = 0; i < 5; i++) {
    let t = 0;
    if (i < n) { t = top(mask); mask &= ~(1 << t); }
    v = v * 16 + t;
  }
  return v;
}

/* Flush kickers. With duplicated cards the same rank can count twice, so then count cards, not ranks. */
function flushTop(cards, n, s, smear, need) {
  const m = sr[s];
  let v = m - ((m >>> 1) & 0x55555555); v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
  if ((((v + (v >>> 4)) & 0x0F0F0F0F) * 0x01010101 >>> 24) === sc[s]) return packTop(m, need);
  const cnt = new Int8Array(15);
  for (let i = 0; i < n; i++) if (suitMask(cards[i], smear) & (1 << s)) cnt[cards[i].r]++;
  let out = 0, got = 0;
  for (let r = 14; r > 1; r--) for (let k = 0; k < cnt[r] && got < need; k++) { out = out * 16 + r; got++; }
  for (; got < 5; got++) out *= 16;
  return out;
}

/* Duplicated cards make flush houses and flush fives possible. Rare, so checked apart. */
function flushKinds(cards, n, smear) {
  let bestFive = 0, bestHouse = 0;
  for (let s = 0; s < 4; s++) {
    const cnt = new Int8Array(15);
    for (let i = 0; i < n; i++) if (suitMask(cards[i], smear) & (1 << s)) cnt[cards[i].r]++;
    let t = 0, p = 0;
    for (let r = 14; r > 1; r--) {
      if (cnt[r] >= 5 && r > bestFive) bestFive = r;
      if (cnt[r] >= 3 && !t) t = r; else if (cnt[r] >= 2 && !p) p = r;
    }
    if (t && p) bestHouse = Math.max(bestHouse, t * 16 + p);
  }
  return bestFive ? FFIVE * 1048576 + bestFive * 65536 : bestHouse ? FHOUSE * 1048576 + bestHouse * 4096 : 0;
}

/* Fast comparable value of the best five-card hand in cards[0..n). Higher wins. */
function handKey(cards, n, mods) {
  let c1 = 0, c2 = 0, c3 = 0, c4 = 0, c5 = 0;
  sr[0] = sr[1] = sr[2] = sr[3] = sc[0] = sc[1] = sc[2] = sc[3] = 0;
  const smear = mods.smear;
  for (let i = 0; i < n; i++) {
    const c = cards[i], bit = 1 << c.r;
    c5 |= c4 & bit; c4 |= c3 & bit; c3 |= c2 & bit; c2 |= c1 & bit; c1 |= bit;
    const m = c.b && c.b.wild ? 15 : smear ? ((c.s & 1) ? 10 : 5) : 1 << c.s;
    if (m & 1) { sr[0] |= bit; sc[0]++; }
    if (m & 2) { sr[1] |= bit; sc[1]++; }
    if (m & 4) { sr[2] |= bit; sc[2]++; }
    if (m & 8) { sr[3] |= bit; sc[3]++; }
  }
  const need = mods.four ? 4 : 5;
  let sfTop = 0, fl = 0;
  for (let s = 0; s < 4; s++) if (sc[s] >= need) {
    const t = topStraight(sr[s], need, mods.gap);
    if (t > sfTop) sfTop = t;
    const f = flushTop(cards, n, s, smear, need);
    if (f > fl) fl = f;
  }
  const t3 = top(c3), p2 = t3 ? top(c2 & ~(1 << t3)) : 0;
  if (c5 || (fl && p2)) {
    const k = flushKinds(cards, n, smear);
    if (k) return k;
  }
  if (c5) return FIVE * 1048576 + top(c5) * 65536;
  if (sfTop) return (sfTop === 14 ? ROYAL : SF) * 1048576 + sfTop * 65536;
  if (c4) { const q = top(c4); return QUADS * 1048576 + q * 65536 + top(c1 & ~(1 << q)) * 4096; }
  if (p2) return FULL * 1048576 + t3 * 65536 + p2 * 4096;
  if (fl) return FLU * 1048576 + fl;
  const st = topStraight(c1, need, mods.gap);
  if (st) return STR * 1048576 + st * 65536;
  if (t3) return TRIPS * 1048576 + t3 * 65536 + (packTop(c1 & ~(1 << t3), 2) >> 4);
  if (c2) {
    const a = top(c2), rest = c2 & ~(1 << a);
    if (rest) { const b = top(rest); return TWOP * 1048576 + a * 65536 + b * 4096 + top(c1 & ~(1 << a) & ~(1 << b)) * 256; }
    return PAIR * 1048576 + a * 65536 + (packTop(c1 & ~(1 << a), 3) >> 4);
  }
  return packTop(c1, 5);
}
const keyCat = k => Math.floor(k / 1048576);

/* Full evaluation: category, comparable key, and which cards make the best five
   (the most buffed cards are preferred among equals). holeCount = the first cards are hole cards. */
function evaluate(cards, mods, holeCount) {
  mods = mods || NOMODS;
  const n = cards.length, key = handKey(cards, n, mods), cat = keyCat(key);
  const worth = i => shine(cards[i]) + (cards[i].x || 0) / 100 + (i < (holeCount || 0) ? 0.5 : 0);
  const order = cards.map((_, i) => i).sort((a, b) => cards[b].r - cards[a].r || worth(b) - worth(a));
  const best = [];
  const take = (test, count) => {
    for (const i of order) { if (!count) break; if (best.indexOf(i) < 0 && test(cards[i])) { best.push(i); count--; } }
  };
  const fill = () => take(() => true, 5 - best.length);
  const cnt = {};
  for (const c of cards) cnt[c.r] = (cnt[c.r] || 0) + 1;
  const need = mods.four ? 4 : 5;
  const inSuit = s => c => (suitMask(c, mods.smear) & (1 << s)) > 0;
  const walk = (t, test) => {
    let r = t, got = 0;
    const has = q => { const real = q === 1 ? 14 : q; return cards.some(c => c.r === real && test(c)); };
    while (got < need && r >= 1) {
      const real = r === 1 ? 14 : r;
      take(c => c.r === real && test(c), 1); got++;
      if (has(r - 1)) r -= 1; else if (mods.gap && has(r - 2)) r -= 2; else break;
    }
  };
  const a = Math.floor(key / 65536) % 16, b = Math.floor(key / 4096) % 16;
  if (cat === FFIVE || cat === FHOUSE) {
    for (let s = 0; s < 4 && !best.length; s++) {
      const suited = cards.filter(inSuit(s));
      if (cat === FFIVE) { if (suited.filter(c => c.r === a).length >= 5) take(c => c.r === a && inSuit(s)(c), 5); }
      else if (suited.filter(c => c.r === a).length >= 3 && suited.filter(c => c.r === b).length >= 2) {
        take(c => c.r === a && inSuit(s)(c), 3); take(c => c.r === b && inSuit(s)(c), 2);
      }
    }
  } else if (cat === FIVE) take(c => c.r === a, 5);
  else if (cat === SF || cat === ROYAL) {
    for (let s = 0; s < 4; s++) {
      let m = 0, k = 0;
      for (const c of cards) if (inSuit(s)(c)) { m |= 1 << c.r; k++; }
      if (k >= need && topStraight(m, need, mods.gap) === a) { walk(a, inSuit(s)); break; }
    }
  } else if (cat === QUADS) take(c => c.r === a, 4);
  else if (cat === FULL) { take(c => c.r === a, 3); take(c => c.r === b, 2); }
  else if (cat === FLU) {
    for (let s = 0; s < 4; s++) {
      const suited = cards.filter(inSuit(s)), v = suited.map(c => c.r).sort((x, y) => y - x).slice(0, need);
      while (v.length < 5) v.push(0);
      if (suited.length >= need && v.reduce((x, r) => x * 16 + r, 0) === key % 1048576) { take(inSuit(s), 5); break; }
    }
  } else if (cat === STR) walk(a, () => true);
  else if (cat === TRIPS) take(c => c.r === a, 3);
  else if (cat === TWOP) { take(c => c.r === a, 2); take(c => c.r === b, 2); }
  else if (cat === PAIR) take(c => c.r === a, 2);
  fill();
  return { cat, key, best, name: HANDS[cat] };
}

/* Does a hand of this category contain that simpler hand? */
const CONTAINS = {
  [PAIR]: [PAIR, TWOP, TRIPS, FULL, QUADS, FIVE, FHOUSE, FFIVE],
  [TWOP]: [TWOP, FULL, FHOUSE],
  [TRIPS]: [TRIPS, FULL, QUADS, FIVE, FHOUSE, FFIVE],
  [STR]: [STR, SF, ROYAL],
  [FLU]: [FLU, SF, ROYAL, FHOUSE, FFIVE],
  [FULL]: [FULL, FHOUSE],
  [QUADS]: [QUADS, FIVE, FFIVE]
};
const contains = (cat, part) => cat === part || (CONTAINS[part] || []).indexOf(cat) >= 0;

/* ---------- odds: quick Monte Carlo of the rest of the hand ---------- */

/* spec: { hole:[card|null], board:[card|null], extra:[cards the dealer also holds], shown:[dealer cards you can see],
     dealerCards:n, pool:[unseen cards], me:mods, him:mods, rule:{maxRank,pair,ace,fox,chameleon,oneCard}, tieWins }
   Calling step(n) repeatedly refines the estimate. */
function makeOdds(spec) {
  const pool = spec.pool.slice(), N = pool.length;
  const mine = new Array(12), his = new Array(14), rule = spec.rule || {};
  let win = 0, tie = 0, runs = 0, left = N;
  const draw = () => {
    const j = Math.floor(Math.random() * left--);
    const c = pool[j]; pool[j] = pool[left]; pool[left] = c;
    return c;
  };
  const drawIf = test => {
    for (let k = 0; k < 40 && left > 0; k++) {
      const j = Math.floor(Math.random() * left);
      if (test(pool[j])) { const c = pool[j]; left--; pool[j] = pool[left]; pool[left] = c; return c; }
    }
    return left > 0 ? draw() : null;
  };
  const his2 = [];
  function step(iters) {
    for (let it = 0; it < iters; it++) {
      left = N;
      let a = 0, d = 0;
      his2.length = 0;
      for (const c of spec.shown) his2.push(c);
      while (his2.length < spec.dealerCards) {
        const k = his2.length;
        let c;
        if (rule.maxRank) c = drawIf(q => q.r <= rule.maxRank);
        else if (rule.ace && k === 0) c = drawIf(q => q.r === 14);
        else if (rule.pair && k > 0) c = drawIf(q => q.r === his2[0].r);
        else c = draw();
        if (!c) break;
        his2.push(c);
      }
      for (let i = 0; i < spec.hole.length; i++) mine[a++] = spec.hole[i] || draw();
      const b0 = a;
      for (let i = 0; i < 5; i++) { const c = spec.board[i] || draw(); if (c) mine[a++] = c; }
      if (rule.fox && !spec.foxDone) {
        const lo = his2[0].r <= his2[1].r ? 0 : 1, r = his2[lo].r;
        if (his2[0].r !== his2[1].r && mine[b0].r !== r && mine[b0 + 1].r !== r && mine[b0 + 2].r !== r) { const c = draw(); if (c) his2[lo] = c; }
      }
      let from = 0;
      if (rule.oneCard) from = his2[0].r <= his2[his2.length - 1].r ? 0 : his2.length - 1;
      for (let i = 0; i < his2.length; i++) {
        if (rule.oneCard && i !== from) continue;
        if (!lv(his2[i], 'ghost')) his[d++] = his2[i];
      }
      for (const c of spec.extra) if (!lv(c, 'ghost')) his[d++] = c;
      const holeEnd = d;
      for (let i = b0; i < a; i++) if (!lv(mine[i], 'ghost')) his[d++] = mine[i];
      if (rule.chameleon) {
        let best = 0; const cnt = [0, 0, 0, 0];
        for (let i = b0; i < a; i++) cnt[mine[i].s]++;
        for (let s = 1; s < 4; s++) if (cnt[s] > cnt[best]) best = s;
        for (let i = 0; i < holeEnd; i++) his[i] = { r: his[i].r, s: best, b: null };
      }
      const x = handKey(mine, a, spec.me), y = handKey(his, d, spec.him || NOMODS);
      if (x > y || (x === y && spec.tieWins)) win++; else if (x === y) tie++;
      runs++;
    }
    return { win: win / runs, tie: tie / runs, runs };
  }
  return { step };
}

RR.hash = hash; RR.mulberry = mulberry; RR.rnd = rnd; RR.irnd = irnd; RR.pick = pick;
RR.shuffle = shuffle; RR.weighted = weighted; RR.newSeed = newSeed;
RR.SUITS = SUITS; RR.SUIT_NAMES = SUIT_NAMES; RR.RANK_NAMES = RANK_NAMES; RR.RANK_PLURAL = RANK_PLURAL;
RR.rankChar = rankChar; RR.cardName = cardName; RR.pips = pips; RR.lv = lv; RR.shine = shine;
RR.HANDS = HANDS; RR.H = { HC, PAIR, TWOP, TRIPS, STR, FLU, FULL, QUADS, SF, ROYAL, FIVE, FHOUSE, FFIVE };
RR.NOMODS = NOMODS; RR.handKey = handKey; RR.keyCat = keyCat; RR.evaluate = evaluate; RR.contains = contains; RR.makeOdds = makeOdds;
})(typeof window !== 'undefined' ? window : globalThis);
