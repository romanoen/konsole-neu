// Mittlere Feinheit der Koerperteile: dieselben Punkte wie in daten.js, aber weniger Dreiecke. Damit werden die Figuren im Spiel und im Menue gezeichnet, ganz fein nur in Nahaufnahmen.
// Aufruf nach formen.mjs: node mittel.mjs (braucht meshoptimizer, sonst MESHOPT=<Pfad zu index.js>).
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { TEILE, DATEN } from './daten.js';
const { MeshoptSimplifier: MS } = await import(process.env.MESHOPT ? pathToFileURL(process.env.MESHOPT).href : 'meshoptimizer'); await MS.ready;
const ANTEIL = 0.4, b = new Uint8Array(Buffer.from(DATEN, 'base64')).buffer, auf = (v) => v + (4 - v % 4) % 4, aus = {}, puffer = []; let ort = 0, vor = 0, nach = 0;
for (const [name, [o, n, ecken]] of Object.entries(TEILE)) {
  if (name.endsWith('~')) continue;
  const P = Float32Array.from(new Int16Array(b, o, n * 3), (v) => v / 15000), J = Uint32Array.from(new Uint16Array(b, auf(auf(auf(o + n * 6) + n * 3) + n), ecken));
  const I = Uint16Array.from(MS.simplify(J, P, 3, Math.round(ecken / 3 * ANTEIL) * 3, 0.03)[0]); aus[name] = [ort, I.length]; puffer.push(Buffer.from(I.buffer)); ort += I.length; vor += ecken / 3; nach += I.length / 3;
}
fs.writeFileSync(new URL('./mittel.js', import.meta.url), `// Erzeugt mit mittel.mjs, nicht von Hand aendern. Je Teil: erste Ecke, Ecken\nexport const MITTEL = ${JSON.stringify(aus)};\nexport const ECKEN = '${Buffer.concat(puffer).toString('base64')}';\n`);
console.log(vor, '->', nach, 'Dreiecke,', Math.round(ort * 2 / 1024), 'KB');
