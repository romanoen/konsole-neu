// Everything you see: arena, crowd, light, effects, each in its own file in graphics/. The figures live in figure.js.
// Built for a phone: the crowd is made of pre-rendered little pictures, shadows are flattened figures,
// and the resolution adapts to the performance.
// The order of these imports is the order in which things are added to the scene.
import './graphics/base.js';
import './graphics/sky.js';
import './graphics/court.js';
import './graphics/net.js';
import './graphics/led.js';
import './graphics/bowl.js';
import './graphics/courtside.js';
import './graphics/crowd.js';
import './graphics/crowd-lights.js';
import './graphics/scoreboard.js';
import './graphics/video-walls.js';
import './graphics/trails.js';
import './graphics/ball.js';
import './graphics/particles.js';
import './graphics/impact.js';
import './graphics/quality.js';
import { LIGHTWEIGHT, clipFilm } from './light.js';
import { buildBeach } from './beach.js';
import {
  FONT,
  buildInto,
  camera,
  clamp,
  far,
  lerp,
  movable,
  paint,
  renderer,
  scene,
  stadium,
} from './graphics/base.js';
import { crowdU, skylight, tide, time } from './graphics/sky.js';
import { show } from './graphics/court.js';
import { netU } from './graphics/net.js';
import { ledSpeed, ledTex } from './graphics/led.js';
import { courtside } from './graphics/courtside.js';
import { ambienceU } from './graphics/crowd-lights.js';
import { boardTex } from './graphics/scoreboard.js';
import { TVBG, feed, tvPage } from './graphics/video-walls.js';
import { ball, ballOutline, press } from './graphics/ball.js';
import { updateParts } from './graphics/particles.js';
import { flashes, floor, floorWave, lines, nightB, wave } from './graphics/impact.js';
import { detailTier, shown } from './graphics/quality.js';
export { Athlete } from './figure.js';
export { camera, clamp, lerp, movable, renderer, scene } from './graphics/base.js';
export { netHit } from './graphics/net.js';
export { board } from './graphics/led.js';
export { seaOfLights } from './graphics/crowd-lights.js';
export { panelBoard } from './graphics/scoreboard.js';
export { updateSmear } from './graphics/trails.js';
export { ball, setTrail, updateBall } from './graphics/ball.js';
export { burst, confetti, dust, fountain, spark } from './graphics/particles.js';
export { bounceMark, darken, groundEmbers, impact, speedLines } from './graphics/impact.js';
export { adapt, resize, saveEnergy, stats } from './graphics/quality.js';

/* ---------- Stadium or beach ---------- */
let beach = null;
export let beachOn = false;
// The beach is built the first time it is chosen and then stays, switching back and forth in the menu costs nothing afterwards.
export function setVenue(venue) {
  beachOn = venue === 'beach';
  if (beachOn && !beach) {
    const g = new THREE.Group();
    scene.add(g);
    buildInto(g);
    beach = buildBeach({ far, time, paint, boardTex, FONT, group: g });
    beach.group = g;
    buildInto(stadium);
  }
  ballOutline.visible = beachOn;
  stadium.visible = !beachOn;
  if (beach) beach.group.visible = beachOn;
  // Stadium with floodlight: white from above, blue out of the shadows. Beach with warm sun, the sand brightens from below.
  skylight.color.set(beachOn ? 0xe4f3ff : 0xdfeaff);
  skylight.groundColor.set(beachOn ? 0xe0b27a : 0x5d86a8);
  skylight.intensity = beachOn ? 1.75 : 1.7;
  tide.color.set(beachOn ? 0xfff0d2 : 0xfff8ec);
  tide.intensity = beachOn ? 2.7 : 2.55;
}

