// Hits for the speaker of the phone: finished WAV files for public/phone-sounds/.
// iOS plays them as a system sound past the TV (PhoneSounds.swift). Neither volume nor reverb can be set there, so everything is in the file.
import { mkdirSync, rmSync } from 'node:fs';
import { readWav, writeWav as fileOf, resample, filter } from './wav.mjs';
const out = new URL('../public/phone-sounds/', import.meta.url),
  writeWav = (n, x, volume) => fileOf(new URL(n + '.wav', out), x, volume);

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (let i = 1; i <= 6; i++) {
  const x = readWav('swingHit' + i);
  writeWav('lightHit' + i, x, 0.55);
  writeWav('mediumHit' + i, x, 0.8);
}
for (let i = 1; i <= 3; i++) {
  const x = readWav('hard' + i);
  writeWav('firmHit' + i, resample(x, 0.98), 0.97);
  writeWav('frameHit' + i, filter(resample(readWav('swingHit' + i), 1.32), 'deep', 1300), 0.6);
  writeWav('fireHit' + i, readWav('bam' + i), 0.99); // Smash and fireball: only the hard bam, no hiss behind it
}
