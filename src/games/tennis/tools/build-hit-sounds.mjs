// Makes all hits from one recording: assets/raw/racket-hit.wav -> swingHit1-6 (normal), hard1-3 (firm) and bam1-3 (smash, serve rocket).
// Every variant is the same hit with a slightly different pitch, timbre and ring, just as no shot is exactly like the next.
import { R, readWav, writeWav, resample, shelfEq } from './wav.mjs';
const rawData = readWav('raw/racket-hit');
// heightOf: pitch, belly: dB at 420 Hz, deep/bright: dB below and above, towards: ring (1 as recorded), pressure: how much peaks are squeezed, that makes it fuller and louder
const STROKES = {
  swingHit1: { heightOf: 1, belly: 0, deep: 0, bright: 0, towards: 1, pressure: 2.6 },
  swingHit2: { heightOf: 0.965, belly: 1.5, deep: 1, bright: -1.5, towards: 1.25, pressure: 2.7 },
  swingHit3: { heightOf: 1.04, belly: -1, deep: 0, bright: 1, towards: 0.8, pressure: 2.6 },
  swingHit4: { heightOf: 0.985, belly: 2, deep: -1, bright: 1.5, towards: 1.1, pressure: 2.5 },
  swingHit5: { heightOf: 1.02, belly: 1, deep: 1.5, bright: -2.5, towards: 1.4, pressure: 2.7 },
  swingHit6: { heightOf: 0.945, belly: 0, deep: 1, bright: 0.5, towards: 0.9, pressure: 2.6 },
  hard1: { heightOf: 0.91, belly: 2, deep: 4, bright: 0, towards: 1.5, pressure: 2.8 },
  hard2: { heightOf: 0.88, belly: 3, deep: 4.5, bright: 1, towards: 1.3, pressure: 3 },
  hard3: { heightOf: 0.935, belly: 2.5, deep: 5, bright: -1, towards: 1.7, pressure: 2.8 },
};
for (const [n, k] of Object.entries(STROKES)) {
  let x = resample(rawData, k.heightOf).map((v, i) => {
    const t = i / R - 0.014;
    return t < 0 ? v : v * (1 + (k.towards - 1) * Math.min(1, t / 0.01));
  }); // the first 14 ms are the strike, after that it rings
  x = shelfEq(shelfEq(shelfEq(x, 'bell', 420, k.belly, 0.9), 'deep', 260, k.deep), 'upright', 2600, k.bright);
  const peak = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  x = x.map((v) => Math.tanh((v / peak) * k.pressure));
  writeWav(new URL(`../assets/audio/effects/${n}.wav`, import.meta.url), x.subarray(0, Math.round(R * 0.25)), 0.94);
}
// The bam: the same hit, but dry and brutal. A hard bang in front, below it a short push in the range a phone can still emit, then quickly silence.
let seed = 11;
const noise = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1;
for (const [n, height, push] of [
  ['bam1', 0.86, 1],
  ['bam2', 0.83, 0.94],
  ['bam3', 0.89, 1.05],
]) {
  let x = shelfEq(shelfEq(resample(rawData, height), 'bell', 340, 5, 0.8), 'upright', 3000, 3);
  const peak = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0),
    on = x.findIndex((v) => Math.abs(v) > peak * 0.25),
    L = Math.round(R * 0.24);
  let ph = 0;
  x = Float64Array.from({ length: L }, (_, i) => {
    const t = (i - Math.max(0, on - 40)) / R,
      h = (x[i] || 0) / peak;
    if (t < 0) return h * 0.5;
    ph += (2 * Math.PI * push * (150 + 330 * Math.exp(-t / 0.014))) / R;
    return Math.tanh(
      (h * 1.5 * Math.exp(-t / 0.09) +
        Math.sin(ph) * 1.15 * Math.min(1, t / 0.0008) * Math.exp(-t / 0.045) +
        noise() * 0.9 * Math.exp(-t / 0.0035)) *
        2.6,
    );
  });
  writeWav(new URL(`../assets/audio/effects/${n}.wav`, import.meta.url), x, 0.97);
}
