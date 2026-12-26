// Video walls and floodlights.
import { t } from '@console/i18n';
import { LIGHTWEIGHT } from '../light.js';
import { C, V, at, box, canvasTexture, far, glowTex, mapMat, merge, paint } from './base.js';
import { GRASS, show } from './court.js';
import { board } from './led.js';
import { boardTex } from './scoreboard.js';

/* ---------- Video walls and floodlights ---------- */
export const feed = new THREE.WebGLRenderTarget(LIGHTWEIGHT ? 256 : 384, LIGHTWEIGHT ? 144 : 216, { samples: 0 }),
  tvPage = new THREE.PerspectiveCamera(34, 16 / 9, 1, 90);
feed.texture.colorSpace = THREE.NoColorSpace;
tvPage.position.set(4.5, 8.5, 27);
tvPage.lookAt(0, 0.3, -1.5);
export const extras = [],
  TVBG = C(GRASS).multiplyScalar(0.8);
{
  const parts = [],
    dots = canvasTexture(16, 64, (g) => {
      g.fillStyle = '#0b3040';
      g.fillRect(0, 0, 16, 64);
      g.fillStyle = '#7ff4f2';
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 2; x++) {
          g.beginPath();
          g.arc(4 + x * 8, 4 + y * 8, 2.7, 0, 7);
          g.fill();
        }
    });
  dots.wrapT = THREE.RepeatWrapping;
  dots.repeat.set(1, 2.5);
  const screen = new THREE.MeshBasicMaterial({ map: feed.texture }),
    dm = new THREE.MeshBasicMaterial({ map: dots });
  for (const s of [-1, 1]) {
    const m = at(s * 14.4, 11.1, -23.6, 0.1, -s * 0.5),
      put = (mesh, x, y, z) => {
        mesh.applyMatrix4(m.clone().multiply(at(x, y, z)));
        far(mesh);
      };
    put(new THREE.Mesh(new THREE.PlaneGeometry(7.6, 4.3), screen), 0, 0, 0.2);
    for (const k of [-1, 1]) put(new THREE.Mesh(new THREE.PlaneGeometry(0.62, 4.3), dm), k * 4.32, 0, 0.21);
    parts.push(
      { geo: box(9.7, 4.75, 0.35), color: 0x0d1722, m },
      { geo: box(0.25, 3.5, 0.25), color: 0x4a5f73, m: m.clone().multiply(at(-3, 3.6, -0.2)) },
      { geo: box(0.25, 3.5, 0.25), color: 0x4a5f73, m: m.clone().multiply(at(3, 3.6, -0.2)) },
    );
  }
  // Big curved panel in the middle: the score, or the shout on big shots
  {
    const g = new THREE.PlaneGeometry(17.5, 4.4, 20, 1),
      q = g.attributes.position;
    for (let i = 0; i < q.count; i++) q.setZ(i, q.getX(i) ** 2 * 0.012);
    const m = at(0, 11.2, -26.2, 0.1);
    const e = new THREE.Mesh(g, mapMat(boardTex));
    e.applyMatrix4(m);
    far(e);
    const k = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x0b1330 }));
    k.applyMatrix4(m.clone().multiply(at(0, 0, -0.12, 0, 0, 0, 1.025, 1.08, 1)));
    far(k);
    for (const x of [-6, 0, 6])
      parts.push({ geo: box(0.25, 3.5, 0.25), color: 0x4a5f73, m: m.clone().multiply(at(x, 3.6, -0.3)) });
  }
  // Groups of floodlights under the roof with cones of light
  const beam = [],
    buffer2 = [],
    tileNo = [],
    lamps = [];
  let bn = 0;
  for (const [x, y, z, tx, tz] of [
    [-13.6, 13.3, -12.5, -4, -4],
    [0, 13.0, -20.2, 0, -8],
    [13.6, 13.3, -12.5, 4, -4],
    [-14.4, 13.4, 1, -4, 5],
    [14.4, 13.4, 1, 4, 5],
  ]) {
    const ry = Math.atan2(tx - x, tz - z);
    parts.push(
      { geo: box(3.2, 0.12, 0.12), color: 0x1c2a38, m: at(x, y + 0.35, z, 0, ry) },
      { geo: box(3.2, 0.12, 0.12), color: 0x1c2a38, m: at(x, y + 0.75, z, 0, ry) },
    );
    for (let i = -1; i <= 1; i++) {
      const p = V(i * 1.15, 0, 0).applyMatrix4(at(x, y, z, 0, ry));
      parts.push({
        geo: new THREE.CylinderGeometry(0.24, 0.17, 0.5, 12),
        color: 0x18222d,
        m: at(p.x, p.y + 0.1, p.z, 0.5, ry),
      });
      lamps.push(p);
      const dir = V(tx + i * 1.6, 0, tz)
          .sub(p)
          .normalize(),
        side = V()
          .crossVectors(dir, V(0, 0, 1))
          .normalize(),
        e = p.clone().addScaledVector(dir, 12);
      const q = [
        [p, -0.18, 0, 0],
        [p, 0.18, 1, 0],
        [e, -2.1, 0, 1],
        [p, 0.18, 1, 0],
        [e, 2.1, 1, 1],
        [e, -2.1, 0, 1],
      ];
      for (const [o, w, a, b] of q) {
        beam.push(o.x + side.x * w, o.y + side.y * w, o.z + side.z * w);
        buffer2.push(a, b);
        tileNo.push(bn);
      }
      bn++;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(beam, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(buffer2, 2));
  g.setAttribute('nr', new THREE.Float32BufferAttribute(tileNo, 1));
  extras.push(
    far(
      new THREE.Mesh(
        g,
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          uniforms: show,
          vertexShader:
            'attribute float nr; uniform float t, isOn; uniform vec3 tint; varying vec2 u; varying vec3 c; void main(){ u = uv; c = mix(vec3(0.62, 0.82, 1.0), mod(nr, 2.0) < 0.5 ? tint : vec3(1.0), isOn * 0.85) * (1.0 + isOn * 0.7); vec3 p = position; p.x += uv.y * sin(t * 1.4 + nr * 1.9) * 6.0 * isOn; p.z += uv.y * cos(t * 1.1 + nr * 2.7) * 4.0 * isOn; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
          fragmentShader:
            'varying vec2 u; varying vec3 c; void main(){ float w = 1.0 - abs(u.x - 0.5) * 2.0; gl_FragColor = vec4(c * smoothstep(0.0, 0.8, w) * pow(1.0 - u.y, 1.4) * 0.40, 1.0); }',
        }),
      ),
    ),
  );
  const lg = new THREE.BufferGeometry().setFromPoints(lamps);
  extras.push(
    far(
      new THREE.Points(
        lg,
        new THREE.PointsMaterial({
          map: glowTex,
          color: 0xeafcff,
          size: 4.4,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      ),
    ),
  );
  far(new THREE.Mesh(merge(parts), paint));
}
board(t('board.serve'));
