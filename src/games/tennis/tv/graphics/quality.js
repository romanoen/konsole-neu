// Adapts resolution and details to what the device can do.
import { LIGHTWEIGHT } from '../light.js';
import { camera, lerp, renderer } from './base.js';
import { crowd, crowdMax } from './crowd.js';
import { ambienceU } from './crowd-lights.js';
import { extras } from './video-walls.js';
import { pMat } from './particles.js';
import { lines } from './impact.js';
import { beachOn } from '../graphics.js';

/* ---------- Performance: adapts to the device ---------- */
// On a TV you hardly see more than 1600 pixels of width, but they cost battery. If the phone is hot or in low power mode it gets less, see the function below.
const WIDTHS = [1600, 1440, 1280, 1120];
let savingLevel = 0,
  lowPowerOn = false;
const ratioCap = () => (LIGHTWEIGHT ? 1 : Math.min(devicePixelRatio || 1, WIDTHS[savingLevel] / innerWidth)),
  quality = { ratio: ratioCap(), max: ratioCap(), ms: 16, late: 0, wait: 0, level: 0 };
export const detailTier = () => Math.max(quality.level, savingLevel > 2 ? 2 : 0);
function showCrowd() {
  crowd.geometry.instanceCount = Math.round(crowdMax * [1, 0.72, 0.45][detailTier()]);
  extras.forEach((b) => {
    b.visible = detailTier() < 2;
  });
}
// heat: 0 normal, 1 a bit warm, 2 hot, 3 critical (ProcessInfo.thermalState). Down is immediate, up only step by step via adapt().
export function saveEnergy({ heat = 0, lowPower = false }) {
  if (LIGHTWEIGHT) return;
  const isNew = heat >= 3 ? 3 : heat === 2 ? 2 : lowPower ? 1 : 0;
  lowPowerOn = lowPower;
  if (isNew === savingLevel) return;
  savingLevel = isNew;
  quality.max = ratioCap();
  quality.wait = 0;
  showCrowd();
  if (quality.ratio > quality.max) {
    quality.ratio = quality.max;
    resize();
  }
}
export function resize() {
  renderer.setPixelRatio(quality.ratio);
  const w = innerWidth,
    h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  pMat.uniforms.px.value = h * quality.ratio * 1.1;
  ambienceU.px.value = h * quality.ratio * 0.9;
  lines.material.uniforms.r.value = camera.aspect;
}
resize();
// mayChange: a new resolution costs a moment, so it only changes between the rallies
export function adapt(ms, mayChange = true) {
  if (ms > 250) return; // the tab was in the background
  if (lowPowerOn) ms /= 2; // in low power mode iOS gives the page only 30 frames/s, that is not stuttering
  quality.ms = lerp(quality.ms, ms, 0.04);
  quality.late = lerp(quality.late, ms > 25 ? 1 : 0, 0.004); // share of late pictures, you see those although the average is fine
  quality.wait += ms;
  if (quality.wait < 1500 || !mayChange) return;
  if (LIGHTWEIGHT) return; // on the TV every change freezes the picture for 1 to 2 seconds
  if (quality.late > 0.025 && quality.ratio * innerWidth > 1150) {
    quality.max = quality.ratio = quality.ratio * 0.86; // stays there, otherwise it would go up and down all the time
    quality.late = 0;
  } else if (quality.ms > 19.5 && quality.ratio > 0.8) quality.ratio = Math.max(0.8, quality.ratio * 0.84);
  else if (quality.ms > 20 && quality.level < 2 && !beachOn) {
    quality.level++;
    showCrowd();
  } else if (quality.ms > 24 && quality.ratio > 0.6) quality.ratio = Math.max(0.6, quality.ratio * 0.84);
  else if (quality.ms < 17.4 && quality.ratio < quality.max && quality.wait > 8000)
    quality.ratio = Math.min(quality.max, quality.ratio * 1.1);
  else return;
  quality.wait = 0;
  resize();
}
export const shown = { calls: 0, triangles: 0 };
export const stats = () =>
  `${Math.round(1000 / quality.ms)} fps, ${Math.round(quality.ratio * innerWidth)} wide, saving level ${savingLevel}, ${shown.calls} calls, ${Math.round(shown.triangles / 1000)}k triangles`;