/* ---------- Per frame ---------- */
let frameNo = 0;
// st: { cheer, blue, red, beat, wave, sea, show, color }, see `ambience` in the game
let pace = 1;
// quiet: the crowd holds its breath during the rally, see moveCamera() in camera.js
export function updateStage(dt, st, quiet) {
  pace = lerp(pace, quiet && !beachOn ? 0 : 1, Math.min(1, dt * 5));
  if (pace < 0.02) pace = 0;
  time.value += dt * pace;
  const closed = Math.min(1, dt * 8);
  if (pace) {
    for (const k of ['cheer', 'blue', 'red']) crowdU[k].value = lerp(crowdU[k].value, clamp(st[k], 0, 1), closed);
    crowdU.beatLoop.value = st.beatLoop;
    crowdU.wave.value = st.wave;
  }
  ambienceU.sea.value = lerp(ambienceU.sea.value, st.sea, Math.min(1, dt * 2));
  show.isOn.value = lerp(show.isOn.value, st.show, Math.min(1, dt * 2.5));
  show.tint.value.set(st.tint);
  ledTex.offset.x = (ledTex.offset.x + dt * ledSpeed * pace) % 1;
  netU.bulge.value *= Math.exp(-dt * 5);
  if (beachOn)
    beach.picture(
      dt,
      Math.max(crowdU.cheer.value, crowdU.blue.value * 0.6, crowdU.red.value * 0.6),
      ball.position,
      camera,
    );
  else for (const p of courtside) p.gazeAt(dt, ball.position);
  courtside.at(-1).mesh.visible = camera.position.x < 5 || Math.abs(camera.position.z) > 4; // in the menu the ball kid would otherwise sit in front of the camera
  const ages = (m, duration) => {
    const j = m.userData;
    j.t = (j.t ?? 9) + dt / duration;
    m.visible = j.t < 1;
    if (m.visible) m.material.uniforms.alt.value = j.t;
  };
  for (const m of flashes) ages(m, m.userData.duration || 0.3);
  for (const m of press) ages(m, 0.42);
  ages(floor, 1.15);
  const n2 = nightB.material.uniforms.a;
  n2.value = Math.max(0, n2.value - dt * 1.5);
  nightB.visible = n2.value > 0.01;
  wave.material.opacity = Math.max(0, wave.material.opacity - dt * 5);
  wave.visible = wave.material.opacity > 0;
  wave.scale.addScalar(dt * 8);
  wave.quaternion.copy(camera.quaternion);
  floorWave.material.opacity = Math.max(0, floorWave.material.opacity - dt * 2.4);
  floorWave.visible = floorWave.material.opacity > 0;
  floorWave.scale.addScalar(dt * (floorWave.userData.v || 2));
  const l = lines.material.uniforms.a;
  l.value = Math.max(0, l.value - dt * 1.8);
  lines.visible = l.value > 0.01;
  updateParts(dt);
}
function videoWall(athletes) {
  if (beachOn) return;
  // Video wall: refreshed five times per second, small and without the arena
  if (LIGHTWEIGHT) {
    // TV: less often, without outline and shadows
    if (frameNo++ % 12 === 0) {
      const gone = [lines, ...athletes.flatMap((a) => [a.ink, a.shadow])],
        previous = gone.map((m) => m.visible);
      gone.forEach((m) => {
        m.visible = false;
      });
      clipFilm.value = 1;
      scene.background = TVBG;
      renderer.setRenderTarget(feed);
      renderer.render(scene, tvPage);
      renderer.setRenderTarget(null);
      scene.background = null;
      clipFilm.value = 0;
      gone.forEach((m, i) => {
        m.visible = previous[i];
      });
    }
  } else if (detailTier() < 2 && frameNo++ % 12 === 0) {
    const l = lines.visible;
    lines.visible = false;
    scene.background = TVBG;
    renderer.setRenderTarget(feed);
    renderer.render(scene, tvPage);
    renderer.setRenderTarget(null);
    scene.background = null;
    lines.visible = l;
  }
}

// Photo of a figure's head, the way it stands on the court right now. Only call directly before draw(), the picture is painted over afterwards.
// Forearms and racket disappear into the body meanwhile, otherwise they cover the face. The light comes from the front.
const PORTRAIT = 7,
  IN_FRONT_OF_FACE = [11, 12, 13, 14],
  lens = new THREE.PerspectiveCamera(21, 1, 0.1, 20);
