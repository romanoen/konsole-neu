// Writes down every ten seconds how smoothly a game runs on the real device, see "Measuring" in docs/architecture.md.
import { emit } from './bridge.js';

const PERIOD = 10000;
let times = [];
let work = []; // how long the page itself computed for each picture
let last = 0;
let since = 0;

/** Called for every picture of a running game. ms: how long the page computed for it */
export function logFrame(now, id, game, ms) {
  work.push(ms);
  if (now - last > 1000)
    since = now; // the game was paused
  else times.push(now - last);
  if (now === since) {
    times = [];
    work = [];
  }
  last = now;
  if (now - since < PERIOD) return;
  const average = work.reduce((a, b) => a + b, 0) / work.length;
  const count = (limit) => times.filter((ms) => ms > limit).length;
  emit({
    topic: 'frameLog',
    line: `${id}: ${times.length} pictures, over 20 ms: ${count(20)}, over 25 ms: ${count(25)}, over 45 ms: ${count(45)}, longest ${Math.round(Math.max(...times))} ms, computing ${average.toFixed(1)} ms, at most ${Math.round(Math.max(...work))} ms. ${game._debug?.stats?.() || ''}`,
  });
  times = [];
  work = [];
  since = now;
}
