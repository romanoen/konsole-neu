// Macht aus einer Aufnahme alle Schlaege: audio/roh/treffer.wav -> audio/schlag1-6 (normal), hart1-3 (fest) und bam1-3 (Smash, Aufschlag-Rakete).
// Jede Variante ist derselbe Treffer mit etwas anderer Tonhoehe, Klangfarbe und anderem Nachklang, so wie kein Schlag genau dem naechsten gleicht.
import { R, lies, schreib, schnell, regler } from './wav.mjs';
const roh = lies('roh/treffer');
// hoehe: Tonhoehe, bauch: dB bei 420 Hz, tief/hell: dB unten und oben, nach: Nachklang (1 wie aufgenommen), druck: wie stark Spitzen gestaucht werden, das macht voller und lauter
const SCHLAEGE = {
  schlag1: { hoehe: 1, bauch: 0, tief: 0, hell: 0, nach: 1, druck: 2.6 },
  schlag2: { hoehe: 0.965, bauch: 1.5, tief: 1, hell: -1.5, nach: 1.25, druck: 2.7 },
  schlag3: { hoehe: 1.04, bauch: -1, tief: 0, hell: 1, nach: 0.8, druck: 2.6 },
  schlag4: { hoehe: 0.985, bauch: 2, tief: -1, hell: 1.5, nach: 1.1, druck: 2.5 },
  schlag5: { hoehe: 1.02, bauch: 1, tief: 1.5, hell: -2.5, nach: 1.4, druck: 2.7 },
  schlag6: { hoehe: 0.945, bauch: 0, tief: 1, hell: 0.5, nach: 0.9, druck: 2.6 },
  hart1: { hoehe: 0.91, bauch: 2, tief: 4, hell: 0, nach: 1.5, druck: 2.8 },
  hart2: { hoehe: 0.88, bauch: 3, tief: 4.5, hell: 1, nach: 1.3, druck: 3 },
  hart3: { hoehe: 0.935, bauch: 2.5, tief: 5, hell: -1, nach: 1.7, druck: 2.8 },
};
for (const [n, k] of Object.entries(SCHLAEGE)) {
  let x = schnell(roh, k.hoehe).map((v, i) => { const t = i / R - 0.014; return t < 0 ? v : v * (1 + (k.nach - 1) * Math.min(1, t / 0.01)); });      // die ersten 14 ms sind der Anschlag, danach klingt es nach
  x = regler(regler(regler(x, 'glocke', 420, k.bauch, 0.9), 'tief', 260, k.tief), 'hoch', 2600, k.hell);
  const spitze = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0); x = x.map((v) => Math.tanh(v / spitze * k.druck));
  schreib(new URL(`audio/${n}.wav`, import.meta.url), x.subarray(0, Math.round(R * 0.25)), 0.94);
}
// Das Bam: derselbe Treffer, aber trocken und brutal. Vorn ein harter Knall, darunter ein kurzer Stoss in der Lage, die auch ein Handy noch abstrahlt, hinten schnell Ruhe.
let saat = 11; const rausch = () => (saat = (saat * 16807) % 2147483647) / 1073741823.5 - 1;
for (const [n, hoehe, stoss] of [['bam1', 0.86, 1], ['bam2', 0.83, 0.94], ['bam3', 0.89, 1.05]]) {
  let x = regler(regler(schnell(roh, hoehe), 'glocke', 340, 5, 0.8), 'hoch', 3000, 3); const spitze = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0), an = x.findIndex((v) => Math.abs(v) > spitze * 0.25), L = Math.round(R * 0.24); let ph = 0;
  x = Float64Array.from({ length: L }, (_, i) => { const t = (i - Math.max(0, an - 40)) / R, h = (x[i] || 0) / spitze; if (t < 0) return h * 0.5; ph += 2 * Math.PI * stoss * (150 + 330 * Math.exp(-t / 0.014)) / R;
    return Math.tanh((h * 1.5 * Math.exp(-t / 0.09) + Math.sin(ph) * 1.15 * Math.min(1, t / 0.0008) * Math.exp(-t / 0.045) + rausch() * 0.9 * Math.exp(-t / 0.0035)) * 2.6); });
  schreib(new URL(`audio/${n}.wav`, import.meta.url), x, 0.97);
}
