// Small interface sounds, made at the moment of the tap. When mirroring they come out of the TV.

let ac = null,
  out = null;
const on = () => {
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    out = ac.createGain();
    out.gain.value = 0.5;
    out.connect(ac.destination);
  }
  if (ac.state !== 'running') ac.resume().catch(() => {});
  return ac;
};
const sound = (f0, f1, duration, volume, form = 'sine', startAt = 0) => {
  const a = on(),
    t = a.currentTime + startAt,
    o = a.createOscillator(),
    g = a.createGain();
  o.type = form;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + duration);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(volume, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + duration + 0.02);
};
const wind = (f0, f1, duration, volume) => {
  const a = on(),
    t = a.currentTime,
    n = Math.floor(a.sampleRate * duration),
    b = a.createBuffer(1, n, a.sampleRate),
    d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = a.createBufferSource(),
    f = a.createBiquadFilter(),
    g = a.createGain();
  s.buffer = b;
  f.type = 'bandpass';
  f.Q.value = 1.3;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(f1, t + duration);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(volume, t + duration * 0.45);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  s.connect(f).connect(g).connect(out);
  s.start(t);
};
const secured =
  (f) =>
  (...x) => {
    try {
      f(...x);
    } catch {}
  };
const gameSounds = {
  slice: secured((n = 0) => {
    wind(2600, 700, 0.12, 0.5);
    sound(300 + Math.min(n, 8) * 45, 110, 0.12, 0.3, 'triangle', 0.015);
  }),
  bomb: secured(() => {
    wind(900, 60, 0.75, 1);
    sound(120, 32, 0.7, 0.7, 'sawtooth');
  }),
  missed: secured(() => sound(240, 130, 0.28, 0.24, 'square')),
  combo: secured(() => [659, 880, 1319].forEach((f, i) => sound(f, f * 1.01, 0.2, 0.2, 'triangle', i * 0.06))),
  begin: secured(() => [523, 784].forEach((f, i) => sound(f, f, 0.2, 0.22, 'triangle', i * 0.12))),
  over: secured(() => [523, 440, 349].forEach((f, i) => sound(f, f * 0.98, 0.32, 0.22, 'triangle', i * 0.17))),
  record: secured(() => [523, 659, 784, 1047, 1319].forEach((f, i) => sound(f, f, 0.3, 0.2, 'triangle', i * 0.1))),
};
Object.assign(gameSounds, {
  card: secured(() => wind(3800, 1500, 0.07, 0.3)),
  chips: secured(() =>
    [0, 0.045, 0.085, 0.14].forEach((t, i) => sound(2300 + i * 170, 2050 + i * 150, 0.045, 0.09, 'triangle', t)),
  ),
  knock: secured(() => [0, 0.11].forEach((t) => sound(170, 90, 0.07, 0.4, 'sine', t))),
  win: secured(() => [523, 659, 784, 1047].forEach((f, i) => sound(f, f, 0.28, 0.18, 'triangle', i * 0.09))),
});
gameSounds.entrance = secured(() => {
  wind(500, 2600, 0.3, 0.25);
  [392, 523, 784].forEach((f, i) => sound(f, f * 1.01, 0.22, 0.18, 'triangle', 0.5 + i * 0.07));
});
gameSounds.detent = secured(() => {
  sound(210, 160, 0.08, 0.35, 'triangle');
  sound(330, 250, 0.07, 0.2, 'triangle', 0.05);
});
gameSounds.start = secured(() => {
  [262, 392, 523, 784].forEach((f, i) => sound(f, f, 1.5 - i * 0.12, 0.13, 'triangle', 0.1 + i * 0.13));
  sound(1568, 1568, 0.9, 0.05, 'sine', 0.75);
});

export default {
  ...gameSounds,
  unlock: secured(on),
  tick: secured(() => sound(1250, 1500, 0.045, 0.1)),
  choice: secured(() => {
    sound(520, 780, 0.09, 0.2, 'triangle');
    sound(1040, 1560, 0.12, 0.08, 'sine', 0.04);
  }),
  upright: secured(() => {
    wind(350, 3200, 0.5, 0.35);
    [523, 659, 784, 1047].forEach((f, i) => sound(f, f * 1.01, 0.28, 0.13, 'triangle', 0.2 + i * 0.075));
  }),
  downward: secured(() => {
    wind(2600, 300, 0.42, 0.3);
    [784, 659, 523].forEach((f, i) => sound(f, f * 0.99, 0.22, 0.11, 'triangle', 0.1 + i * 0.075));
  }),
  open: secured(() => {
    wind(500, 1900, 0.35, 0.22);
    sound(392, 784, 0.25, 0.2, 'triangle');
  }),
};
