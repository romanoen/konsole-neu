// The net, it bulges when it is hit.
import { at, box, canvasTexture, emblem, merge, paint, scene, stadium } from './base.js';

/* ---------- Net ---------- */
export const netU = { hitX: { value: 0 }, bulge: { value: 0 } };
{
  const tex = canvasTexture(64, 64, (g) => {
    g.strokeStyle = 'rgba(12,54,84,.95)';
    g.lineWidth = 7;
    g.strokeRect(0, 0, 64, 64);
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(92, 7);
  const bulge = (m) => {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, netU);
      s.vertexShader =
        'uniform float hitX, bulge;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n float q = (modelMatrix * vec4(position, 1.0)).x - hitX; transformed.z -= bulge * exp(-q * q * 0.8) * (0.5 - position.y) * 1.2;',
        );
    };
    return m;
  };
  const net = new THREE.Mesh(
    new THREE.PlaneGeometry(12.8, 0.96, 60, 4),
    bulge(new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false })),
  );
  net.position.y = 0.48;
  scene.add(net);
  const logo = canvasTexture(128, 128, (g) => emblem(g, 64, 64, 58, 'rgba(235,255,255,.72)', 'rgba(20,130,150,.9)'));
  for (const x of [-5.7, 5.7]) {
    const l = new THREE.Mesh(
      new THREE.PlaneGeometry(0.74, 0.74, 6, 4),
      bulge(new THREE.MeshBasicMaterial({ map: logo, transparent: true, side: THREE.DoubleSide, depthWrite: false })),
    );
    l.position.set(x, 0.47, 0.01);
    scene.add(l);
  }
  scene.add(
    new THREE.Mesh(
      merge([
        { geo: box(12.8, 0.09, 0.05), color: 0xffffff, m: at(0, 0.965, 0) },
        { geo: box(0.07, 0.96, 0.03), color: 0xffffff, m: at(0, 0.48, 0) },
        { geo: box(12.8, 0.05, 0.04), color: 0x123c66, m: at(0, 0.03, 0) },
      ]),
      paint,
    ),
  );
  stadium.add(
    new THREE.Mesh(
      merge([
        ...[-1, 1].flatMap((s) => [
          { geo: box(0.16, 1.14, 0.16), color: 0x1d4fb8, m: at(s * 6.46, 0.57, 0) },
          { geo: box(0.2, 0.05, 0.2), color: 0xbfeff2, m: at(s * 6.46, 1.16, 0) },
        ]),
      ]),
      paint,
    ),
  );
}
export function netHit(x) {
  netU.hitX.value = x;
  netU.bulge.value = 0.5;
}
