// Intro when opening: dark stadium, four floodlights switch on, the camera flies down, a burning ball smashes against the lens.
// Exactly then title and music appear. Afterwards the camera is already where the menu wants it.
// Time only runs with frames that were shown. If loading stutters nothing is lost, and sound and picture stay together.
import {
  ball,
  bounceMark,
  burst,
  camera,
  clamp,
  dust,
  impact,
  lerp,
  seaOfLights,
  setTrail,
  speedLines,
  darken,
} from './graphics.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const LIGHT = [0.7, 1.05, 1.4, 1.75],
  BALL = 2.2,
  UPWARD = 2.62,
  BANG = 3.0,
  FINISH = 5.3;
const FROM = V(-15, 7.5, 2.4),
  FLOOR = V(-3.4, 0.13, 1.1),
  softEdge = (k) => k * k * k * (k * (k * 6 - 15) + 10);
const venue = V(),
  gaze = V();

export class Intro {
  // quiet: whoever reduces motion on the device only gets light and title
  // beach: bright day instead of floodlight, the camera comes from the sea
  constructor({ $, sounds, haptics, headline: title, finished: done, quiet, beach }) {
    Object.assign(this, {
      $,
      sounds,
      haptics,
      headline: title,
      finished: done,
      quiet,
      beach,
      t: 0,
      images: 0,
      light: beach ? LIGHT.length : 0,
      ball: false,
    });
    $('prior').hidden = false;
    if (!beach) seaOfLights(true);
  }
  get darkness() {
    return !this.beach && this.t < LIGHT[2];
  }
  get music() {
    return this.t >= BANG;
  }
  // Runs after the menu camera: `camera` already points at the goal, here it is flown there
  picture(dt) {
    if (this.images++ < 4) dt = 0; // the first frames take a while until everything is on the graphics card
    const prior = this.t,
      t = (this.t += dt),
      current = (z) => prior < z && t >= z;
    while (this.light < LIGHT.length && t >= LIGHT[this.light]) {
      this.sounds.light(this.light);
      this.haptics('muffled');
      this.light++;
    }
    // Every mast flickers once briefly when switching on
    if (!this.beach) {
      const on = this.light,
        sinceT = on ? t - LIGHT[on - 1] : 9;
      darken([1.06, 0.88, 0.62, 0.32, 0][on] + (sinceT > 0.05 && sinceT < 0.1 ? 0.22 : 0));
    }
    if (!this.quiet) {
      this.flight(t);
      this.toss(t, current);
    }
    if (current(BANG)) this.bang();
    if (current(FINISH - 0.45)) this.$('prior').classList.add('gone');
    if (t >= FINISH) this.ending();
  }
  flight(t) {
    const e = softEdge(clamp((t - 0.15) / (BANG + 0.35), 0, 1)),
      p = camera.position,
      w1 = Math.atan2(p.x, p.z),
      r1 = Math.hypot(p.x, p.z),
      S = this.beach,
      w = lerp(S ? -0.42 : -0.75, w1, e),
      r = lerp(S ? 27 : 18.5, r1, e),
      y = lerp(S ? 6.2 : 9.2, p.y, e),
      push = t > BANG ? Math.exp(-(t - BANG) * 9) * 0.16 : 0;
    p.set(Math.sin(w) * r + Math.sin(t * 71) * push, y + Math.sin(t * 83) * push, Math.cos(w) * r);
    gaze.set(0, lerp(S ? 4.4 : 3.4, 1.32, e), lerp(S ? -14 : -3, 0, e));
    camera.lookAt(gaze);
    camera.rotateZ(0.09 * Math.sin(e * Math.PI));
    camera.fov = lerp(60, camera.fov, e);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  toss(t, current) {
    if (current(BALL)) {
      ball.position.copy(FROM);
      setTrail('fire', 1.3);
      this.sounds.runUp(BANG - BALL);
    }
    if (current(UPWARD)) {
      this.sounds.bounce();
      bounceMark(FLOOR, 0xffc83a, true);
      dust(FLOOR, 6);
      burst(FLOOR, 14, 0xffb52a);
    }
    this.ball = t >= BALL && t < BANG;
    if (!this.ball) return;
    if (t < UPWARD) {
      const k = (t - BALL) / (UPWARD - BALL);
      ball.position.lerpVectors(FROM, FLOOR, k);
      ball.position.y = lerp(FROM.y, FLOOR.y, k * k);
      return;
    }
    const k = (t - UPWARD) / (BANG - UPWARD);
    camera.getWorldDirection(venue).multiplyScalar(0.62).add(camera.position);
    ball.position.lerpVectors(FLOOR, venue, k);
    ball.position.y += Math.sin(k * Math.PI) * 0.7;
    if (k > 0.35) speedLines(0.8);
  }
  bang() {
    this.ball = false;
    this.sounds.headline();
    this.haptics('smashHit');
    this.headline();
    const v = this.$('prior');
    v.classList.add('isOn');
    if (!this.quiet) {
      camera.getWorldDirection(venue).multiplyScalar(4).add(camera.position);
      impact(venue, 1, 0xffa03a);
    }
  }
  ending() {
    if (this.isOver) return;
    this.isOver = true;
    this.ball = false;
    seaOfLights(false);
    const v = this.$('prior');
    v.classList.add('gone');
    setTimeout(() => {
      v.hidden = true;
    }, 450);
    this.finished();
  }
}