lens.layers.set(PORTRAIT);
export function portrait(a, tint, px = 220) {
  if (a.fine) a.mesh.geometry = a.ink.geometry = a.fine; // this close the fine mesh is worth it, outline() switches it back afterwards
  const head = a.bones[2].matrixWorld,
    o = new THREE.Vector3().setFromMatrixPosition(head),
    prior = new THREE.Vector3().setFromMatrixColumn(head, 2).negate(),
    right = new THREE.Vector3().setFromMatrixColumn(head, 0),
    m = a.face.expression.value,
    b = a.face.gaze.value,
    previous = [m.clone(), b.clone(), a.edge.value],
    clearly = renderer.getClearColor(new THREE.Color()).clone(),
    alpha = renderer.getClearAlpha(),
    r = renderer.getPixelRatio(),
    h = renderer.domElement.height;
  o.y += 0.16;
  lens.position.copy(o).addScaledVector(prior, 1.75).addScaledVector(right, 0.5);
  lens.position.y += 0.06;
  lens.lookAt(o);
  lens.updateMatrixWorld();
  m.set(...a.calmDown);
  b.set(0, 0, 0, 0);
  a.edge.value = 0.008;
  const breast = new THREE.Vector3().setFromMatrixPosition(a.bones[1].matrixWorld),
    arms = IN_FRONT_OF_FACE.map((i) => a.bones[i].matrixWorld.clone()),
    sun = tide.position.clone();
  for (const i of IN_FRONT_OF_FACE) a.bones[i].matrixWorld.makeScale(0.001, 0.001, 0.001).setPosition(breast);
  tide.position.copy(prior).multiplyScalar(12).addScaledVector(right, 7);
  tide.position.y += 11;
  tide.updateMatrixWorld();
  for (const q of [a.mesh, a.ink]) q.layers.enable(PORTRAIT);
  renderer.setClearColor(tint, 1);
  renderer.setViewport(0, 0, px / r, px / r);
  renderer.setScissor(0, 0, px / r, px / r);
  renderer.setScissorTest(true);
  renderer.render(scene, lens);
  const c = document.createElement('canvas');
  c.width = c.height = px;
  c.getContext('2d').drawImage(renderer.domElement, 0, h - px, px, px, 0, 0, px, px);
  for (const q of [a.mesh, a.ink]) q.layers.disable(PORTRAIT);
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, innerWidth, innerHeight);
  renderer.setClearColor(clearly, alpha);
  m.copy(previous[0]);
  b.copy(previous[1]);
  a.edge.value = previous[2];
  IN_FRONT_OF_FACE.forEach((i, n) => a.bones[i].matrixWorld.copy(arms[n]));
  tide.position.copy(sun);
  tide.updateMatrixWorld();
  return c.toDataURL('image/jpeg', 0.9);
}

// second: sets the camera for the right half in split screen. Without it there is one picture.
export function draw(athletes, second) {
  for (const a of athletes) {
    a.outline(camera);
    a.shadow.material.color.set(beachOn ? 0x33191f : 0x040c2c);
    a.mirror.visible = !beachOn;
  }
  videoWall(athletes);
  if (!second) {
    renderer.render(scene, camera);
    Object.assign(shown, renderer.info.render);
    return;
  }
  const w = innerWidth,
    h = innerHeight,
    m = Math.floor(w / 2),
    part = (x, b) => {
      renderer.setViewport(x, 0, b, h);
      renderer.setScissor(x, 0, b, h);
      renderer.render(scene, camera);
    };
  lines.material.uniforms.r.value = camera.aspect;
  renderer.setScissorTest(true);
  part(0, m);
  const unit = { ...renderer.info.render };
  second();
  movable.rotation.y = Math.PI;
  netU.hitX.value *= -1;
  for (const a of athletes) a.outline(camera, -1);
  part(m, w - m);
  shown.calls = unit.calls + renderer.info.render.calls;
  shown.triangles = unit.triangles + renderer.info.render.triangles;
  movable.rotation.y = 0;
  movable.updateMatrixWorld(true);
  netU.hitX.value *= -1;
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, w, h);
}

// Prepare all effects in advance, so the first smash does not stutter
export function warmUp() {
  renderer.compile(scene, camera);
}
