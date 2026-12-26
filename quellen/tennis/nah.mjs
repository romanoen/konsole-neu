// Treffer fuer den Lautsprecher des Handys: fertige WAV-Dateien nach Konsole/Web/spiele/tennis/nah/.
// iOS spielt sie als Systemton am Fernseher vorbei (Nahton in App.swift). Dort lassen sich weder Lautstaerke noch Hall einstellen, deshalb steckt hier alles in der Datei.
import { mkdirSync, rmSync } from 'node:fs';
import { lies, schreib as datei, schnell, filter } from './wav.mjs';
const aus = new URL('../../Konsole/Web/spiele/tennis/nah/', import.meta.url), schreib = (n, x, laut) => datei(new URL(n + '.wav', aus), x, laut);

rmSync(aus, { recursive: true, force: true }); mkdirSync(aus, { recursive: true });
for (let i = 1; i <= 6; i++) { const x = lies('schlag' + i); schreib('leicht' + i, x, 0.55); schreib('mittel' + i, x, 0.8); }
for (let i = 1; i <= 3; i++) {
  const x = lies('hart' + i); schreib('fest' + i, schnell(x, 0.98), 0.97); schreib('rahmen' + i, filter(schnell(lies('schlag' + i), 1.32), 'tief', 1300), 0.6);
  schreib('feuer' + i, lies('bam' + i), 0.99);      // Smash und Feuerball: nur das harte Bam, kein Zischen dahinter
}
