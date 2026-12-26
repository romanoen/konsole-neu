// Tools for the sound scripts: read, write and process WAV files (16 bit, mono, 44.1 kHz)
import { readFileSync, writeFileSync } from 'node:fs';
export const R = 44100;
export const readWav = (n) => {
  // 16 bit, mono, 44.1 kHz
  const b = readFileSync(
    new URL(n.startsWith('raw/') ? `../assets/${n}.wav` : `../assets/audio/effects/${n}.wav`, import.meta.url),
  );
  let p = 12,
    x = null;
  while (p + 8 <= b.length) {
    const kind = b.toString('latin1', p, p + 4),
      l = b.readUInt32LE(p + 4),
      q = p + 8;
    if (
      kind === 'fmt ' &&
      (b.readUInt16LE(q) !== 1 ||
        b.readUInt16LE(q + 2) !== 1 ||
        b.readUInt32LE(q + 4) !== R ||
        b.readUInt16LE(q + 14) !== 16)
    )
      throw new Error(n + ': wrong format');
    if (kind === 'data') x = Float64Array.from({ length: l >> 1 }, (_, i) => b.readInt16LE(q + 2 * i) / 32768);
    p = q + l + (l & 1);
  }
  if (!x) throw new Error(n + ': no data');
  return x;
};
export const writeWav = (target, x, volume) => {
  // volume: peak of the finished file
  const peak = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0),
    b = Buffer.alloc(44 + x.length * 2),
    gone = R * 0.006;
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + x.length * 2, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(R, 24);
  b.writeUInt32LE(R * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(x.length * 2, 40);
  x.forEach((v, i) =>
    b.writeInt16LE(Math.round((v / peak) * volume * Math.min(1, (x.length - 1 - i) / gone) * 32767), 44 + i * 2),
  );
  writeFileSync(target, b);
};
export const resample = (x, r) =>
  Float64Array.from({ length: Math.floor((x.length - 1) / r) }, (_, i) => {
    const p = i * r,
      k = Math.floor(p);
    return x[k] + (x[k + 1] - x[k]) * (p - k);
  });
export const filter = (x, kind, f0, f1 = f0, Q = 0.7) => {
  let a = 0,
    b = 0,
    c = 0,
    d = 0;
  return x.map((v, i) => {
    // Low-pass or band-pass, the limit moves from f0 to f1
    const w = (2 * Math.PI * f0 * (f1 / f0) ** (i / x.length)) / R,
      s = Math.sin(w) / (2 * Q),
      k = Math.cos(w),
      t = kind === 'deep',
      y =
        ((t ? (1 - k) / 2 : s) * v + (t ? 1 - k : 0) * a + (t ? (1 - k) / 2 : -s) * b + 2 * k * c - (1 - s) * d) /
        (1 + s);
    b = a;
    a = v;
    d = c;
    c = y;
    return y;
  });
};
// Equalizer: 'deep' and 'upright' raise or lower everything below or above f, 'bell' only around f
export const shelfEq = (x, kind, f, db, Q = 0.7) => {
  const A = 10 ** (db / 40),
    w = (2 * Math.PI * f) / R,
    c = Math.cos(w),
    s = Math.sin(w) / (2 * Q),
    q = 2 * Math.sqrt(A) * s,
    z = kind === 'upright' ? -1 : 1;
  const [b0, b1, b2, a0, a1, a2] =
    kind === 'bell'
      ? [1 + s * A, -2 * c, 1 - s * A, 1 + s / A, -2 * c, 1 - s / A]
      : [
          A * (A + 1 - z * (A - 1) * c + q),
          z * 2 * A * (A - 1 - z * (A + 1) * c),
          A * (A + 1 - z * (A - 1) * c - q),
          A + 1 + z * (A - 1) * c + q,
          -z * 2 * (A - 1 + z * (A + 1) * c),
          A + 1 + z * (A - 1) * c - q,
        ];
  let u = 0,
    v = 0,
    y1 = 0,
    y2 = 0;
  return x.map((e) => {
    const y = (b0 * e + b1 * u + b2 * v - a1 * y1 - a2 * y2) / a0;
    v = u;
    u = e;
    y2 = y1;
    y1 = y;
    return y;
  });
};
