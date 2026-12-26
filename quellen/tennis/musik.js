// Musik im Vorspann, im Menue, zwischen den Spielen und nach dem Match. Waehrend der Ballwechsel ist sie aus.
// Der Fernseher sagt mehrmals pro Sekunde, wie laut sie sein soll (`musik` in spiel.js). Hoert er damit auf (Pause), wird es still.
// Jede Datei in musik/ ist eine taktgenaue Schleife mit 0,25 s Vorlauf davor und danach, damit das Springen nicht zu hoeren ist.
const VOR = 0.25, LAUT = 0.5;      // LAUT: Anteil bei vollem Pegel, damit Jubel und Schlaege darueber Platz haben
export const STUECKE = { disco: { name: 'Disco', laenge: 66.54546 }, house: { name: 'House', laenge: 45 }, party: { name: 'Party', laenge: 46.82927 }, stadion: { name: 'Stadion', laenge: 85.81819 } };
const FEST = 'house';      // vom Nutzer vorerst festgelegt. Die anderen liegen in musik/, bauen.sh packt nur dieses ein.

export class Musik {
  constructor(sounds) { this.sounds = sounds; this.puffer = {}; this.soll = [0, 1]; this.wahl = FEST; this.lade(this.wahl); }
  // Geladen wird nur das gewaehlte Stueck: Ausgepackt braucht jedes 15 bis 30 MB Speicher
  lade(id) {
    if (!STUECKE[id]) return Promise.resolve();
    return this.puffer[id] ||= new Promise((ok, nein) => { if (window.TENNISMUSIK?.[id]) return ok(); const s = document.createElement('script'); s.src = `spiele/tennis/musik-${id}.js`; s.onload = ok; s.onerror = nein; document.head.append(s); })
      .then(() => { const z = atob(window.TENNISMUSIK[id]), a = Uint8Array.from(z, (c) => c.charCodeAt(0)); return this.sounds.ctx.decodeAudioData(a.buffer); })
      .then((b) => { if (this.wahl === id) { this.bereit = { id, b }; if (this.soll[0] > 0 && !this.laeuft) this.spiele(true); } }).catch(() => { delete this.puffer[id]; });
  }
  // pegel 0..1, hell 0..1 (0 klingt wie durch eine Wand), neu: von vorn auf der Eins, dauer: so lange dauert der Uebergang in s
  setze(pegel, hell = 1, neu = false, dauer = 0.5) {
    pegel *= LAUT; this.soll = [pegel, hell]; clearTimeout(this.still); if (pegel > 0) this.still = setTimeout(() => this.stopp(0.4), 1500);
    if (neu && pegel > 0) { this.stopp(0.03); return this.spiele(true); }
    if (!this.laeuft) { if (pegel > 0) this.spiele(false); return; }
    if (pegel <= 0) return this.stopp(dauer);
    const { g, f } = this.laeuft, t = this.sounds.ctx.currentTime; g.gain.setTargetAtTime(pegel, t, dauer / 3); f.frequency.setTargetAtTime(this.grenze(hell), t, dauer / 3);
  }
  grenze(hell) { return 420 * (19000 / 420) ** hell; }
  spiele(neu) {
    const c = this.sounds.ctx; if (!this.bereit || !c || c.state === 'closed') return; const { id, b } = this.bereit, L = STUECKE[id].laenge, [pegel, hell] = this.soll, t = c.currentTime + 0.01, ab = neu ? 0 : this.stelle || 0;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.loop = true; s.loopStart = VOR; s.loopEnd = VOR + L; f.type = 'lowpass'; f.Q.value = 0.5; f.frequency.value = this.grenze(hell);
    g.gain.setValueAtTime(neu ? pegel : 0, t); if (!neu) g.gain.setTargetAtTime(pegel, t, 0.25); s.connect(f).connect(g).connect(this.sounds.aus.ziel); s.start(t, VOR + ab); this.laeuft = { s, g, f, t: t - ab, L };
  }
  // Ausblenden und merken, wo es war. Danach geht es dort weiter, ausser jemand will von vorn.
  stopp(dauer) {
    const l = this.laeuft; if (!l) return; this.laeuft = null; const t = this.sounds.ctx.currentTime; this.stelle = (t - l.t) % l.L; l.g.gain.cancelScheduledValues(t); l.g.gain.setTargetAtTime(0, t, dauer / 3); l.s.stop(t + dauer * 1.6 + 0.02);
  }
}
