// Ton: Der Fernseher spielt, was hinten im Raum passiert. Kommt etwas nach vorn, wandert es auf die Handys.
import { clamp, smooth } from './world.js';
import { bytes } from './bytes.js';
export class Ton {
  constructor(netz) { this.netz = netz; this.puffer = {}; this.liste = {}; this.aktiv = new Map(); this.schleifen = {}; this.nr = 1; this.sitze = () => []; }
  ende() { this.aus = true; this.sitze = () => []; this.ac?.close().catch(() => {}); this.ac = null; }
  async an() {
    if (this.ac) { this.ac.resume(); return } const ac = this.ac = new (window.AudioContext || webkitAudioContext)({ latencyHint: 'interactive' }); ac.resume();
    const k = ac.createDynamicsCompressor(); k.threshold.value = -12; k.ratio.value = 5; k.connect(ac.destination); this.m = ac.createGain(); this.m.connect(k); this.bett = ac.createGain(); this.bett.connect(this.m);
    await Promise.all(Object.entries(this.liste).map(async ([n, e]) => { try { this.puffer[n] = await ac.decodeAudioData(bytes(window.SPUKTOENE[n] || window.SPUKSCHLEIFEN[n])) } catch (x) { console.warn('Ton fehlt', n) } }));
    if (this.aus) return;
    for (const n of ['regen', 'wind', 'drone', 'streicher']) { if (!this.puffer[n]) continue; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = this.puffer[n]; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(this.bett); s.start(); this.schleifen[n] = g }
    this.fertig = true;
  }
  schleife(n, g, k = .4) { const s = this.schleifen[n]; if (s) s.gain.setTargetAtTime(g, this.ac.currentTime, k) }
  vorn(p) { return this.sitze().length ? smooth(1.2, 3.6, p.z) : 0 }
  handyAnteil(p, sitz) { return this.vorn(p) * Math.max(.12, 1 - Math.abs(p.x / 3.4 - sitz) * .62) }
  // ort: Vector3 oder lebendiges {p}. Lange Töne folgen der Figur.
  spiel(name, ort, laut = 1, o = {}) {
    const dauer = (this.liste[name] || [0, 1])[1] / (o.rate || 1), p = ort && ort.p ? ort.p : ort, nr = this.nr++, folgt = !!(ort && ort.p) && dauer > .7;
    const e = { nr, name, ort, laut, bis: performance.now() + dauer * 1000 + 300, folgt }; const wann = performance.now() + (o.vorlauf ?? (folgt ? 90 : 0));
    if (this.ac && this.puffer[name]) { const ac = this.ac, s = ac.createBufferSource(), g = ac.createGain(), pn = ac.createStereoPanner ? ac.createStereoPanner() : null; s.buffer = this.puffer[name]; s.playbackRate.value = o.rate || 1; g.gain.value = laut * (p ? 1 - this.vorn(p) * .93 : 1); s.connect(g); if (pn) { pn.pan.value = p ? clamp(p.x / 5, -1, 1) * .85 : 0; g.connect(pn); pn.connect(this.m) } else g.connect(this.m); s.start(ac.currentTime + (wann - performance.now()) / 1000); e.g = g; e.pn = pn; e.s = s }
    if (p) { const v = this.vorn(p); if (v > .02 || folgt) for (const s of this.sitze()) this.netz(s.id, ['a', name, +(laut * this.handyAnteil(p, s.sitz)).toFixed(3), wann, o.rate || 1, nr, false]) }
    if (folgt) this.aktiv.set(nr, e); return dauer;
  }
  // Das Handy des Gastgebers bleibt stumm, bei ihm kommt alles aus dem Fernseher
  handy(id, name, laut = 1, o = {}) { if (id === 'ich') return; this.netz(id, ['a', name, laut, performance.now() + (o.nach || 60), o.rate || 1, this.nr++, !!o.ohr]) }
  // Eine Stimme, die von Handy zu Handy wandert
  wandern(name, laut = .9) { const s = [...this.sitze()].sort((a, b) => a.sitz - b.sitz); if (!s.length) return this.spiel(name, null, laut * .8); const d = (this.liste[name] || [0, 2])[1]; if (s.length === 1) { this.handy(s[0].id, name, laut); return d } const nrs = s.map(x => { const nr = this.nr++; this.netz(x.id, ['a', name, 0, performance.now() + 120, 1, nr, false]); return [x.id, nr] }); const t0 = performance.now() + 120; const iv = setInterval(() => { const u = (performance.now() - t0) / (d * 1000) * (s.length - 1); nrs.forEach(([id, nr], i) => this.netz(id, ['g', [[nr, +(laut * clamp(1 - Math.abs(u - i) * 1.1)).toFixed(3)]]])); if (u > s.length) clearInterval(iv) }, 60); return d }
  tick(jetzt) { if (jetzt - (this.lt || 0) < 80) return; this.lt = jetzt; const pro = {}; for (const [k, e] of this.aktiv) { if (jetzt > e.bis) { this.aktiv.delete(k); continue } const p = e.ort.p; if (e.g) { e.g.gain.setTargetAtTime(e.laut * (1 - this.vorn(p) * .93), this.ac.currentTime, .06); if (e.pn) e.pn.pan.setTargetAtTime(clamp(p.x / 5, -1, 1) * .85, this.ac.currentTime, .06) } for (const s of this.sitze()) (pro[s.id] ||= []).push([k, +(e.laut * this.handyAnteil(p, s.sitz)).toFixed(3)]) } for (const id in pro) this.netz(id, ['g', pro[id]]) }
}
