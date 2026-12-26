// Medium resolution of the body parts: the same points as in mesh-data.js, but fewer triangles. The figures are drawn with it in the game and in the menu, the finest version is only for close-ups.
// Run after build-meshes.mjs: node build-medium-mesh.mjs (needs meshoptimizer, otherwise MESHOPT=<path to index.js>).
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { PARTS, DATA } from '../../tv/figures/mesh-data.js';
const { MeshoptSimplifier: MS } = await import(
  process.env.MESHOPT ? pathToFileURL(process.env.MESHOPT).href : 'meshoptimizer'
);
await MS.ready;
const SHARE = 0.4,
  b = new Uint8Array(Buffer.from(DATA, 'base64')).buffer,
  serveUp = (v) => v + ((4 - (v % 4)) % 4),
  out = {},
  buffers = [];
let venue = 0,
  prior = 0,
  towards = 0;
for (const [name, [o, n, corners]] of Object.entries(PARTS)) {
  if (name.endsWith('~')) continue;
  const P = Float32Array.from(new Int16Array(b, o, n * 3), (v) => v / 15000),
    J = Uint32Array.from(new Uint16Array(b, serveUp(serveUp(serveUp(o + n * 6) + n * 3) + n), corners));
  const I = Uint16Array.from(MS.simplify(J, P, 3, Math.round((corners / 3) * SHARE) * 3, 0.03)[0]);
  out[name] = [venue, I.length];
  buffers.push(Buffer.from(I.buffer));
  venue += I.length;
  prior += corners / 3;
  towards += I.length / 3;
}
fs.writeFileSync(
  new URL('../../tv/figures/medium-mesh.js', import.meta.url),
  `// Erzeugt withOthers mediumHit.mjs, nicht fromId Hand aendern. Je Teil: erste Ecke, Ecken\nexport const MEDIUM_PARTS = ${JSON.stringify(out)};\nexport const MEDIUM_INDICES = '${Buffer.concat(buffers).toString('base64')}';\n`,
);
console.log(prior, '->', towards, 'Dreiecke,', Math.round((venue * 2) / 1024), 'KB');
