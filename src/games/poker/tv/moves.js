// Movements and texts at the table. Everything uses game time, so it stops when the game is paused.
import { formatNumber } from '@console/i18n';
import { $badge, $shout, $speech, PLACE } from './people.js';
import { pile, stack, tidyUp } from './chips.js';
import { figures } from './figures.js';
import { readout, table } from './index.js';
import { state } from './state.js';

export const ongoing = [];
export const softEdge = (x) => 1 - (1 - x) ** 3;
export function rideTo(duration, act, { towards = 0, finished: done } = {}) {
  ongoing.push({ from: state.timer + towards, duration: duration, act, finished: done, isOn: false });
}
export const steps = [];

export const plane = (pause, act) => steps.push({ pause, act });
export const money = formatNumber;
export function nameTag(i) {
  const s = table.player[i];
  $badge[i].querySelector('b').textContent = s.gone ? 'leave' : money(readout[i]);
  $badge[i].classList.toggle('gone', s.gone);
}
export function newDeck(i) {
  tidyUp(stack[i]);
  stack[i] = null;
  if (readout[i] <= 0) return;
  const p = PLACE[i],
    g = (stack[i] = pile(readout[i]));
  g.position.set(
    ...[
      [1.75, 0, 2.15],
      [-4.1, 0, 1.35],
      [-1.75, 0, -2.2],
      [4.1, 0, 1.35],
    ][i],
  );
}
export function speech(i, text, ms = 1500) {
  const e = $speech[i];
  e.textContent = text;
  e.classList.add('isOn');
  e.until = state.timer + ms / 1000;
}
export function call(title, small = '', ms = 2200) {
  $shout.textContent = title;
  if (small) {
    const s = document.createElement('small');
    s.textContent = small;
    $shout.append(s);
  }
  $shout.getAnimations().forEach((a) => a.cancel());
  $shout.animate(
    [
      { opacity: 0, transform: 'scale(.5)' },
      { opacity: 1, transform: 'scale(1.06)', offset: 0.09 },
      { opacity: 1, transform: 'none', offset: 0.14 },
      { opacity: 1, transform: 'none', offset: 0.86 },
      { opacity: 0, transform: 'none' },
    ],
    { duration: ms },
  );
}
export function onTurn(i) {
  $badge.forEach((e, k) => e.classList.toggle('onTurn', k === i));
  figures.forEach((f, k) => {
    if (f) f.target = k === i ? 1 : 0;
  });
}
