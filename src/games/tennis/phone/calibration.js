// Calibration: the phone learns how far and how hard you swing.
import { t } from '@console/i18n';
import { STANDING, clamp } from './swing.js';

// Calibration: the phone learns your range of motion. First the forehand, relaxed and full, that gives your power.
// Then backhand, overhead and from below, they give the patterns. Everything after the forehand can be skipped.
const STEPS = [
  { kind: 'vh', from: 3, headline: t('calibration.relaxed.title'), text: t('calibration.relaxed.text') },
  {
    kind: 'vh',
    from: 3,
    headline: t('calibration.full.title'),
    text: t('calibration.full.text'),
  },
  { kind: 'rh', from: 2, headline: t('swings.rh'), text: t('calibration.backhand.text') },
  {
    kind: 'above',
    from: 2,
    headline: t('swings.above'),
    text: t('calibration.overhead.text'),
  },
  {
    kind: 'below',
    from: 2,
    headline: t('swings.below'),
    text: t('calibration.underarm.text'),
  },
];
export class Calibration {
  // show(state): { step, steps, title, text, points, from, value, hint, free }, done(form)
  constructor(racket, show, done) {
    racket.form = { ...racket.form, fixed: false, perKind: null, pattern: null };
    Object.assign(this, { racket, show, done, step: 0, got: STEPS.map(() => []), best: null, no: 0 });
    this.draw();
  }
  isNew() {
    clearTimeout(this.timer);
    this.best = null;
    this.step = 0;
    this.got = STEPS.map(() => []);
    this.draw();
  }
  goOn() {
    if (this.step < 2) return;
    clearTimeout(this.timer);
    this.best = null;
    this.got[this.step] = [];
    this.step++;
    this.step < STEPS.length ? this.draw() : this.finish();
  }
  add(shape) {
    // every detected swing, also swinging back
    if (this.step >= STEPS.length) return;
    if (!this.best || shape.speed > this.best.speed) this.best = shape;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.take(), 600);
  }
  // Does the swing match what is being asked for?
  wrong(s) {
    const { kind } = STEPS[this.step],
      sits = this.racket.form.seated,
      high = s.picture[2],
      sideways = s.picture[6],
      vh = this.got[0][0];
    if (this.step < 2) {
      if (s.wrist) {
        this.no++;
        return t('calibration.wrong.wrist');
      }
      if (s.backswing < (sits ? 25 : 55)) return t('calibration.wrong.backswing');
      if (Math.abs(sideways) < 0.45) return t('calibration.wrong.notFromAbove');
      return vh && vh.picture[6] * sideways < 0 ? t('calibration.wrong.sameSide') : '';
    }
    if (kind === 'rh')
      return Math.abs(sideways) < 0.45
        ? t('calibration.wrong.fromSide')
        : vh.picture[6] * sideways > 0
          ? t('calibration.wrong.stillForehand')
          : '';
    if (kind === 'above') return high < 0.3 ? t('calibration.wrong.higher') : '';
    return high > -0.25 ? t('calibration.wrong.lower') : '';
  }
  take() {
    const s = this.best;
    this.best = null;
    if (!s) return;
    const value = clamp(s.speed / 1500, 0.05, 1),
      reject = this.wrong(s);
    if (reject) return this.draw(value, reject, true);
    const L = this.got[this.step];
    L.push(s);
    if (L.length >= STEPS[this.step].from) this.step++;
    if (this.step >= STEPS.length) return this.finish();
    this.draw(value, L.length >= STEPS[this.step].from && !this.got[this.step].length ? '' : t('calibration.good'));
  }
  draw(value = 0, hint = '', reject = false) {
    const s = STEPS[this.step];
    this.show({
      stride: this.step,
      stepList: STEPS.length,
      headline: s.headline,
      text: s.text,
      points: this.got[this.step].length,
      from: s.from,
      value: value,
      hint,
      nope: reject,
      no: this.no,
      freeSpot: this.step > 1,
    });
  }
  finish() {
    const mid = (a, k) => a.map((e) => e[k]).sort((x, y) => x - y)[a.length >> 1],
      [w, v, rh, above, below] = this.got,
      vh = [...w, ...v];
    const tempo = mid(w, 'speed'),
      f = {
        ...this.racket.form,
        tempo,
        tempoFull: Math.max(mid(v, 'speed'), tempo * 1.4),
        leverArm: clamp(mid(vh, 'leverArm') / 100, 0.12, 0.85),
        backswing: clamp(mid(vh, 'backswing'), 50, 170),
        playedOnce: [],
        calibration: null,
        auto: false,
      };
    delete f.full;
    delete f.softEdge;
    f.swingThreshold = Math.round(clamp(tempo * 0.42, 180, 300));
    f.fixed = true;
    f.v = STANDING;
    // Pattern: the mean of your swings. measure: how much slower or faster this kind of shot naturally is for you.
    f.pattern = {};
    f.perKind = {};
    const normal = (tempo + f.tempoFull) / 2;
    for (const [kind, L] of Object.entries({ vh, rh, above, below })) {
      if (!L.length) continue;
      f.pattern[kind] = L[0].picture.map((_, i) => L.reduce((a, e) => a + e.picture[i], 0) / L.length);
      f.perKind[kind] = {
        leverArm: clamp(mid(L, 'leverArm') / 100, 0.12, 0.85),
        backswing: clamp(mid(L, 'backswing'), 45, 170),
        steep: mid(L, 'angle'),
        measure: kind === 'vh' ? 1 : clamp(mid(L, 'speed') / normal, 0.6, 1.2),
      };
    }
    // Your normal direction per side, mirrored if there is no backhand. vh/rh means the direction of rotation here.
    const m = (L) => clamp(mid(L, 'heading'), -75, 75),
      a = m(vh),
      b = rh.length ? m(rh) : -a,
      leftSide = vh[0].ccw === false;
    f.centre = leftSide ? { vh: b, rh: a } : { vh: a, rh: b };
    this.racket.use(f);
    try {
      localStorage.setItem('tennis.swingForm', JSON.stringify(f));
    } catch {}
    this.done(f);
  }
  static saved() {
    try {
      const f = JSON.parse(localStorage.getItem('tennis.swingForm'));
      return f && f.tempo > 0 && f.v === STANDING ? f : null;
    } catch {
      return null;
    }
  }
}
