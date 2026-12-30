/* River Rat - content: every hand value, card buff, charm, trick, perk, side bet and dealer.
   Text markup: {p:..} Pot, {m:..} Mult, {x:..} times Mult, {c:n} cheddar, {h:..} chips, {r:..} raise, {b:..} the Blind, {g:..} chance. */
(function (root) {
'use strict';
const RR = root.RR;
const { H, contains, lv } = RR;

/* ---------- pay table: Pot and Mult per hand, plus what each level adds ---------- */

RR.PAY = [
  { base: [10, 2], step: [15, 1], sheet: 'High Card Hour' },
  { base: [15, 4], step: [15, 2], sheet: 'Pair Promo' },
  { base: [25, 5], step: [20, 2], sheet: 'Two Pair Tuesday' },
  { base: [35, 7], step: [25, 3], sheet: 'Triple Treat' },
  { base: [45, 9], step: [30, 4], sheet: 'Straight Saturday' },
  { base: [50, 10], step: [30, 4], sheet: 'Flush Friday' },
  { base: [60, 12], step: [35, 5], sheet: 'Full House Feast' },
  { base: [90, 20], step: [50, 8], sheet: 'Quad Squad' },
  { base: [130, 30], step: [70, 12], sheet: 'Straight Flush Fever' },
  { base: [200, 50], step: [100, 18], sheet: 'Royal Reception' },
  { base: [150, 30], step: [70, 12], sheet: 'Five Alive' },
  { base: [170, 35], step: [70, 14], sheet: 'Flush House Party' },
  { base: [200, 40], step: [80, 16], sheet: 'Flush Five Frenzy' }
];

/* ---------- the Blind ---------- */
/* Always as big as the Ante. Win with a Straight or better and it pays the casino odds, which go on top of
   your raise: 1 to 1, 3 to 2, 3 to 1, 10 to 1, 50 to 1, 500 to 1. The last three hands need a fixed deck. */
RR.BLIND = [0, 0, 0, 0, 1, 1.5, 3, 10, 50, 500, 50, 50, 100];

/* ---------- card buffs ---------- */
/* A card can have any number of these at once, each with its own level. They go off in this order: what adds, then what multiplies. */

const n3 = (a, b, c) => l => [a, b, c][l - 1];
RR.BUFFS = {
  hot:     { name: 'Hot',      w: 10, v: n3(7, 14, 25),    text: l => `{m:+${[7, 14, 25][l - 1]} Mult}` },
  loaded:  { name: 'Loaded',   w: 10, v: n3(45, 100, 200), text: l => `{p:+${[45, 100, 200][l - 1]} Pot}` },
  gilded:  { name: 'Gilded',   w: 8,  v: n3(2, 3, 5),      text: l => `Pays {c:${[2, 3, 5][l - 1]}}` },
  lucky:   { name: 'Lucky',    w: 8,  v: n3(25, 50, 100),  text: l => `{g:1 in 3} for {m:+${[25, 50, 100][l - 1]} Mult}, {g:1 in 10} for {c:${[8, 14, 20][l - 1]}}` },
  echo:    { name: 'Echo',     w: 7,  v: n3(1, 2, 3),      text: l => `Always scores, and scores ${['twice', '3 times', '4 times'][l - 1]}` },
  ghost:   { name: 'Ghost',    w: 7,  v: n3(4, 9, 18),     text: l => `The dealer can't use it. {m:+${[4, 9, 18][l - 1]} Mult}` },
  magnet:  { name: 'Magnetic', w: 6,  v: n3(8, 16, 30),    text: l => `Drawn to your hand. {m:+${[8, 16, 30][l - 1]} Mult} as a hole card` },
  sticky:  { name: 'Sticky',   w: 6,  v: n3(1, 2, 3),      text: l => `Wins back {h:${[1, 2, 3][l - 1]} chip${l > 1 ? 's' : ''}}` },
  wild:    { name: 'Wild',     w: 6,  v: n3(4, 8, 15),     text: l => `Counts as every suit. {m:+${[4, 8, 15][l - 1]} Mult}` },
  glass:   { name: 'Glass',    w: 5,  v: n3(1.5, 2, 3),    text: l => `{x:×${[1.5, 2, 3][l - 1]} Mult}. {g:1 in 8} to shatter` },
  cursed:  { name: 'Cursed',   w: 4,  v: n3(2, 3, 4),      text: l => `{x:×${[2, 3, 4][l - 1]} Mult}. Lose with it and it costs {h:2 extra chips}` }
};
RR.BUFF_IDS = Object.keys(RR.BUFFS);
RR.buffsOn = c => c.b ? RR.BUFF_IDS.filter(id => c.b[id]) : [];

/* ---------- side bets ---------- */
/* Each line: the hand, and what it pays per chip, whatever is in your deck (the chip comes back too). Trips, Pockets and Bad Beat
   follow the published casino tables. pot = pays from a pot that keeps growing.
   A side bet that hits is always paid: win, lose or fold. */
RR.SIDES = {
  trips:   { name: 'Trips',    when: 'river', blurb: 'Three of a Kind or better. Win, lose or fold.',
             rows: [['Three of a Kind', 3], ['Straight', 4], ['Flush', 7], ['Full House', 8], ['Four of a Kind', 30], ['Straight Flush', 40], ['Royal Flush', 50]] },
  pockets: { name: 'Pockets',  when: 'deal',  blurb: 'Pays on the two cards you are dealt, before any burn.',
             rows: [['Pair of 2s to 10s', 3], ['A-Q or A-J', 5], ['Pair of J, Q or K', 10], ['A-K', 15], ['A-Q or A-J suited', 20], ['A-K suited', 25], ['Pair of Aces', 30]] },
  flop:    { name: 'Flop',     when: 'flop',  blurb: 'Pays on the three flop cards alone.',
             rows: [['Pair', 1], ['Flush', 4], ['Straight', 5], ['Three of a Kind', 30], ['Straight Flush', 40]] },
  bad:     { name: 'Bad beat', when: 'show',  blurb: 'Three of a Kind or better loses, yours or the dealer\'s, even if you fold.',
             rows: [['Three of a Kind', 9], ['Straight', 20], ['Flush', 30], ['Full House', 50], ['Four of a Kind', 200], ['Straight Flush', 500]] },
  jackpot: { name: 'Jackpot',  when: 'river', pot: 1, blurb: 'Every hand adds a chip to the pot under this circle, and so does every chip you bet here.',
             rows: [['Full House', '20%'], ['Four of a Kind', '60%'], ['Straight Flush or better', '100%']] }
};
RR.SIDE_IDS = Object.keys(RR.SIDES);
RR.oddsText = v => v + ' to 1';

/* ---------- charms ---------- */
/* Hooks: card(S,c,v) for each scoring card, score(S,v) once per winning hand left to right, and
   win/lose/fold/burn/check/side/clear(run,f,h,v,...) for growth. mod = passive changes to the rules.
   easy = lines of a side bet that pay only 1 to 1 while you own the charm, because it makes those hands easy.
   S.pot, S.mult, S.x, S.money, S.chip add to the hand; S.has(type) tests what the best five contain. */
const CH = [];
const ch = (rar, cost, id, name, text, hooks) => CH.push(Object.assign({ rar, cost, id, name, text }, hooks));
const face = c => c.r >= 11 && c.r <= 13;
const holds = (S, r) => S.hole.some(c => c.r === r);
const suited = S => { const a = S.hole; return a.some((c, i) => a.some((d, j) => j > i && (lv(c, 'wild') || lv(d, 'wild') || c.s === d.s || (S.me.smear && (c.s & 1) === (d.s & 1))))); };
const paired = S => S.hole.some((c, i) => S.hole.some((d, j) => j > i && c.r === d.r));
const linked = S => S.hole.some((c, i) => S.hole.some((d, j) => j > i && (Math.abs(c.r - d.r) === 1 || Math.abs(c.r - d.r) === 12)));

/* common */
ch(0, 4, 'thumb', 'Greasy Thumb', '{m:+5 Mult}', { score: S => S.mult(5) });
ch(0, 4, 'weight', 'Paperweight', '{p:+60 Pot}', { score: S => S.pot(60) });
ch(0, 5, 'cufflinks', 'Suited Cufflinks', '{m:+12 Mult} if your hole cards share a suit', { score: S => { if (suited(S)) S.mult(12); } });
ch(0, 5, 'chain', 'Chain Links', '{m:+15 Mult} if your hole cards are neighbours, like 8-9', { score: S => { if (linked(S)) S.mult(15); } });
ch(0, 5, 'heart', 'Bleeding Heart', 'Each scoring ♥ gives {m:+4 Mult}', { card: (S, c) => { if (S.suit(c, 1)) S.mult(4); } });
ch(0, 5, 'spade', 'Old Spade', 'Each scoring ♠ gives {p:+30 Pot}', { card: (S, c) => { if (S.suit(c, 0)) S.pot(30); } });
ch(0, 5, 'club', 'Club Soda', 'Each scoring ♣ gives {p:+15 Pot} and {m:+2 Mult}', { card: (S, c) => { if (S.suit(c, 2)) { S.pot(15); S.mult(2); } } });
ch(0, 5, 'diamond', 'Rough Diamond', 'Each scoring ♦ pays {c:1}', { card: (S, c) => { if (S.suit(c, 3)) S.money(1); } });
ch(0, 5, 'paint', 'Face Paint', 'Each scoring J, Q or K gives {m:+4 Mult}', { card: (S, c) => { if (face(c)) S.mult(4); } });
ch(0, 4, 'roller', 'Low Roller', 'Each scoring 2 to 6 gives {m:+6 Mult}', { card: (S, c) => { if (c.r <= 6) S.mult(6); } });
ch(0, 5, 'boots', 'Cowboy Boots', 'Each scoring King gives {p:+30 Pot} and {m:+8 Mult}', { card: (S, c) => { if (c.r === 13) { S.pot(30); S.mult(8); } } });
ch(0, 5, 'heels', 'Ladies\' Night', 'Each scoring Queen gives {m:+13 Mult}', { card: (S, c) => { if (c.r === 12) S.mult(13); } });
ch(0, 5, 'hook', 'Fish Hook', 'Each scoring Jack pays {c:3}', { card: (S, c) => { if (c.r === 11) S.money(3); } });
ch(0, 4, 'globe', 'Snow Globe', 'Each scoring 8 gives {p:+88 Pot}', { card: (S, c) => { if (c.r === 8) S.pot(88); } });
ch(0, 4, 'duck', 'Rubber Duck', 'Each scoring 2 gives {m:+22 Mult}', { card: (S, c) => { if (c.r === 2) S.mult(22); } });
ch(0, 5, 'kicker', 'Kicker', 'Adds the rank of your lowest scoring card to {m:Mult}', { score: S => { const lo = Math.min.apply(null, S.scoring.map(c => c.r)); if (lo < 99) S.mult(lo); } });
ch(0, 5, 'cheeseboard', 'Cheese Board', 'Each scoring board card gives {m:+2 Mult}', { card: (S, c, v, place) => { if (place === 'board') S.mult(2); } });
ch(0, 4, 'smallball', 'Small Ball', '{m:+14 Mult} when your hand is exactly a Pair', { score: S => { if (S.cat === H.PAIR) S.mult(14); } });
ch(0, 4, 'twotone', 'Two-Tone Shoes', '{m:+18 Mult} if your hand contains Two Pair', { score: S => { if (S.has(H.TWOP)) S.mult(18); } });
ch(0, 5, 'trigger', 'Itchy Trigger', 'Preflop raises hit for {r:5X} instead of 4X', { mod: { pre: 1 } });
ch(0, 5, 'floaty', 'Pool Float', 'Flop raises hit for {r:3X} instead of 2X', { mod: { flop: 1 } });
ch(0, 5, 'flag', 'Checkered Flag', '{m:+10 Mult} for every time you checked this hand', { score: S => { if (S.h.checks) S.mult(10 * S.h.checks); } });
ch(0, 5, 'chair', 'Folding Chair', 'Gains {m:+4 Mult} every time you fold. {m:+N Mult} now', { n: 0, score: (S, v) => { if (v.n) S.mult(v.n); }, fold: (r, f, h, v) => { v.n += 4; return 'Folded!'; } });
ch(0, 5, 'pockets', 'Deep Pockets', '{m:+1 Mult} for every {h:2 chips} still in your stack after your bets', { score: S => { const k = S.f.stack >> 1; if (k > 0) S.mult(k); } });
ch(0, 5, 'umbrella', 'Insurance', 'Lose a showdown and {h:a third} of the chips come back', { mod: { insured: 1 } });
ch(0, 4, 'rake', 'Rake', 'Adds 3 times the value of the dealer\'s hole cards to the {p:Pot}', { score: S => S.pot(3 * S.dealerCards.reduce((a, c) => a + RR.pips(c), 0)) });
ch(0, 5, 'necktie', 'Neck Tie', 'You win ties. {m:+15 Mult} when the dealer has the same type of hand', { mod: { tie: 1 }, score: S => { if (S.cat === S.dealerCat) S.mult(15); } });
ch(0, 4, 'matchbook', 'Matchbook', '{h:+1 burn} at every table', { mod: { burns: 1 } });
ch(0, 5, 'ashtray', 'Ashtray', 'Gains {m:+1 Mult} for each card you burn. {m:+N Mult} now', { n: 0, score: (S, v) => { if (v.n) S.mult(v.n); }, burn: (r, f, h, v, k) => { v.n += k; return '+' + k; } });
ch(0, 4, 'smoke', 'Smoke Signals', '{m:+9 Mult} for each burn you used this hand', { score: S => { if (S.h.burned) S.mult(9 * S.h.burned); } });
ch(0, 5, 'coals', 'Hot Coals', '{m:+18 Mult} while you have no burns left', { score: S => { if (S.f.burns <= 0) S.mult(18); } });
ch(0, 5, 'wheel', 'Cheese Wheel', 'Pays {c:4} after every table', { clear: () => 4 });
ch(0, 4, 'tips', 'Tip Jar', 'Winning with a preflop raise pays {c:2}', { score: S => { if (S.h.raisedAt === 'pre') S.money(2); } });
ch(0, 5, 'coupon', 'Coupon Book', 'Everything in the shop costs {c:1} less, and the first reroll is free', { mod: { off: 1, freeRoll: 1 } });
ch(0, 5, 'comp', 'Comp Card', 'The first {h:5 chips} you lose on side bets at every table come back', { mod: { comp: 1 } });
ch(0, 5, 'guide', 'Guide Dog', 'Your {b:Blind} always finds its way back. You never lose it', { mod: { guide: 1 } });
ch(0, 5, 'shades', 'Window Blinds', 'Win with less than a Straight and the {b:Blind} pays {c:2}', { score: S => { if (!RR.BLIND[S.cat]) S.money(2); } });
ch(0, 5, 'snowball', 'Snowball', 'Gains {m:+1 Mult} for every hand you win. {m:+N Mult} now', { n: 0, score: (S, v) => { if (v.n) S.mult(v.n); }, win: (r, f, h, v) => { v.n += 1; return '+1'; } });

/* uncommon */
ch(1, 7, 'socks', 'Matching Socks', '{x:×3 Mult} with a pair in the hole', { score: S => { if (paired(S)) S.x(3); } });
ch(1, 7, 'bullet', 'Bullet Casing', 'Each scoring Ace gives {x:×1.5 Mult}', { card: (S, c) => { if (c.r === 14) S.x(1.5); } });
ch(1, 6, 'seven', 'Lucky Seven', 'Each scoring 7 gives {m:+17 Mult} and has a {g:1 in 7} chance to pay {c:17}', { card: (S, c) => { if (c.r === 7) { S.mult(17); if (S.chance(1, 7)) S.money(17); } } });
ch(1, 7, 'protector', 'Pocket Protector', 'Your hole cards score one extra time', { again: (S, c, place) => place === 'hole' ? 1 : 0 });
ch(1, 6, 'mask', 'Poker Face', '{x:×8 Mult} when you win with just a High Card', { score: S => { if (S.cat === H.HC) S.x(8); } });
ch(1, 6, 'tripod', 'Tripod', '{x:×2.5 Mult} if your hand contains Three of a Kind', { score: S => { if (S.has(H.TRIPS)) S.x(2.5); } });
ch(1, 6, 'ladder', 'Ladder', '{x:×3 Mult} if your hand contains a Straight', { score: S => { if (S.has(H.STR)) S.x(3); } });
ch(1, 6, 'plunger', 'Plunger', '{x:×3 Mult} if your hand contains a Flush', { score: S => { if (S.has(H.FLU)) S.x(3); } });
ch(1, 6, 'boat', 'Tugboat', '{x:×4 Mult} if your hand contains a Full House', { score: S => { if (S.has(H.FULL)) S.x(4); } });
ch(1, 6, 'hammer', 'The Hammer', '{m:+7 Mult} for each 7 or 2 in the hole. {x:×7.2 Mult} for holding both', { score: S => { const k = S.hole.filter(c => c.r === 7 || c.r === 2).length; if (k) S.mult(7 * k); if (holds(S, 7) && holds(S, 2)) S.x(7.2); } });
ch(1, 7, 'oilcan', 'Big Slick', '{m:+7 Mult} for each Ace or King in the hole. {x:×3 Mult} for holding both', { score: S => { const k = S.hole.filter(c => c.r >= 13).length; if (k) S.mult(7 * k); if (holds(S, 14) && holds(S, 13)) S.x(3); } });
ch(1, 7, 'deadman', 'Dead Man\'s Hand', '{x:×3 Mult} if an Ace and an 8 are both in play', { score: S => { if (S.all.some(c => c.r === 14) && S.all.some(c => c.r === 8)) S.x(3); } });
ch(1, 7, 'snail', 'Slow Play', 'River raises hit for {r:3X} instead of 1X', { mod: { river: 2 } });
ch(1, 7, 'streak', 'Hot Streak', 'Gains {x:×0.25 Mult} per win in a row. Losing or folding resets it. {x:×N Mult} now', { n: 1, score: (S, v) => { if (v.n > 1) S.x(v.n); }, win: (r, f, h, v) => { v.n = +(v.n + 0.25).toFixed(2); return '×' + v.n; }, lose: (r, f, h, v) => { if (v.n > 1) { v.n = 1; return 'Reset'; } }, fold: (r, f, h, v) => { if (v.n > 1) { v.n = 1; return 'Reset'; } } });
ch(1, 7, 'shoulder', 'Chip on Your Shoulder', '{x:×2 Mult} with {h:9 chips} or fewer in your stack after your bets', { score: S => { if (S.f.stack <= 9) S.x(2); } });
ch(1, 6, 'high', 'High Roller', '{m:+6 Mult} for every chip on your {h:Ante}', { score: S => S.mult(6 * S.h.ante) });
ch(1, 6, 'chaser', 'Chasing Losses', '{x:×2.5 Mult} if your {h:Ante} is bigger than on the hand you just lost', { score: S => { if (S.f.lostAnte && S.h.ante > S.f.lostAnte) S.x(2.5); } });
ch(1, 7, 'lastchip', 'A Chip and a Chair', 'Once per table, running out of chips leaves you with {h:6} instead', { mod: { save: 1 } });
ch(1, 6, 'tilt', 'Tilt', '{m:+1 Mult} for every chip missing from your stack. The ones you bet count too', { score: S => { const d = S.f.stackMax - S.f.stack; if (d > 0) S.mult(d); } });
ch(1, 7, 'xray', 'X-Ray Specs', 'One of the dealer\'s hole cards is dealt face up', { mod: { xray: 1 } });
ch(1, 6, 'redtape', 'Red Tape', '{x:×2.5 Mult} when the dealer doesn\'t qualify', { score: S => { if (!S.qualifies) S.x(2.5); } });
ch(1, 5, 'rope', 'Velvet Rope', 'The dealer needs Two Pair to qualify. {p:+30 Pot}', { mod: { qual: 1 }, score: S => S.pot(30) });
ch(1, 6, 'cooler', 'Cooler', '{x:×3 Mult} when you beat Two Pair or better', { score: S => { if (S.dealerCat >= H.TWOP) S.x(3); } });
ch(1, 6, 'polish', 'Shoe Polish', 'Scoring cards gain {p:+6 Pot} for good', { card: (S, c) => { c.x = (c.x || 0) + 6; S.say('+6 forever'); } });
ch(1, 7, 'lighter', 'Flip Lighter', 'You can burn board cards too', { mod: { burnBoard: 1 } });
ch(1, 6, 'incinerator', 'Incinerator', 'Your first burn at each table destroys the cards for good and pays {c:2} each', { burn: (r, f, h, v, k, cards) => { if (f.burnsUsed === 1) { cards.forEach(c => { c.gone = true; }); RR.G.pay(r, f, 2 * k, 'charm'); return 'Destroyed'; } } });
ch(1, 6, 'piggy', 'Piggy Bank', 'Interest pays double', { mod: { interestX: 1 } });
ch(1, 6, 'clip', 'Money Clip', '{m:+1 Mult} for every {c:2} you hold', { score: S => { const k = Math.floor(S.run.cheddar / 2); if (k > 0) S.mult(k); } });
ch(1, 6, 'hustle', 'Side Hustle', 'Gains {m:+4 Mult} every time a side bet pays. {m:+N Mult} now', { n: 0, score: (S, v) => { if (v.n) S.mult(v.n); }, side: (r, f, h, v) => { v.n += 4; return '+4'; } });
ch(1, 6, 'juice', 'Juice Box', 'A side bet that pays gives you {c:3} on top. 3 times at every table', { side: (r, f) => { if (f.juiced < 3) { f.juiced++; RR.G.pay(r, f, 3, 'charm'); return 'Juicy!'; } } });
ch(1, 6, 'slots', 'Loose Slots', 'Two Pair gives your {h:Trips} bet back', { mod: { tripsTwo: 1 } });
ch(1, 6, 'degen', 'Degenerate', '{m:+3 Mult} for every chip you put on side bets this hand', { score: S => { if (S.h.riding) S.mult(3 * S.h.riding); } });
ch(1, 6, 'towel', 'Crying Towel', 'Losing with Two Pair or better costs no chips and gives this {x:×0.25 Mult}. {x:×N Mult} now', { n: 1, mod: { towel: 1 }, score: (S, v) => { if (v.n > 1) S.x(v.n); }, lose: (r, f, h, v) => { if (h.mineCat >= H.TWOP) { v.n = +(v.n + 0.25).toFixed(2); return '×' + v.n; } } });
ch(1, 6, 'album', 'Sticker Album', '{m:+5 Mult} for each buff on the cards in play', { score: S => { const k = S.all.reduce((a, c) => a + RR.buffsOn(c).length, 0); if (k) S.mult(5 * k); } });
ch(1, 7, 'ratpack', 'The Rat Pack', '{x:×2.5 Mult} with 3 or more J, Q, K in play', { score: S => { if (S.all.filter(face).length >= 3) S.x(2.5); } });
ch(2, 8, 'gutshot', 'Gutshot', 'Straights may skip a rank, like 5-7-8-10-J', { mod: { gap: 1 } });
ch(1, 7, 'suckout', 'Suck Out', '{x:×2 Mult} if your hand type improves after you raise', { score: S => { if (S.h.catAtRaise != null && S.cat > S.h.catAtRaise && S.h.raisedAt !== 'river') S.x(2); } });

ch(1, 7, 'mice', 'Three Blind Mice', 'The {b:Blind} pays {r:+5X} more if your hand contains Three of a Kind', { mod: { mice: 1 } });
ch(1, 7, 'blindluck', 'Blind Luck', '{g:1 in 5} chance for the {b:Blind} to pay {r:+10X} on any win', { score: S => { if (S.chance(1, 5)) S.blind(10); else S.say('Nope'); } });

/* rare */
ch(2, 8, 'bigblind', 'Big Blind', 'The {b:Blind} pays triple', { mod: { bigBlind: 1 } });
ch(2, 9, 'blindfold', 'Blindfold', 'Your cards are dealt face down. Raise without peeking for {r:8X}', { mod: { dark: 1 } });
ch(2, 8, 'allin', 'All In', '{x:×4 Mult} when you raise with your {h:last chip}', { score: S => { if (S.h.allin) S.x(4); } });
ch(2, 8, 'nuts', 'The Nuts', '{x:×5 Mult} when no other two cards could beat you', { score: S => { if (S.isNuts()) S.x(5); } });
ch(2, 9, 'twice', 'Run It Twice', 'Once per table, when a raise loses, the river cards are dealt again', { mod: { twice: 1 } });
ch(2, 9, 'phoenix', 'Phoenix Feather', 'The first card you draw from a burn each hand turns {m:Hot} for good', { mod: { phoenix: 1 } });
ch(2, 8, 'parlay', 'Parlay Slip', '{x:×2.5 Mult} if a side bet paid this hand, {x:×4 Mult} if two or more did', { score: S => { if (S.h.sideHits >= 2) S.x(4); else if (S.h.sideHits === 1) S.x(2.5); } });
ch(2, 8, 'trophy', 'Trophy Case', 'Gains {x:×0.2 Mult} for every dealer you bust. {x:×N Mult} now', { n: 1, score: (S, v) => { if (v.n > 1) S.x(v.n); }, clear: (r, f, v) => { v.n = +(v.n + 0.2).toFixed(2); return 0; } });
ch(2, 9, 'copycat', 'Copycat', 'Does whatever the charm to its right does', { copy: 1 });
ch(2, 8, 'loadeddeck', 'Marked Deck', '{x:×0.05 Mult} for each buffed card in your deck. {x:×N Mult} now', { calc: r => +(1 + 0.05 * r.deck.filter(c => c.b).length).toFixed(2), score: S => { const k = 1 + 0.05 * S.run.deck.filter(c => c.b).length; if (k > 1) S.x(+k.toFixed(2)); } });
ch(2, 8, 'faucet', 'Four-Flusher', 'Flushes and Straights need only 4 cards, but pay only 1 to 1 on {h:Trips}', { mod: { four: 1 }, easy: { trips: [1, 2] } });
ch(2, 9, 'glasses', 'Colour-Blind Glasses', '♥ and ♦ count as one suit, ♠ and ♣ as the other. Flushes pay only 1 to 1 on {h:Trips}', { mod: { smear: 1 }, easy: { trips: [2] } });
ch(2, 10, 'garter', 'Sleeve Garter', 'You are dealt a third hole card', { mod: { hole: 1 } });
ch(2, 7, 'rabbit', 'Rabbit\'s Foot', 'Every chance is twice as likely, and Glass never shatters', { mod: { luck: 1, safeGlass: 1 } });

/* legendary */
ch(3, 14, 'crown', 'Rat King\'s Crown', 'Every J, Q or K in play gives {x:×1.4 Mult}', { score: S => { const k = S.all.filter(face).length; for (let i = 0; i < k; i++) S.x(1.4); } });
ch(3, 14, 'goldcheese', 'The Golden Cheese', '{x:×0.05 Mult} for each {c:1} you hold. {x:×N Mult} now', { calc: r => +(1 + 0.05 * r.cheddar).toFixed(2), score: S => { const k = 1 + 0.05 * S.run.cheddar; if (k > 1) S.x(+k.toFixed(2)); } });
ch(3, 14, 'tail', 'The Rat\'s Tail', 'Raise size goes up by {r:1X} for each time you win at this table', { mod: { tail: 1 } });
ch(3, 14, 'key', 'House Key', 'Dealers\' house rules don\'t apply to you', { mod: { noRules: 1 } });

RR.CHARMS = {};
for (const c of CH) RR.CHARMS[c.id] = c;
RR.CHARM_IDS = CH.map(c => c.id);
RR.RARITY = ['Common', 'Uncommon', 'Rare', 'Legendary'];

/* ---------- tricks (one use) ---------- */
/* need: 'one' = pick a hole card first. The effects live in game.js. */
RR.TRICKS = {
  peek:     { name: 'Peek', cost: 3, w: 10, text: 'See the dealer\'s hole cards this hand' },
  ace:      { name: 'Ace Up the Sleeve', cost: 5, w: 6, need: 'one', text: 'A hole card you pick becomes an Ace for good' },
  switch:   { name: 'Switcheroo', cost: 4, w: 7, need: 'one', text: 'Trade a hole card for one of the dealer\'s' },
  copy:     { name: 'Carbon Copy', cost: 4, w: 8, need: 'one', text: 'Your other hole card becomes a copy of the one you pick, for good' },
  stacked:  { name: 'Stacked Deck', cost: 4, w: 8, need: 'one', text: 'Swap a hole card for your pick of 3' },
  misdeal:  { name: 'Misdeal', cost: 3, w: 8, text: 'Throw this hand in and take back every chip you bet on it, lost side bets too' },
  wetfloor: { name: 'Wet Floor', cost: 3, w: 7, board: 1, text: 'Deal the face-up board cards again' },
  crystal:  { name: 'Crystal Ball', cost: 4, w: 8, text: 'See the next board cards before you decide' },
  bump:     { name: 'Bump Up', cost: 3, w: 7, text: 'Both hole cards go up a rank for good' },
  spray:    { name: 'Spray Can', cost: 3, w: 7, need: 'one', text: 'Your other hole cards take the suit of the one you pick, for good' },
  varnish:  { name: 'Mystery Varnish', cost: 4, w: 8, need: 'one', text: 'A hole card you pick gets a random buff for good' },
  glue:     { name: 'Super Glue', cost: 5, w: 6, need: 'one', text: 'A hole card you pick also gets every buff of your other hole card, for good' },
  shredder: { name: 'Paper Shredder', cost: 3, w: 7, need: 'any', text: 'Destroy the hole cards you pick for good and draw new ones' },
  drink:    { name: 'Stiff Drink', cost: 3, w: 8, any: 1, text: '{h:+8 chips}. Goes down by itself if you run out' },
  matches:  { name: 'Box of Matches', cost: 3, w: 8, text: '{h:+2 burns} at this table' },
  distract: { name: 'Look Over There', cost: 3, w: 7, text: 'The dealer has to draw new hole cards' },
  spike:    { name: 'Spiked Punch', cost: 4, w: 6, text: 'The dealer can only use the lowest hole card this hand' },
  double:   { name: 'Double or Nothing', cost: 4, w: 6, text: 'This hand hits twice as hard. Lose it and you pay twice' },
  penny:    { name: 'Lucky Penny', cost: 5, w: 5, text: 'Every scoring card scores one extra time this hand' },
  skim:     { name: 'Skim the Till', cost: 4, w: 6, any: 1, text: 'Take 20% off the dealer\'s full bankroll right now' },
  bigcheese:{ name: 'Big Cheese', cost: 4, w: 5, any: 1, text: 'Double your cheddar, up to {c:20}' }
};
RR.TRICK_IDS = Object.keys(RR.TRICKS);

/* ---------- perks (kept for the run) ---------- */
RR.PERKS = {
  match:    { name: 'Extra Match', cost: 9, max: 2, mod: { burns: 1 }, text: '{h:+1 burn} at every table' },
  buyin:    { name: 'Bigger Buy-In', cost: 8, max: 2, mod: { stack: 5 }, text: '{h:+5 chips} in your stack at every table' },
  bracelet: { name: 'Charm Bracelet', cost: 12, max: 2, mod: { slots: 1 }, text: '+1 charm slot' },
  pocket:   { name: 'Inside Pocket', cost: 6, max: 2, mod: { trickSlots: 1 }, text: '+1 trick slot' },
  vip:      { name: 'VIP Card', cost: 10, max: 1, mod: { pct: 25 }, text: 'Everything in the shop costs 25% less' },
  browse:   { name: 'Window Shopper', cost: 6, max: 1, mod: { rollOff: 3 }, text: 'Rerolls cost {c:3} less' },
  fine:     { name: 'Fine Print', cost: 10, max: 1, mod: { draft: 1 }, text: 'Every draft offers a fourth choice' },
  limit:    { name: 'High Limit', cost: 7, max: 1, mod: { anteUp: 1 }, text: 'When the dealer pays your Ante, it pays {h:2 to 1}' },
  oflop:    { name: 'Flop Circle', cost: 5, max: 1, open: 'flop', text: 'Opens the Flop side bet: pays on the three flop cards' },
  obad:     { name: 'Bad Beat Circle', cost: 5, max: 1, open: 'bad', text: 'Opens the Bad Beat side bet: pays when a big hand loses' },
  ojack:    { name: 'Jackpot Circle', cost: 5, max: 1, open: 'jackpot', text: 'Opens the Jackpot side bet: a pot of chips that grows every hand' },
  savings:  { name: 'Safe Deposit Box', cost: 8, max: 1, mod: { interestCap: 5 }, text: 'Interest can pay up to {c:10} instead of {c:5}' },
  shoe:     { name: 'Loaded Shoe', cost: 12, max: 1, mod: { shoe: 1 }, text: 'Your first card each hand is a buffed one, if any are left in the shoe' },
  bounty:   { name: 'Bounty Hunter', cost: 8, max: 1, mod: { bounty: 3 }, text: 'Every dealer you bust pays {c:3} more' },
  lowblind: { name: 'Low Blinds', cost: 8, max: 1, mod: { lowBlind: 1 }, text: 'The {b:Blind} also pays {r:+1X} on Two Pair and Three of a Kind' },
  seat:     { name: 'Reserved Seat', cost: 7, max: 1, mod: { time: 2 }, text: '{h:+2 hands} before overtime starts at every table' },
  early:    { name: 'Early Bird', cost: 7, max: 1, mod: { early: 1 }, text: 'Lose or fold the first hand at a table and up to {h:6 chips} come back' }
};
RR.PERK_IDS = Object.keys(RR.PERKS);

/* ---------- rats (starting characters) and stakes ---------- */
RR.RATS = {
  river: { name: 'River Rat', text: 'Knows the river. Starts with a Peek and a Stiff Drink.', tricks: ['peek', 'drink'] },
  lab:   { name: 'Lab Rat', text: 'Starts with 8 random buffed cards, but 5 fewer chips.', buffed: 8, mod: { stack: -5 }, unlock: 'Own 12 buffed cards at once' },
  mall:  { name: 'Mall Rat', text: 'Starts with {c:15} and rerolls cost {c:2} less, but preflop raises are 3X.', cheddar: 15, mod: { rollOff: 2, pre: -1 }, unlock: 'Spend 100 cheddar in one run' },
  gym:   { name: 'Gym Rat', text: 'Preflop raises hit for {r:6X}, but only 1 burn per table.', mod: { pre: 2, burns: -2 }, unlock: 'Bust a dealer with a single hand' },
  pack:  { name: 'Pack Rat', text: '+2 charm slots, but 1 fewer burn and 5 fewer chips.', mod: { slots: 2, burns: -1, stack: -5 }, unlock: 'Fill every charm slot' },
  king:  { name: 'Rat King', text: 'No 2s, 3s or 4s in the deck, twice the J, Q and K. Dealers bring 2.5 times the money.', deck: 'royal', bank: 2.5, unlock: 'Beat the House Cat' }
};
RR.RAT_IDS = Object.keys(RR.RATS);

RR.STAKES = [
  { name: 'Penny table', text: 'The standard game' },
  { name: 'Nickel table', text: 'Dealers bring 25% more', bank: 1.25 },
  { name: 'Dime table', text: 'You sit down with 5 fewer chips', mod: { stack: -5 } },
  { name: 'Quarter table', text: 'The shop charges 1 cheddar more', mod: { off: -1 } },
  { name: 'Dollar table', text: 'One burn fewer at every table', mod: { burns: -1 } },
  { name: 'High-roller table', text: 'Dealers bring 60% more', bank: 1.28 },
  { name: 'Whale table', text: 'The lowest Ante goes up by 1 every 3 hands', minEvery: 3 }
];

/* ---------- floors ---------- */
RR.FLOORS = [
  { name: 'The Storm Drain', felt: 'drain' },
  { name: 'The Riverboat', felt: 'boat' },
  { name: 'The Main Floor', felt: 'main' },
  { name: 'The High-Roller Room', felt: 'high' },
  { name: 'The Penthouse', felt: 'pent' }
];

/* ---------- dealers ---------- */
/* rule = flags read by game.js. bank = share of the floor's bankroll. from/to = floors they work on (0-4). */
const D = RR.DEALERS = {};
const d = (id, o) => { D[id] = Object.assign({ id, from: 0, to: 9, bank: 1, rule: {} }, o); };

d('fish', { name: 'Finn', kind: 'the Fish', to: 1, bank: 0.9, good: 1, rule: { xray: 1 }, text: 'First week on the job. Deals one of the dealer cards face up.',
  hello: ['Hi! Is this... how you hold cards?', 'Be gentle. I started Monday.'], raise: ['Ooh, is that a lot?', 'My palms are wet. Always.'],
  win: ['I won? I WON!', 'Beginner\'s luck!'], lose: ['Glub.', 'Was that my chips?'], bust: 'I should have stayed in school.' });
d('donkey', { name: 'Donk', kind: 'the Donkey', to: 1, bank: 1.2, good: 1, rule: { maxRank: 10 }, text: 'Never holds an Ace or a face card.',
  hello: ['Hee-haw-dy, partner.', 'I only play the cute cards.'], raise: ['Big spender!', 'Uh. Okay.'],
  win: ['Even a donkey, eh?', 'HEE. HAW.'], lose: ['Aw, hay.', 'I had a five, though.'], bust: 'Well, I made an ass of myself.' });
d('pigeon', { name: 'Percy', kind: 'the Pigeon', to: 2, bank: 1.1, rule: { steal: 1 }, text: 'Pecks {c:1} from you every hand you lose at showdown.',
  hello: ['Got any crumbs? Coins? Coin crumbs?', 'Coo. Sit.'], raise: ['Coo coo CACHOO.', 'Shiny!'],
  win: ['Peck!', 'Mine. Mine. Mine.'], lose: ['Ruffled. I am ruffled.', 'Coo\'d have been worse.'], bust: 'I\'m flying home. Coach.' });
d('turtle', { name: 'Sheldon', kind: 'the Tortoise', to: 2, bank: 1.05, rule: { pre: -1 }, text: 'Low table limit. Preflop raises are 1X smaller.',
  hello: ['No rush. I have two hundred years.', 'Table limit\'s on the sign, kid.'], raise: ['Whoa. Whoa. Slow.', 'Bit hasty.'],
  win: ['Slow and steady.', 'Told you.'], lose: ['Hm.', 'I\'ll feel that tomorrow.'], bust: 'I\'m going back in my shell.' });
d('raccoon', { name: 'Bandit', kind: 'the Raccoon', to: 3, bank: 1.05, rule: { digs: 1 }, text: 'Dumpster diver. Cards you burn go into the dealer\'s hand.',
  hello: ['You gonna finish those cards?', 'One rat\'s trash...'], raise: ['Spicy!', 'I respect garbage decisions.'],
  win: ['Found it in the bin!', 'Still good!'], lose: ['Rubbish.', 'Trashed.'], bust: 'Back to the bins.' });
d('armadillo', { name: 'Dillon', kind: 'the Armadillo', to: 3, bank: 1.0, rule: { armor: 1 }, text: 'Rolls up. Your first winning hand does half damage.',
  hello: ['Can\'t hurt me. Watch.', 'Roll with it.'], raise: ['*rolls up*', 'Hard shell, soft heart.'],
  win: ['That\'s how I roll.', 'Unbothered.'], lose: ['Ow. OW.', 'Found the gap, huh.'], bust: 'I\'m cracked.' });
d('goat', { name: 'Billy', kind: 'the Goat', to: 4, bank: 0.95, rule: { noTricks: 1 }, text: 'Ate the trick manual. No tricks at this table.',
  hello: ['Nice sleeve. What\'s in it? *munch*', 'I am the G.O.A.T.'], raise: ['Baaaad idea.', 'Bold. Tasty, but bold.'],
  win: ['Naaaah.', 'Ate that.'], lose: ['Baa.', 'You got my goat.'], bust: 'That was the last straw. I ate it.' });
d('fox', { name: 'Slick', kind: 'the Fox', from: 1, bank: 0.85, rule: { fox: 1 }, text: 'Swaps the dealer\'s lowest card after the flop if it missed.',
  hello: ['Trust me. I\'m a dealer.', 'Watch the hands, not the smile.'], raise: ['Oh, I like you.', 'Playing into my paws.'],
  win: ['Never saw it, did you?', 'Too easy.'], lose: ['Clever.', 'I let you have that.'], bust: 'Outfoxed. By a rat.' });
d('hyena', { name: 'Hattie', kind: 'the Hyena', from: 1, bank: 1.1, rule: { heal: 0.1 }, text: 'Laughs it off. Heals 10% whenever you lose or fold.',
  hello: ['Ha! A rat! Ha ha!', 'This\'ll be a riot.'], raise: ['HA! Do it!', 'Stop, my ribs!'],
  win: ['AHAHAHA!', 'Your FACE!'], lose: ['Ha... huh?', 'Not funny.'], bust: 'Okay. That one hurt.' });
d('magpie', { name: 'Maggie', kind: 'the Magpie', from: 1, bank: 1.0, rule: { snuff: 1 }, text: 'Steals the shine. The first buffed card each hand does nothing.',
  hello: ['Ooh, is that one GOLD?', 'I collect. You bring.'], raise: ['Sparkly courage.', 'Shiny, shiny.'],
  win: ['For my nest!', 'Pretty!'], lose: ['Dull. DULL.', 'Tarnished.'], bust: 'You can have the nest.' });
d('owl', { name: 'Otis', kind: 'the Owl', from: 1, bank: 0.95, rule: { hideFlop: 1 }, text: 'Night shift. The first flop card stays face down until the river.',
  hello: ['Whooo wants cards?', 'I see everything. You don\'t.'], raise: ['Unwise.', 'Hoo-hoo-hold on.'],
  win: ['As foreseen.', 'Wisdom, dear rat.'], lose: ['Hoo?!', 'Most irregular.'], bust: 'It is past my bedtime.' });
d('bat', { name: 'Vlad', kind: 'the Bat', from: 1, bank: 1.1, rule: { hideHole: 1 }, text: 'Lights out. Your second card stays face down until the flop.',
  hello: ['Who turned out the lights? Me.', 'I vant to deal your cards.'], raise: ['In the dark? Delicious.', 'Blind faith!'],
  win: ['Fangs for playing.', 'Sucks, yes?'], lose: ['Bleh.', 'Ze light! It burns!'], bust: 'I\'ll just... hang around.' });
d('porcupine', { name: 'Spike', kind: 'the Porcupine', from: 1, bank: 0.9, rule: { sting: 2 }, text: 'Prickly. Losing or folding costs {h:2 extra chips}.',
  hello: ['No hugs.', 'Mind the quills.'], raise: ['Your funeral.', 'Poke around, find out.'],
  win: ['Get the point?', 'Stings, don\'t it.'], lose: ['Hmph.', 'I\'m not bristling. YOU\'RE bristling.'], bust: 'Fine. One hug.' });
d('skunk', { name: 'Flora', kind: 'the Skunk', from: 1, bank: 0.95, rule: { stink: 1 }, text: 'Stinks up one suit each hand. Those cards score nothing.',
  hello: ['Everyone leaves so soon. Why?', 'New perfume. You like?'], raise: ['Such bouquet!', 'Breathe in, darling.'],
  win: ['The sweet smell of success.', 'Mmm. Victory.'], lose: ['That stinks.', 'How rude.'], bust: 'I\'ll see myself out. Upwind.' });
d('snake', { name: 'Monty', kind: 'the Python', from: 1, bank: 0.9, rule: { squeeze: 1 }, text: 'Squeezes you. Checking costs {h:1 chip}.',
  hello: ['Take a ssseat.', 'No one checks at my table. Not twice.'], raise: ['Yesss.', 'Finally.'],
  win: ['Sssplendid.', 'A tight ssspot.'], lose: ['Hisss.', 'Ssso be it.'], bust: 'And now for sssomething completely different.' });
d('chameleon', { name: 'Karma', kind: 'the Chameleon', from: 2, bank: 0.82, rule: { chameleon: 1 }, text: 'The dealer\'s cards always match the board\'s main suit.',
  hello: ['I come and go.', 'Red, gold, green. Whatever wins.'], raise: ['Colour me curious.', 'Bold shade.'],
  win: ['It suits me.', 'I blend. You bleed.'], lose: ['Off-colour.', 'I\'ve gone pale.'], bust: 'You never saw me.' });
d('weasels', { name: 'Wink and Blink', kind: 'the Weasels', from: 2, bank: 1.05, rule: { pair: 1 }, text: 'They always hold a pair.',
  hello: ['Two of us...', '...and one of you!'], raise: ['Do it!', 'Yes, do it!'],
  win: ['Seeing double?', 'Pair of winners!'], lose: ['Your fault!', 'No, YOUR fault!'], bust: 'Split the blame. Fifty-fifty.' });
d('bull', { name: 'Toro', kind: 'the Bull', from: 2, bank: 0.85, rule: { charge: 2 }, text: 'Charges ahead. The lowest Ante goes up by 1 every 2 hands.',
  hello: ['CHIPS. NOW.', '*snorts* Sit.'], raise: ['FINALLY!', 'RED! I SEE RED!'],
  win: ['OLÉ!', 'TRAMPLED!'], lose: ['*angry steam*', 'AGAIN!'], bust: 'I need a china shop.' });
d('mole', { name: 'Digby', kind: 'the Mole', from: 2, bank: 0.85, rule: { noRiver: 1 }, text: 'Can\'t see that far. You can\'t raise at the river.',
  hello: ['Who\'s there? A chair?', 'Speak up, I can\'t see you.'], raise: ['I heard chips.', 'Is that a raise or a cough?'],
  win: ['Did I win? Lovely.', 'Tunnel vision pays.'], lose: ['Dirt.', 'Undermined!'], bust: 'I\'ll dig my own way out.' });
d('hippo', { name: 'Hugo', kind: 'the Hippo', from: 2, bank: 1.0, rule: { cap: 0.4 }, text: 'Thick skin. One hand can\'t take more than 40% of the bankroll.',
  hello: ['I\'m not big. I\'m well funded.', 'Hungry?'], raise: ['Tickles.', 'Go on, then.'],
  win: ['Chomp.', 'Gulp.'], lose: ['Felt a breeze.', 'Hm. Bruise.'], bust: 'I\'m going to go sit in a river.' });

/* bosses */
d('octopus', { name: 'Ollie', kind: 'the Octopus', boss: 1, to: 9, bank: 1, rule: { hole: 1 }, text: 'Eight arms. Holds a third hole card.',
  hello: ['Shuffle, cut, deal, wave. All at once.', 'Eight arms, zero sleeves. Honest.'], raise: ['I\'ll need a hand. I have eight.', 'Inky business.'],
  win: ['Armed and dangerous.', 'Suckers.'], lose: ['Tentacle slip!', 'I dropped it. All of it.'], bust: 'Disarmed.' });
d('peacock', { name: 'Priscilla', kind: 'the Peacock', boss: 1, bank: 1.15, rule: { snob: 1 }, text: 'Can\'t stand small cards. 2 to 9 add nothing to the Pot.',
  hello: ['Do wipe your feet.', 'I only deal to royalty. And, apparently, you.'], raise: ['How vulgar. Go on.', 'Darling, please.'],
  win: ['Naturally.', 'Fabulous. Me, I mean.'], lose: ['My FEATHERS!', 'Common. Utterly common.'], bust: 'I\'m moulting!' });
d('vulture', { name: 'Morty', kind: 'the Vulture', boss: 1, bank: 1, rule: { half: 1 }, text: 'Picked you over at the door. You sit down with half your stack.',
  hello: ['You look unwell. Good.', 'I\'ll wait.'], raise: ['Closer. Closer.', 'Last words?'],
  win: ['Fresh.', 'Circle of life.'], lose: ['Not dead yet?', 'Patience.'], bust: 'Bury me at a buffet.' });
d('monkey', { name: 'Tilt', kind: 'the Monkey', boss: 1, bank: 1.1, rule: { chaos: 1 }, text: 'Throws the rules around. Raise sizes change every hand.',
  hello: ['RULES! I had them somewhere.', 'Ook. Ante. Ook.'], raise: ['EEEEE!', 'Banana!'],
  win: ['Ook ook ook!', 'Monkey tilt? No. Monkey WIN.'], lose: ['*throws something*', 'REDEAL!'], bust: 'I quit! You can\'t fire me, I quit!' });
d('raven', { name: 'Edgar', kind: 'the Raven', boss: 1, from: 1, bank: 0.85, rule: { once: 1 }, text: 'Nevermore. Each hand type only does damage once at this table.',
  hello: ['Once upon a midnight dreary...', 'Quoth me.'], raise: ['Darkness there, and nothing more.', 'Tap, tap.'],
  win: ['Nevermore.', 'Merely this.'], lose: ['Ghastly.', 'Grim.'], bust: 'Only this, and nothing more.' });
d('elephant', { name: 'Nellie', kind: 'the Elephant', boss: 1, from: 1, bank: 1, rule: { memory: 1 }, text: 'Never forgets. Repeating your last winning hand type does half damage.',
  hello: ['I remember you. Third Street, \'09.', 'I never forget a tell.'], raise: ['Noted.', 'Filed away.'],
  win: ['Mammoth hand.', 'Packed your trunk?'], lose: ['I will remember this.', 'Hmph. Peanuts.'], bust: 'Forget it. Oh, wait. I can\'t.' });
d('spider', { name: 'Webster', kind: 'the Spider', boss: 1, from: 1, bank: 1, rule: { web: 1 }, text: 'Webs up one of your charms every hand.',
  hello: ['Step into my parlour.', 'Eight eyes on you.'], raise: ['Struggle more.', 'I felt that. In the web.'],
  win: ['Wrapped up.', 'Sticky, isn\'t it?'], lose: ['Snapped a thread.', 'Unravelling...'], bust: 'My whole web! Gone!' });
d('whale', { name: 'Moby Rich', kind: 'the Whale', boss: 1, from: 2, bank: 1.5, rule: { bigBlind: 1 }, text: 'Deep pockets and a Big Blind: it costs you double, and pays you double.',
  hello: ['I tip in boats.', 'Money? I bathe in it.'], raise: ['A drop in the ocean.', 'Adorable.'],
  win: ['Call me... rich.', 'Whale played.'], lose: ['Pocket change.', 'I\'ll expense it.'], bust: 'There she goes. My yacht.' });
d('croc', { name: 'Snappy', kind: 'the Croc', boss: 1, from: 2, bank: 1, rule: { eats: 1 }, text: 'Eats one card out of every hand you win with. For good.',
  hello: ['See you later. I\'m the alligator.', 'Leave the cards near my mouth.'], raise: ['Snap decision!', 'Come closer.'],
  win: ['CHOMP.', 'Crocodile smiles.'], lose: ['At least I ate.', 'Crocodile tears.'], bust: 'You\'ve made me into a handbag.' });
d('shark', { name: 'Vinnie', kind: 'the Loan Shark', boss: 1, from: 2, bank: 1, rule: { ace: 1, steal: 3 }, text: 'Always holds an Ace. Every showdown you lose costs you {c:3}.',
  hello: ['You\'re late. With interest.', 'Nice kneecaps. Rats have those?'], raise: ['Blood in the water.', 'Big talk.'],
  win: ['Pay up.', 'That\'s the vig.'], lose: ['You\'ll be hearing from my lawyers. They\'re also sharks.', 'Careful.'], bust: 'Tell no one about this.' });
d('cat', { name: 'The House Cat', kind: 'owns the place', boss: 1, final: 1, from: 9, bank: 1, rule: {}, lives: 3, text: 'Nine lives, and down to the last three.',
  hello: ['Six lives spent. Three to go. Deal.', 'The House always wins. I am the House.'], raise: ['Purr.', 'Play with your food, I always say.'],
  win: ['Mine.', 'The House thanks you.'], lose: ['Hssss.', 'You\'ll pay for the sofa.'], bust: 'Nine. That was... nine.',
  phases: [
    { rule: { hole: 1 }, text: 'Seventh life. Holds a third hole card.' },
    { rule: { hole: 1, web: 1 }, text: 'Eighth life. Also swats a charm off the table every hand.' },
    { rule: { hole: 1, web: 1, sting: 2, pre: -1 }, text: 'Last life. Losing costs 2 extra chips and preflop raises shrink.' }
  ] });
RR.DEALER_IDS = Object.keys(D);

/* What a tougher or easier table pays on top. */
RR.BOUNTIES = {
  cheddar: { text: 'Pays {c:5} extra' },
  trick:   { text: 'Leaves you a random trick' },
  sheet:   { text: 'Your most-played hand gains a level' },
  fancy:   { text: 'Better draft choices' },
  charm:   { text: 'Draft a charm instead of a card' }
};

/* ---------- unlocks ---------- */
/* test(stats of this run, lifetime stats) */
RR.LOCKED = {
  hammer:     { text: 'Win a hand with a 7 and a 2 in the hole', test: (s, a) => a.w72 >= 1 },
  mask:       { text: 'Win a hand with just a High Card', test: (s, a) => a.wHigh >= 1 },
  deadman:    { text: 'Win with an Ace and an 8 in play 5 times', test: (s, a) => a.wA8 >= 5 },
  nuts:       { text: 'Win a hand holding the nuts', test: (s, a) => a.wNuts >= 1 },
  twice:      { text: 'Lose 10 preflop raises', test: (s, a) => a.lPre >= 10 },
  blindfold:  { text: 'Win 25 preflop raises', test: (s, a) => a.wPre >= 25 },
  garter:     { text: 'Clear the third floor', test: (s, a) => a.floor >= 3 },
  glasses:    { text: 'Win with 10 Flushes', test: (s, a) => a.wFlush >= 10 },
  faucet:     { text: 'Win with 10 Straights', test: (s, a) => a.wStr >= 10 },
  bigblind:   { text: 'Have the Blind pay 10 times', test: (s, a) => a.wBlind >= 10 },
  phoenix:    { text: 'Burn 100 cards', test: (s, a) => a.burned >= 100 },
  parlay:     { text: 'Have two side bets pay in one hand', test: (s, a) => a.twoSides >= 1 },
  trophy:     { text: 'Bust 20 dealers', test: (s, a) => a.busted >= 20 },
  copycat:    { text: 'Reach the fourth floor', test: (s, a) => a.floor >= 3 },
  tail:       { text: 'Win 50 river raises', test: (s, a) => a.wRiver >= 50 },
  goldcheese: { text: 'Hold 60 cheddar at once', test: (s, a) => a.cheddar >= 60 },
  crown:      { text: 'Bust the House Cat', test: (s, a) => a.runsWon >= 1 },
  key:        { text: 'Bust the House Cat at the Dime table or higher', test: (s, a) => a.stakeWon >= 2 }
};
RR.RAT_TEST = {
  lab: (s, a) => a.buffed >= 12, mall: (s, a) => a.spent >= 100, gym: (s, a) => a.oneShot >= 1, pack: (s, a) => a.fullCharms >= 1, king: (s, a) => a.runsWon >= 1
};
})(typeof window !== 'undefined' ? window : globalThis);
