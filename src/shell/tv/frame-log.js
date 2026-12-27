// Writes down every ten seconds how smoothly a game runs on the real device, see "Measuring" in docs/architecture.md.
import { emit } from './bridge.js';

const PERIOD = 10000;
let times = [];
let last = 0;
let since = 0;

/** Called for every picture of a running game */
export function logFrame(now, id, game) {
  if (now - last > 1000)
    since = now; // the game was paused
  else times.push(now - last);
  if (now === since) times = [];
  last = now;
  if (now - since < PERIOD) return;
  const count = (limit) => times.filter((ms) => ms > limit).length;
  emit({
    topic: 'frameLog',
    line: `${id}: ${times.length} pictures, over 25 ms: ${count(25)}, over 45 ms: ${count(45)}, longest ${Math.round(Math.max(...times))} ms. ${game._debug?.stats?.() || ''}`,
  });
  times = [];
  since = now;
}
