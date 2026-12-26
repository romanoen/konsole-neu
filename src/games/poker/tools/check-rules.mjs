// Checks the rules. Usage: node src/games/poker/tools/check-rules.mjs
import { Table, valuesOf, describe, ponder, RANK_OF } from '../shared/rules.js';
const k = (s) => s.split(' ').map((x) => RANK_OF.indexOf(x.slice(0, -1)) * 4 + 'shdc'.indexOf(x.at(-1)));
let mistakes = 0;
const goal = (what, actual, value) => {
  if (actual !== value) {
    mistakes++;
    console.log('WRONG', what, actual, 'instead', value);
  }
};
for (const [h, n] of [
  ['As Ks Qs Js 10s 2h 3d', 'royalFlush A'],
  ['As 2s 3s 4s 5s Kh Kd', 'straightFlush 5'],
  ['9s 9h 9d 9c Ah Kd 2s', 'fourOfAKind 9'],
  ['Ks Kh Kd 2c 2h 2d 3s', 'fullHouse K 2'],
  ['Ks Kh 3d 3c 3h 9s 9d', 'fullHouse 3 K'],
  ['2h 9h Jh Kh 4h Ks Kd', 'flush K'],
  ['As 2h 3d 4c 5s 9d Kd', 'straight 5'],
  ['10s Jh Qd Kc As 2d 3d', 'straight A'],
  ['Qs Qh Qd 2c 5h 9d Js', 'threeOfAKind Q'],
  ['As Ah 5d 5c 9h 9d Js', 'twoPairs A 9'],
  ['Js Jh 5d 3c 9h Kd 2s', 'pair J'],
  ['As Jh 5d 3c 9h Kd 2s', 'highCard A'],
  ['Qs Kh As 2d 3c 7h 9d', 'highCard A'],
]) {
  const { hand, first, second } = describe(valuesOf(k(h)));
  const pairs = ['fullHouse', 'twoPairs'].includes(hand);
  goal(h, [hand, RANK_OF[first], ...(pairs ? [RANK_OF[second]] : [])].join(' '), n);
}
goal('kicker', valuesOf(k('As Ah Kd 5c 9h 2d 3s')) > valuesOf(k('Ad Ac Qd 5c 9h 2d 3s')), true);
goal('split pot', valuesOf(k('As Kh 10d 10c 9h 9d 9s')) === valuesOf(k('2s 3h 10d 10c 9h 9d 9s')), true);
goal('straight to 6 beats straight to 5', valuesOf(k('2s 3h 4d 5c 6h')) > valuesOf(k('As 2h 3d 4c 5h')), true);
// Frequency with 7 cards, known values in percent
const count = new Array(9).fill(0),
  N = 300000;
for (let i = 0; i < N; i++) {
  const d = [];
  while (d.length < 7) {
    const c = Math.floor(Math.random() * 52);
    if (!d.includes(c)) d.push(c);
  }
  count[Math.floor(valuesOf(d) / 16 ** 5)]++;
}
[17.41, 43.82, 23.5, 4.83, 4.62, 3.03, 2.6, 0.168, 0.031].forEach((p, i) => {
  const actual = (count[i] / N) * 100;
  if (Math.abs(actual - p) > Math.max(0.35, p * 0.03) || (i > 6 && (actual > p * 1.6 || actual < p * 0.5))) {
    mistakes++;
    console.log('frequency', i, actual.toFixed(3), 'instead', p);
  }
});
// Side pots by hand: A 100 all-in with the best hand, B 300 all-in with the second best, C 500, D folds after 50
{
  const t = new Table(['A', 'B', 'C', 'D']);
  t.dealer = 0;
  t.plank = k('2s 7h 9d Jc 3s');
  [
    ['As Ah', 100],
    ['Ks Kh', 300],
    ['Qs Qh', 500],
    ['4c 5c', 50],
  ].forEach(([h, g], i) => Object.assign(t.player[i], { cards: k(h), overall: g, chips: 0, folded: i === 3 }));
  t.reveal([]);
  goal('side pot', t.player.map((s) => s.chips).join(), '350,400,200,0');
}
// Whole games: chips must never appear or disappear, and every game has to end
let hands = 0,
  games = 0,
  victories = [0, 0, 0, 0],
  longestOf = 0;
const ending = Date.now() + 20000;
while (games < 1500 && Date.now() < ending) {
  const wildness = games % 3 === 0,
    t = new Table(['a', 'b', 'c', 'd']);
  let e = t.newHand(),
    n = 0;
  for (;;) {
    const l = e.at(-1);
    const sum = t.player.reduce((a, s) => a + s.chips + s.overall, 0);
    if (sum !== 4000) {
      mistakes++;
      console.log('Chips', sum, l);
      break;
    }
    if (t.player.some((s) => s.chips < 0)) {
      mistakes++;
      console.log('negative');
      break;
    }
    if (l.kind === 'over') break;
    if (l.kind === 'handDone') {
      hands++;
      if (++n > 400) {
        mistakes++;
        console.log('does not end');
        break;
      }
      e = t.newHand();
      continue;
    }
    const o = t.optionList(l.i);
    if (o.callBet < 0 || t.player[l.i].chips <= 0) {
      mistakes++;
      console.log('Option', o);
      break;
    }
    const w = wildness
      ? Math.random() < 0.25
        ? ['foldHand']
        : Math.random() < 0.6
          ? ['callBet']
          : ['raiseBet', o.min + Math.random() * (o.max - o.min)]
      : ponder(t, l.i, { courage: 0.5, relaxed: 0.5 });
    e = t.handle(l.i, ...w);
  }
  longestOf = Math.max(longestOf, n);
  games++;
  const here = t.player.filter((s) => !s.gone);
  if (here.length === 1) victories[here[0].i]++;
}
console.log(`${games} games, ${hands} hands, longest ${longestOf} hands, wins ${victories}`);
console.log(mistakes ? mistakes + ' MISTAKES' : 'All good');
process.exit(mistakes ? 1 : 0);
