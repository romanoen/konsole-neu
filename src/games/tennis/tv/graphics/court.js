// The court in the stadium.
import { t } from '@console/i18n';
import { LIGHTWEIGHT } from '../light.js';
import { C, FONT, at, canvasTexture, mapMat, merge, stadium } from './base.js';
import { time } from './sky.js';

/* ---------- Court ---------- */
// The floor shines: it lies slightly transparent above an upside-down copy of the figures, the boards and the LED panels.
// The flatter the view, the stronger the mirror. Plus dull reflections of the floodlights and moving spots during the show.
export const show = { t: time, isOn: { value: 0 }, tint: { value: C(0x4a90ff) } }; // Light show: 0 normal floodlight, 1 the cones wander
function shine(m) {
  m.transparent = true;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { time, isOn: show.isOn, spot: show.tint });
    s.vertexShader =
      'varying vec3 venue;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n venue = (modelMatrix * vec4(position, 1.0)).xyz;',
      );
    s.fragmentShader =
      'varying vec3 venue; uniform float time, isOn; uniform vec3 spot;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `vec3 r = normalize(venue - cameraPosition); float grazing = 1.0 + r.y; r.y = -r.y; float gl = 0.0;
      gl += pow(max(dot(r, normalize(vec3(-13.6, 13.3, -12.5) - venue)), 0.0), 34.0); gl += pow(max(dot(r, normalize(vec3(0.0, 13.0, -20.2) - venue)), 0.0), 34.0); gl += pow(max(dot(r, normalize(vec3(13.6, 13.3, -12.5) - venue)), 0.0), 34.0);
      outgoingLight += vec3(0.55, 0.78, 1.0) * gl * 0.34;
      if (isOn > 0.01) for (int i = 0; i < 4; i++) { float k = float(i), w = time * (0.7 + 0.13 * k) + k * 1.7; vec2 q = venue.xz - vec2(sin(w) * 5.5, cos(w * 0.83 + k) * 10.0 - 1.0); outgoingLight += (i < 2 ? spot : vec3(0.9)) * exp(-dot(q, q) * 0.22) * isOn * 0.55; }
      diffuseColor.a = mix(0.93, 0.60, smoothstep(0.55, 1.0, grazing));\n #include <opaque_fragment>`,
      );
  };
}
const W = 34;
const D = 52;
const COURT = '#1a78f2';
export const GRASS = '#2b2a86'; // Hard court: bright blue, deep violet outside
{
  const lineBoxes = [];
  for (const s of [-1, 1])
    lineBoxes.push(
      [0.1, 23.87, s * 5.485, 0],
      [0.09, 23.8, s * 4.115, 0],
      [11.07, 0.13, 0, s * 11.885],
      [8.23, 0.09, 0, s * 6.4],
      [0.09, 0.32, 0, s * 11.7],
    );
  lineBoxes.push([0.09, 12.8, 0, 0]);
  const map = canvasTexture(1024, 1566, (g, w, h) => {
    const X = (x) => (x / W + 0.5) * w,
      Z = (z) => (z / D + 0.5) * h,
      u = w / W;
    g.fillStyle = GRASS;
    g.fillRect(0, 0, w, h);
    // Artwork beyond the court: slanted stripes, a big emblem and lettering behind the baselines
    g.save();
    g.globalAlpha = 0.55;
    for (const [x, b2, f] of [
      [-15, 2.2, '#3a35a8'],
      [-11.6, 0.7, '#4a45c8'],
      [8.4, 2.2, '#3a35a8'],
      [12.4, 0.7, '#4a45c8'],
    ])
      for (const k of [-1, 1]) {
        g.fillStyle = f;
        g.beginPath();
        g.moveTo(X(x), k < 0 ? 0 : h);
        g.lineTo(X(x + b2), k < 0 ? 0 : h);
        g.lineTo(X(x + b2 + 6), Z(0));
        g.lineTo(X(x + 6), Z(0));
        g.fill();
      }
    g.restore();
    for (const k of [-1, 1]) {
      g.save();
      g.translate(X(0), Z(k * 15.4));
      if (k < 0) g.scale(1, 1);
      g.fillStyle = 'rgba(150,160,255,.30)';
      g.font = `italic 900 ${2.9 * u}px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(t('board.play'), 0, 0, 15 * u);
      g.restore();
    }
    g.fillStyle = '#171a55';
    g.fillRect(X(-5.485) - 0.22 * u, Z(-11.885) - 0.22 * u, 11.41 * u, 24.21 * u);
    g.fillStyle = COURT;
    g.fillRect(X(-5.485), Z(-11.885), 10.97 * u, 23.77 * u);
    // Hard court: fine grain, worn spots behind the baseline, ball marks
    const grain = g.getImageData(0, 0, w, h),
      q = grain.data;
    for (let i = 0; i < q.length; i += 4) {
      const n = (Math.random() - 0.5) * 15;
      q[i] += n;
      q[i + 1] += n;
      q[i + 2] += n;
    }
    g.putImageData(grain, 0, 0);
    const blob = (x, z, rx, rz, tint) => {
      g.save();
      g.translate(X(x), Z(z));
      g.scale(rx * u, rz * u);
      const k = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      k.addColorStop(0, tint);
      k.addColorStop(1, tint.replace(/[\d.]+\)$/, '0)'));
      g.fillStyle = k;
      g.fillRect(-1, -1, 2, 2);
      g.restore();
    };
    for (const s of [-1, 1]) {
      blob(0, s * 12.2, 3.4, 1.0, 'rgba(210,228,255,.15)');
      blob(-1.5, s * 11.6, 1.6, 0.7, 'rgba(210,228,255,.1)');
    }
    for (let i = 0; i < 130; i++) {
      const x = (Math.random() - 0.5) * 9,
        z = (Math.random() - 0.5) * 23;
      g.save();
      g.translate(X(x), Z(z));
      g.rotate((Math.random() - 0.5) * 0.7);
      g.fillStyle = `rgba(225,238,255,${0.05 + Math.random() * 0.1})`;
      g.beginPath();
      g.ellipse(0, 0, 1.6, 3.2, 0, 0, 7);
      g.fill();
      g.restore();
    }
    // Floodlight: four cones of light, evening falls towards the edge
    for (const [x, z] of [
      [-3.6, -6],
      [3.6, -6],
      [-3.6, 6],
      [3.6, 6],
    ])
      blob(x, z, 8, 9, 'rgba(200,225,255,.17)');
    blob(0, 2, 8, 12, 'rgba(255,250,230,.1)');
    const rand = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    rand.addColorStop(0.45, 'rgba(3,10,38,0)');
    rand.addColorStop(0.75, 'rgba(3,10,38,.42)');
    rand.addColorStop(1, 'rgba(3,10,38,.8)');
    g.save();
    g.translate(X(0), Z(0));
    g.scale(19 * u, 27 * u);
    g.fillStyle = rand;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
    // The boards are mirrored in the floor, their shadow lies in front
    for (const s of [-1, 1]) {
      const b = g.createLinearGradient(X(s * 13.4), 0, X(s * 10.2), 0);
      b.addColorStop(0, 'rgba(70,200,255,.34)');
      b.addColorStop(1, 'rgba(70,200,255,0)');
      g.fillStyle = b;
      g.fillRect(Math.min(X(s * 13.4), X(s * 10.2)), Z(-19.6), 3.2 * u, h);
    }
    const v = g.createLinearGradient(0, Z(-19.6), 0, Z(-15.5));
    v.addColorStop(0, 'rgba(70,200,255,.36)');
    v.addColorStop(1, 'rgba(70,200,255,0)');
    g.fillStyle = v;
    g.fillRect(X(-13.4), Z(-19.6), 26.8 * u, 4.1 * u);
    // Soft glow along the lines
    g.save();
    g.shadowColor = 'rgba(190,225,255,.8)';
    g.shadowBlur = 9;
    g.fillStyle = 'rgba(235,245,255,.5)';
    for (const [a, b, x, z] of lineBoxes) g.fillRect(X(x - a / 2), Z(z - b / 2), a * u, b * u);
    g.restore();
  });
  const floor = mapMat(map);
  if (!LIGHTWEIGHT) shine(floor);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floor);
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = -4;
  stadium.add(m);
  stadium.add(
    new THREE.Mesh(
      merge(
        lineBoxes.map(([a, b, x, z]) => ({
          geo: new THREE.PlaneGeometry(a, b),
          color: 0xffffff,
          m: at(x, 0.012, z, -Math.PI / 2),
        })),
      ),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    ),
  );
}
