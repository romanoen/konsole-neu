// Renderer, scene, light and materials.
import { api, stage } from '@console/game';
import T from '@console/three';

export const { PI, sin, cos, min, max, hypot, random, exp, abs, sqrt, floor } = Math;
const INK = 0x0c2a54;
export const randomOf = (a, b) => a + random() * (b - a);

/* ---------- Picture ---------- */
stage.innerHTML = `<style>
    #fruit { position: absolute; inset: 0; color: #fff; font-family: var(--sport); } #fruit canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
    #fruit .points { position: absolute; left: 5vw; top: 4.5vh; font: italic 900 8.4vw/1 var(--sport); font-variant-numeric: tabular-nums; text-shadow: 0 .4vw 0 #0c2a54; } #fruit .best { position: absolute; left: 5.3vw; top: calc(4.5vh + 8.6vw); font: 700 2vw/1.2 var(--sport); }
    #fruit [hidden] { display: none !important; } #fruit .scoreState { position: absolute; left: 5vw; right: 5vw; top: 4vh; display: flex; gap: 2.6vw; } #fruit .scoreState div { display: flex; align-items: center; gap: 1.1vw; padding: .6vw 1.8vw .6vw .7vw; border-radius: 4vw; background: #0b1638b3; font: italic 900 4.4vw/1 var(--sport); font-variant-numeric: tabular-nums; } #fruit .scoreState i { width: 5vw; height: 5vw; border-radius: 50%; background: #5a74b5 center / cover; box-shadow: 0 0 0 .4vw var(--f); } #fruit .scoreState .front { background: #fff; color: #0c2a54; } #fruit .time { position: absolute; right: 5vw; top: 4.5vh; font: italic 900 6vw/1 var(--sport); font-variant-numeric: tabular-nums; text-shadow: 0 .3vw 0 #0c2a54; }
    #fruit .hearts { position: absolute; right: 5vw; top: 6vh; display: flex; gap: 1vw; } #fruit .hearts svg { width: 5vw; height: 4.6vw; fill: #ff4b5c; stroke: #0c2a54; stroke-width: 2.4; transition: transform .3s, fill .3s; } #fruit .hearts .gone { fill: #ffffff2e; transform: scale(.78); }
    #fruit .shoutOut { position: absolute; left: 0; right: 0; top: 26%; text-align: center; font: italic 900 8.5vw/1 var(--sport); color: #ffd84a; -webkit-text-stroke: 1.5vw #0c2a54; paint-order: stroke fill; opacity: 0; } #fruit .shoutOut small { display: block; font-size: .5em; color: #fff; -webkit-text-stroke-width: .9vw; }
    #fruit .text { position: absolute; left: 0; right: 0; bottom: 8vh; text-align: center; font: italic 900 4.6vw/1.15 var(--sport); text-shadow: 0 .3vw 0 #0c2a54; } #fruit .text small { display: block; font: 700 2.3vw/1.4 var(--sport); } #fruit .text:empty { display: none; }
    #fruit .flash { position: absolute; inset: 0; background: #fff; opacity: 0; pointer-events: none; }</style>
    <div id="fruit"><canvas></canvas><div class="points">0</div><div class="best"></div><div class="hearts">${'<svg viewBox="0 0 48 44"><path d="M24 41C10 31 3 23 3 14 3 7 8 3 14 3c4 0 8 2 10 6 2-4 6-6 10-6 6 0 11 4 11 11 0 9-7 17-21 27z"/></svg>'.repeat(3)}</div><div class="scoreState"></div><div class="time"></div><div class="shoutOut"></div><div class="text"></div><div class="flash"></div></div>`;
export const $ = (q) => stage.querySelector('#fruit ' + q),
  renderer = new T.WebGLRenderer({
    canvas: $('canvas'),
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: !!api.recording,
  });
export const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(30, 16 / 9, 1, 60);
camera.position.z = 20;
export const HH = 20 * Math.tan((15 * PI) / 180);

scene.add(new T.HemisphereLight(0xffffff, 0x9fb0d8, 1.7));
const sun = new T.DirectionalLight(0xfff2d8, 2.2);
sun.position.set(-6, 9, 12);
scene.add(sun);
export const picture = (w, h, f) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};
scene.background = picture(1280, 720, (g, w, h) => {
  const v = g.createRadialGradient(w / 2, h * 0.6, 40, w / 2, h * 0.55, w * 0.62);
  v.addColorStop(0, '#3a62b4');
  v.addColorStop(0.55, '#244489');
  v.addColorStop(1, '#122352');
  g.fillStyle = v;
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffffff08';
  for (let i = 0; i < 9; i++) {
    g.save();
    g.translate(w / 2, h * 1.15);
    g.rotate((i - 4) * 0.34);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(-95, -1500);
    g.lineTo(95, -1500);
    g.fill();
    g.restore();
  }
});
const tiers = new T.DataTexture(new Uint8Array([140, 140, 140, 255, 205, 205, 205, 255, 255, 255, 255, 255]), 3, 1);
tiers.minFilter = tiers.magFilter = T.LinearFilter;
tiers.needsUpdate = true;
export const mat = (o) => new T.MeshToonMaterial({ gradientMap: tiers, ...o });
export const rand = new T.MeshBasicMaterial({ color: INK, side: T.BackSide });
rand.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace(
    '#include <begin_vertex>',
    'vec3 transformed = position + normalize(normal) * 0.06;',
  );
};
