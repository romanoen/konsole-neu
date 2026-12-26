// All sounds of the game: hits, crowd, announcer.
import { audioPack } from '@console/audio';

// Short sounds, made directly on the device.
const SEA = 24; // length of the loop audio/effects/sea.m4a in s, plus 0.2 s of lead-in before and after
export class Sounds {
  start() {
    if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (this.ctx.state === 'suspended') this.ctx.resume();
    // Treat it like a music app: then it also sounds with the mute switch on (newer iPhones).
    try {
      navigator.audioSession.type = 'playback';
    } catch {}
    this.loadAll();
  }

  // Everything runs through one shared output: a limiter only catches peaks (set stronger it turns every shot into a click), plus a short reverb like in an arena
  get outlets() {
    const c = this.ctx;
    if (this.routes?.c === c) return this.routes;
    const target = c.createDynamicsCompressor();
    target.threshold.value = -3;
    target.knee.value = 3;
    target.ratio.value = 14;
    target.attack.value = 0.003;
    target.release.value = 0.06;
    target.connect(c.destination);
    const prior = c.createGain();
    prior.gain.value = 1;
    prior.connect(target);
    const people = c.createGain();
    people.connect(prior);
    const n = Math.ceil(c.sampleRate * 0.55),
      buf = c.createBuffer(2, n, c.sampleRate),
      reverb = c.createConvolver(),
      deep = c.createBiquadFilter(),
      reverbBus = c.createGain();
    for (let k = 0; k < 2; k++) {
      const x = buf.getChannelData(k);
      for (let i = 0; i < n; i++)
        x[i] = (Math.random() * 2 - 1) * Math.exp((-i / n) * 7) * (i < c.sampleRate * 0.012 ? 0 : 1);
    }
    reverb.buffer = buf;
    deep.type = 'lowpass';
    deep.frequency.value = 3400;
    reverbBus.gain.value = 0.4;
    reverbBus.connect(reverb).connect(deep).connect(prior);
    return (this.routes = { c, target: prior, reverbBus, people });
  }
  // Envelope and output for one sound, reverb 0..1
  hull(dur, vol, reverb, startAt = 0) {
    const c = this.ctx,
      t = c.currentTime + startAt,
      g = c.createGain(),
      { target: target, reverbBus } = this.outlets;
    g.gain.setValueAtTime(Math.max(vol, 0.0011), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    g.connect(target);
    if (reverb) {
      const h = c.createGain();
      h.gain.value = reverb;
      g.connect(h).connect(reverbBus);
    }
    return g;
  }
  noise(dur, freq, q, vol, type = 'bandpass', reverb = 0, until = 0) {
    const c = this.ctx;
    if (!c) return;
    const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate),
      d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(),
      f = c.createBiquadFilter();
    src.buffer = buf;
    f.type = type;
    f.frequency.setValueAtTime(freq, c.currentTime);
    if (until) f.frequency.exponentialRampToValueAtTime(until, c.currentTime + dur);
    f.Q.value = q;
    src.connect(f).connect(this.hull(dur, vol, reverb));
    src.start();
  }
  tone(from, to, dur, vol, type = 'sine', reverb = 0, startAt = 0) {
    const c = this.ctx;
    if (!c) return;
    const o = c.createOscillator(),
      t = c.currentTime + startAt;
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + dur);
    o.connect(this.hull(dur, vol, reverb, startAt));
    o.start(t);
    o.stop(t + dur);
  }

  // Real recordings, trimmed in assets/audio/effects (origin: see assets/SOURCES.md).
  async loadAll() {
    if (this.buffers || !this.ctx) return;
    this.buffers = {};
    const c = this.ctx;
    for (const [n, b] of Object.entries(audioPack('tennis', 'effects') || {})) {
      const z = atob(b),
        a = new Uint8Array(z.length);
      for (let i = 0; i < z.length; i++) a[i] = z.charCodeAt(i);
      try {
        this.buffers[n] = await c.decodeAudioData(a.buffer);
      } catch {}
    }
  }
  // Plays a recording. deep: limit of a low-pass filter in Hz, reverb 0..1, startAt: delay in s. Returns the controls.
  playSound(name, { vol = 1, rate = 1, reverb = 0, deep = 0, startAt = 0, people = false } = {}) {
    const c = this.ctx,
      b = this.buffers?.[name];
    if (!c || !b) return null;
    const s = c.createBufferSource(),
      g = c.createGain(),
      t = c.currentTime + startAt,
      w = this.outlets,
      target = people ? w.people : w.target,
      reverbBus = w.reverbBus;
    s.buffer = b;
    s.playbackRate.value = rate;
    g.gain.value = vol;
    let k = s;
    if (deep) {
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = deep;
      k = s.connect(f);
    }
    k.connect(g).connect(target);
    if (reverb) {
      const h = c.createGain();
      h.gain.value = reverb;
      g.connect(h).connect(reverbBus);
    }
    s.start(t);
    return { s, g };
  }
  // Never the same recording twice in a row
  one(kind, n) {
    let k;
    do k = 1 + Math.floor(Math.random() * n);
    while (n > 1 && k === this['alt' + kind]);
    this['alt' + kind] = k;
    return kind + k;
  }

  whoosh() {
    this.noise(0.16, 500, 1.1, 0.16, 'bandpass', 0.1, 1700);
  }
  // At the moment of the shot the crowd steps back briefly, so the ball can be heard
  slot(k) {
    const c = this.ctx,
      g = this.outlets.people.gain,
      t = c.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(1 - k, t, 0.004);
    g.setTargetAtTime(1, t + 0.16, 0.16);
  }
  // The hit: strike and warm ring of the strings in one recording. A firm hit gets the powerful version, a touch lower.
  hit(power = 0.5, v = 1, combo = 0) {
    const fixed = power > 0.55,
      rate = (0.98 + Math.random() * 0.04) * (1.05 - 0.09 * power) * (1 + 0.02 * Math.min(4, Math.max(0, combo - 1)));
    if (this.ctx) this.slot(0.35 + 0.35 * power);
    if (
      !this.playSound(fixed ? this.one('hard', 3) : this.one('swingHit', 6), {
        vol: (1.05 + 0.65 * power) * v,
        rate,
        reverb: 0.06 + 0.08 * power,
      })
    )
      return this.noise(0.03, 500, 1.2, 0.9 * v, 'bandpass', 0.25);
    if (power > 0.8) this.noise(0.22, 2600, 0.6, 0.05 * v, 'bandpass', 0.3, 700); // the ball whizzes off
  }
  // The shot on the other side: the same recordings, quieter and further away
  against(power = 0.4) {
    if (this.ctx) this.slot(0.25);
    this.playSound(power > 0.7 ? this.one('hard', 3) : this.one('swingHit', 6), {
      vol: 0.75 + 0.4 * power,
      rate: 0.96 + Math.random() * 0.05,
      deep: 2600,
      reverb: 0.2,
    });
  }
  contact(m, v = 1) {
    if (m.dull) return this.dull(v);
    if (m.smash || m.hitQuality === 'power' || m.hitQuality === 'smashHit') this.smash(v, m.combo);
    else this.hit(m.hitQuality === 'perfect' ? Math.max(0.5, m.power) : m.power, v, m.combo);
  }
  // Full hit: a hard, dry bam (bam*.wav), on the big speaker a short low push is added
  smash(v = 1, combo = 0) {
    if (this.ctx) this.slot(0.7);
    if (!this.playSound(this.one('bam', 3), { vol: 0.95 * v, rate: 0.98 + Math.random() * 0.04, reverb: 0.12 }))
      this.hit(1, v, combo);
    this.tone(105, 48, 0.14, 0.36 * v, 'sine', 0.03);
  }
  dull(v = 1) {
    this.playSound(this.one('swingHit', 6), { vol: 0.95 * v, rate: 1.32, deep: 1300 });
    this.noise(0.035, 380, 1.4, 0.3 * v);
  } // Frame hit: short, hollow, no string sound
  toss() {
    this.noise(0.26, 520, 0.8, 0.05, 'bandpass', 0.7, 1500);
  } // the sleeve rustles, the ball rises
  bounce() {
    this.playSound(this.one('bounce', 3), { vol: 0.85, rate: 0.96 + Math.random() * 0.08, reverb: 0.06 });
  }

  /* The intro */
  // A floodlight mast switches on: a heavy switch, then a short hum. n: which one
  light(n = 0) {
    this.tone(150 + n * 12, 52, 0.16, 0.5, 'sine', 0.35);
    this.noise(0.05, 1500 + n * 250, 0.8, 0.5, 'bandpass', 0.6);
    this.tone(100, 101, 0.7, 0.05, 'sawtooth', 0.2, 0.03);
  }
  // Tension builds: noise that gets brighter and louder until the impact after duration seconds
  runUp(duration = 0.8) {
    const c = this.ctx;
    if (!c) return;
    const t = c.currentTime,
      n = Math.ceil(c.sampleRate * duration),
      b = c.createBuffer(1, n, c.sampleRate),
      d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    s.buffer = b;
    f.type = 'bandpass';
    f.Q.value = 1.1;
    f.frequency.setValueAtTime(260, t);
    f.frequency.exponentialRampToValueAtTime(5200, t + duration);
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(0.42, t + duration * 0.97);
    g.gain.linearRampToValueAtTime(0, t + duration);
    s.connect(f).connect(g).connect(this.outlets.target);
    s.start(t);
  }
  headline() {
    this.hit(1, 0.75);
    this.tone(120, 34, 0.7, 0.45, 'sine', 0.15);
    this.noise(0.7, 2400, 0.5, 0.18, 'bandpass', 0.7, 300);
    this.cheer(1);
  }

  /* The crowd */
  // k 0..1: how restless it is. Arrives several times per second; if it stops (pause, game over) everything goes silent.
  // venue 'beach': there the sea murmurs and the few people are hardly heard. Nothing echoes outside either.
  audience(k, venue = 'stadium') {
    const c = this.ctx;
    if (!c || !this.buffers?.murmur) return;
    if (venue !== this.venue) {
      this.venue = venue;
      this.outlets.reverbBus.gain.setTargetAtTime(venue === 'beach' ? 0.07 : 0.4, c.currentTime, 0.2);
    }
    this.surf(venue === 'beach' ? 0.55 : 0);
    if (venue === 'beach') k *= 0.12;
    if (!this.crowdBed) {
      const s = c.createBufferSource(),
        g = c.createGain();
      s.buffer = this.buffers.murmur;
      s.loop = true;
      s.loopStart = 0.2;
      s.loopEnd = 8.2;
      g.gain.value = 0;
      s.connect(g).connect(this.outlets.people);
      s.start();
      this.crowdBed = g;
    }
    this.crowdBed.gain.setTargetAtTime(k * 0.5, c.currentTime, 0.35);
    clearTimeout(this.silent);
    this.silent = setTimeout(() => this.crowdBed?.gain.setTargetAtTime(0, c.currentTime, 0.3), 1500);
  }
  surf(k) {
    const c = this.ctx,
      b = this.buffers?.sea;
    if (!b || (!this.sea && !k)) return;
    if (!this.sea) {
      const s = c.createBufferSource(),
        g = c.createGain();
      s.buffer = b;
      s.loop = true;
      s.loopStart = 0.2;
      s.loopEnd = 0.2 + SEA;
      g.gain.value = 0;
      s.connect(g).connect(this.outlets.people);
      s.start(c.currentTime, 0.2);
      this.sea = g;
    }
    this.sea.gain.setTargetAtTime(k, c.currentTime, 0.5);
    clearTimeout(this.ebbTimer);
    this.ebbTimer = setTimeout(() => this.sea?.gain.setTargetAtTime(0, c.currentTime, 0.4), 1500);
  }
  // Announcement: the crowd is quieter for that long.
  // what: name of the recording without "call-", for example 15-0 (call-*.m4a, put together with tools/build-announcer.py)
  announce(what) {
    const b = this.buffers?.['call-' + what];
    if (b) this.broadcast(b);
  }
  // The speaker system: the voice does not come from the game, but from horn speakers all around. Each one is at a different distance, and the whole hall answers.
  // On the beach there are only two speakers at the court, without a hall.
  speakerSystem(beach) {
    const c = this.ctx,
      kind = beach ? 'speakers' : 'arena';
    if (this[kind]) return this[kind];
    const inlet = c.createGain(),
      out = this.outlets.target;
    let k = inlet;
    for (const [type, f, gain, Q] of [
      ['highpass', 210, 0, 0.8],
      ['peaking', 1500, 5, 0.8],
      ['lowpass', beach ? 6500 : 4600, 0, 0.7],
    ]) {
      const x = c.createBiquadFilter();
      x.type = type;
      x.frequency.value = f;
      x.gain.value = gain;
      x.Q.value = Q;
      k = k.connect(x);
    }
    const hornShaper = c.createWaveShaper();
    hornShaper.curve = Float32Array.from({ length: 1025 }, (_, i) => {
      const x = i / 512 - 1;
      return Math.tanh(x * 1.6) / 1.6;
    });
    k = k.connect(hornShaper); // slightly overdriven, like every speaker system
    // [seconds, volume, left -1 .. 1 right, highest tone]
    for (const [startAt, volume, side, bright] of beach
      ? [
          [0.012, 0.6, -0.6, 6500],
          [0.031, 0.5, 0.6, 6000],
          [0.17, 0.08, 0.2, 1800],
        ]
      : [
          [0.02, 0.5, -0.35, 4600],
          [0.047, 0.42, 0.55, 3900],
          [0.083, 0.2, -0.8, 3000],
          [0.145, 0.12, 0.85, 2400],
          [0.27, 0.07, -0.2, 1700],
        ]) {
      const d = c.createDelay(1),
        f = c.createBiquadFilter(),
        g = c.createGain(),
        p = c.createStereoPanner();
      d.delayTime.value = startAt;
      f.type = 'lowpass';
      f.frequency.value = bright;
      g.gain.value = volume;
      p.pan.value = side;
      k.connect(d).connect(f).connect(g).connect(p).connect(out);
    }
    if (!beach) {
      // the room: 2.2 seconds of reverb, the highs fade first
      const n = Math.round(c.sampleRate * 2.4),
        b = c.createBuffer(2, n, c.sampleRate),
        h = c.createConvolver(),
        g = c.createGain();
      for (let q = 0; q < 2; q++) {
        const d = b.getChannelData(q);
        let y = 0;
        for (let i = 0; i < n; i++) {
          const t = i / c.sampleRate;
          y += (Math.random() * 2 - 1 - y) * (0.1 + 0.5 * Math.exp(-t / 0.35));
          d[i] = y * Math.exp((-6.9 * t) / 2.2) * Math.min(1, Math.max(0, (t - 0.03) / 0.05));
        }
      }
      h.buffer = b;
      g.gain.value = 0.18;
      k.connect(h).connect(g).connect(out);
    }
    return (this[kind] = inlet);
  }
  broadcast(b) {
    const c = this.ctx,
      t = c.currentTime,
      s = c.createBufferSource(),
      g = c.createGain();
    this.speaking?.stop();
    this.speaking = s;
    s.buffer = b;
    g.gain.value = 2;
    s.connect(g).connect(this.speakerSystem(this.venue === 'beach'));
    const p = this.outlets.people.gain;
    p.cancelScheduledValues(t);
    p.setTargetAtTime(0.4, t, 0.12);
    p.setTargetAtTime(1, t + b.duration + 0.5, 0.5);
    s.start(t);
  }
  // New cheering replaces the old one, so nothing builds up
  shoutOut(name, o, alongside = false) {
    if (this.venue === 'beach') o = { ...o, vol: (o.vol ?? 1) * 0.3 };
    const t = this.ctx?.currentTime || 0;
    if (!alongside) for (const r of this.callTurn || []) r.g.gain.setTargetAtTime(0, t, 0.25);
    const r = this.playSound(name, { ...o, people: true });
    this.callTurn = [...(alongside ? this.callTurn || [] : []), ...(r ? [r] : [])];
  }
  // level 0: applause, 1: cheering and applause, 2: the whole stadium goes wild
  cheer(detailTier = 0) {
    detailTier = Number(detailTier);
    if (detailTier < 1) return this.shoutOut('applause', { vol: 0.55 });
    this.shoutOut('cheering', { vol: detailTier > 1 ? 1.05 : 0.75, startAt: 0.05 });
    this.shoutOut('applause', { vol: detailTier > 1 ? 0.7 : 0.45, startAt: 0.35 }, true);
    if (detailTier > 1) this.shoutOut('cheering', { vol: 0.8, rate: 0.94, startAt: 2.6 }, true);
  }
  sad() {
    this.shoutOut('oh', { vol: 0.75 });
    this.shoutOut('applause', { vol: 0.22, startAt: 0.7, deep: 2600 }, true);
  }
  gasp() {
    const t = performance.now();
    if (t - (this.gaspedAt || 0) < 2600) return;
    this.gaspedAt = t;
    this.shoutOut('gasp', { vol: 0.75 }, true);
  }
  clapping(n = 6, spacing = 0.42) {
    for (let i = 0; i < n; i++)
      this.playSound('clap', {
        vol: 0.5 + (0.3 * i) / n,
        rate: 0.95 + Math.random() * 0.1,
        startAt: i * spacing,
        reverb: 0.25,
      });
  }
}
