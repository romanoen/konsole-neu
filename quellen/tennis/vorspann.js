// Vorspann beim Oeffnen: dunkles Stadion, vier Flutlichter springen an, die Kamera fliegt herunter, ein brennender Ball knallt gegen die Linse.
// Genau dann kommen Titel und Musik. Danach steht die Kamera schon da, wo das Menue sie haben will.
// Die Zeit laeuft nur mit gezeigten Bildern weiter. Ruckelt es beim Laden, geht deshalb nichts verloren, und Ton und Bild bleiben zusammen.
import { ball, bounceMark, burst, camera, clamp, dust, impact, lerp, lichterMeer, setTrail, speedLines, verdunkle } from './grafik.js';
const THREE = window.THREE, V = (x, y, z) => new THREE.Vector3(x, y, z);
const LICHT = [0.7, 1.05, 1.4, 1.75], BALL = 2.2, AUF = 2.62, KNALL = 3.0, ENDE = 5.3;
const VON = V(-15, 7.5, 2.4), BODEN = V(-3.4, 0.13, 1.1), weich = (k) => k * k * k * (k * (k * 6 - 15) + 10);
const ort = V(), blick = V();

export class Vorspann {
  // ruhig: Wer am Geraet Bewegung reduziert, bekommt nur Licht und Titel
  // strand: heller Tag statt Flutlicht, die Kamera kommt vom Meer
  constructor({ $, sounds, haptik, titel, fertig, ruhig, strand }) { Object.assign(this, { $, sounds, haptik, titel, fertig, ruhig, strand, t: 0, bilder: 0, licht: strand ? LICHT.length : 0, ball: false }); $('vor').hidden = false; if (!strand) lichterMeer(true); }
  get dunkel() { return !this.strand && this.t < LICHT[2]; }
  get musik() { return this.t >= KNALL; }
  // Steht nach der Menuekamera: `camera` zeigt schon auf das Ziel, hier wird sie dorthin geflogen
  bild(dt) {
    if (this.bilder++ < 4) dt = 0;      // die ersten Bilder dauern, bis alles auf der Grafikkarte liegt
    const vor = this.t, t = this.t += dt, jetzt = (z) => vor < z && t >= z;
    while (this.licht < LICHT.length && t >= LICHT[this.licht]) { this.sounds.licht(this.licht); this.haptik('dumpf'); this.licht++; }
    // Jeder Mast flackert beim Anspringen einmal kurz
    if (!this.strand) { const an = this.licht, seit = an ? t - LICHT[an - 1] : 9; verdunkle([1.06, 0.88, 0.62, 0.32, 0][an] + (seit > 0.05 && seit < 0.1 ? 0.22 : 0)); }
    if (!this.ruhig) { this.flug(t); this.wurf(t, jetzt); }
    if (jetzt(KNALL)) this.knall();
    if (jetzt(ENDE - 0.45)) this.$('vor').classList.add('weg');
    if (t >= ENDE) this.ende();
  }
  flug(t) {
    const e = weich(clamp((t - 0.15) / (KNALL + 0.35), 0, 1)), p = camera.position, w1 = Math.atan2(p.x, p.z), r1 = Math.hypot(p.x, p.z), S = this.strand, w = lerp(S ? -0.42 : -0.75, w1, e), r = lerp(S ? 27 : 18.5, r1, e), y = lerp(S ? 6.2 : 9.2, p.y, e), stoss = t > KNALL ? Math.exp(-(t - KNALL) * 9) * 0.16 : 0;
    p.set(Math.sin(w) * r + Math.sin(t * 71) * stoss, y + Math.sin(t * 83) * stoss, Math.cos(w) * r); blick.set(0, lerp(S ? 4.4 : 3.4, 1.32, e), lerp(S ? -14 : -3, 0, e)); camera.lookAt(blick); camera.rotateZ(0.09 * Math.sin(e * Math.PI)); camera.fov = lerp(60, camera.fov, e); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  }
  wurf(t, jetzt) {
    if (jetzt(BALL)) { ball.position.copy(VON); setTrail('fire', 1.3); this.sounds.anlauf(KNALL - BALL); }
    if (jetzt(AUF)) { this.sounds.bounce(); bounceMark(BODEN, 0xffc83a, true); dust(BODEN, 6); burst(BODEN, 14, 0xffb52a); }
    this.ball = t >= BALL && t < KNALL; if (!this.ball) return;
    if (t < AUF) { const k = (t - BALL) / (AUF - BALL); ball.position.lerpVectors(VON, BODEN, k); ball.position.y = lerp(VON.y, BODEN.y, k * k); return; }
    const k = (t - AUF) / (KNALL - AUF); camera.getWorldDirection(ort).multiplyScalar(0.62).add(camera.position); ball.position.lerpVectors(BODEN, ort, k); ball.position.y += Math.sin(k * Math.PI) * 0.7; if (k > 0.35) speedLines(0.8);
  }
  knall() {
    this.ball = false; this.sounds.titel(); this.haptik('schmetter'); this.titel(); const v = this.$('vor'); v.classList.add('an');
    if (!this.ruhig) { camera.getWorldDirection(ort).multiplyScalar(4).add(camera.position); impact(ort, 1, 0xffa03a); }
  }
  ende() { if (this.vorbei) return; this.vorbei = true; this.ball = false; lichterMeer(false); const v = this.$('vor'); v.classList.add('weg'); setTimeout(() => { v.hidden = true; }, 450); this.fertig(); }
}
