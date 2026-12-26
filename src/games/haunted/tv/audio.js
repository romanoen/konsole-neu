// Sound: the TV plays what happens at the back of the room. When something comes closer it moves to the phones.
import { clamp, smooth } from './world.js';
import { decodeBase64, audioPack } from '@console/audio';
export class Tone {
  constructor(relay) {
    this.relay = relay;
    this.buffers = {};
    this.list = {};
    this.activeItem = new Map();
    this.loops = {};
    this.nr = 1;
    this.seats = () => [];
  }
  ending() {
    this.outlets = true;
    this.seats = () => [];
    this.ac?.close().catch(() => {});
    this.ac = null;
  }
  async isOn() {
    if (this.ac) {
      this.ac.resume();
      return;
    }
    const ac = (this.ac = new (window.AudioContext || webkitAudioContext)({ latencyHint: 'interactive' }));
    ac.resume();
    const k = ac.createDynamicsCompressor();
    k.threshold.value = -12;
    k.ratio.value = 5;
    k.connect(ac.destination);
    this.m = ac.createGain();
    this.m.connect(k);
    this.bed = ac.createGain();
    this.bed.connect(this.m);
    await Promise.all(
      Object.entries(this.list).map(async ([n, e]) => {
        try {
          this.buffers[n] = await ac.decodeAudioData(
            decodeBase64(audioPack('haunted', 'effects')[n] || audioPack('haunted', 'loops')[n]),
          );
        } catch (x) {
          console.warn('Missing sound', n);
        }
      }),
    );
    if (this.outlets) return;
    for (const n of ['rain', 'wind', 'drone', 'violins']) {
      if (!this.buffers[n]) continue;
      const s = ac.createBufferSource(),
        g = ac.createGain();
      s.buffer = this.buffers[n];
      s.loop = true;
      g.gain.value = 0;
      s.connect(g);
      g.connect(this.bed);
      s.start();
      this.loops[n] = g;
    }
    this.finished = true;
  }
  bowTie(n, g, k = 0.4) {
    const s = this.loops[n];
    if (s) s.gain.setTargetAtTime(g, this.ac.currentTime, k);
  }
  front(p) {
    return this.seats().length ? smooth(1.2, 3.6, p.z) : 0;
  }
  phoneShare(p, seat) {
    return this.front(p) * Math.max(0.12, 1 - Math.abs(p.x / 3.4 - seat) * 0.62);
  }
  // position: Vector3 or a living {p}. Long sounds follow the figure.
  playing(name, spotAt, volume = 1, o = {}) {
    const duration = (this.list[name] || [0, 1])[1] / (o.rate || 1),
      p = spotAt && spotAt.p ? spotAt.p : spotAt,
      nr = this.nr++,
      follows = !!(spotAt && spotAt.p) && duration > 0.7;
    const e = { nr, name, spotAt, volume, until: performance.now() + duration * 1000 + 300, follows };
    const whenAt = performance.now() + (o.leadIn ?? (follows ? 90 : 0));
    if (this.ac && this.buffers[name]) {
      const ac = this.ac,
        s = ac.createBufferSource(),
        g = ac.createGain(),
        pn = ac.createStereoPanner ? ac.createStereoPanner() : null;
      s.buffer = this.buffers[name];
      s.playbackRate.value = o.rate || 1;
      g.gain.value = volume * (p ? 1 - this.front(p) * 0.93 : 1);
      s.connect(g);
      if (pn) {
        pn.pan.value = p ? clamp(p.x / 5, -1, 1) * 0.85 : 0;
        g.connect(pn);
        pn.connect(this.m);
      } else g.connect(this.m);
      s.start(ac.currentTime + (whenAt - performance.now()) / 1000);
      e.g = g;
      e.pn = pn;
      e.s = s;
    }
    if (p) {
      const v = this.front(p);
      if (v > 0.02 || follows)
        for (const s of this.seats())
          this.relay(s.id, [
            'a',
            name,
            +(volume * this.phoneShare(p, s.seat)).toFixed(3),
            whenAt,
            o.rate || 1,
            nr,
            false,
          ]);
    }
    if (follows) this.activeItem.set(nr, e);
    return duration;
  }
  // The host's phone stays silent, for them everything comes from the TV
  phone(id, name, volume = 1, o = {}) {
    if (id === 'self') return;
    this.relay(id, ['a', name, volume, performance.now() + (o.towards || 60), o.rate || 1, this.nr++, !!o.ear]);
  }
  // A voice that wanders from phone to phone
  wander(name, volume = 0.9) {
    const s = [...this.seats()].sort((a, b) => a.seat - b.seat);
    if (!s.length) return this.playing(name, null, volume * 0.8);
    const d = (this.list[name] || [0, 2])[1];
    if (s.length === 1) {
      this.phone(s[0].id, name, volume);
      return d;
    }
    const nrs = s.map((x) => {
      const nr = this.nr++;
      this.relay(x.id, ['a', name, 0, performance.now() + 120, 1, nr, false]);
      return [x.id, nr];
    });
    const t0 = performance.now() + 120;
    const iv = setInterval(() => {
      const u = ((performance.now() - t0) / (d * 1000)) * (s.length - 1);
      nrs.forEach(([id, nr], i) =>
        this.relay(id, ['g', [[nr, +(volume * clamp(1 - Math.abs(u - i) * 1.1)).toFixed(3)]]]),
      );
      if (u > s.length) clearInterval(iv);
    }, 60);
    return d;
  }
  tick(current) {
    if (current - (this.lt || 0) < 80) return;
    this.lt = current;
    const pro = {};
    for (const [k, e] of this.activeItem) {
      if (current > e.until) {
        this.activeItem.delete(k);
        continue;
      }
      const p = e.spotAt.p;
      if (e.g) {
        e.g.gain.setTargetAtTime(e.volume * (1 - this.front(p) * 0.93), this.ac.currentTime, 0.06);
        if (e.pn) e.pn.pan.setTargetAtTime(clamp(p.x / 5, -1, 1) * 0.85, this.ac.currentTime, 0.06);
      }
      for (const s of this.seats()) (pro[s.id] ||= []).push([k, +(e.volume * this.phoneShare(p, s.seat)).toFixed(3)]);
    }
    for (const id in pro) this.relay(id, ['g', pro[id]]);
  }
}
