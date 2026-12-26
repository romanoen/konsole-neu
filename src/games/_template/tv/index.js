// The picture on the TV and all rules. The phone page is only a remote control.
import { api, stage } from '@console/game';
import { t } from '@console/i18n';

const ROUND = 30; // seconds
const SIZE = 9; // width of a target in vw

stage.innerHTML = `
  <style>
    #stage .field { position: absolute; inset: 0; background: #14305f; color: #fff; font: italic 900 4vw/1 var(--sport); }
    #stage .field > * { position: absolute; }
    #stage .score { left: 4vw; top: 4vh; }
    #stage .time { right: 4vw; top: 4vh; }
    #stage .target, #stage .pointer { left: 0; top: 0; border-radius: 50%; will-change: transform; }
    #stage .target { width: ${SIZE}vw; height: ${SIZE}vw; margin: ${-SIZE / 2}vw; background: #ff7a1a; border: .6vw solid #fff; }
    #stage .pointer { width: 3vw; height: 3vw; margin: -1.5vw; background: #41c8ff; }
  </style>
  <div class="field"><span class="score"></span><span class="time"></span><i class="target"></i><i class="pointer"></i></div>`;
const $ = (selector) => stage.querySelector(selector);

let points, timeLeft, isOver, target;
const pointer = { x: 0, y: 0 }; // -1 to 1, 0 is the middle, y points upwards

const place = (element, { x, y }) => {
  element.style.transform = `translate(${((x + 1) / 2) * innerWidth}px, ${((1 - y) / 2) * innerHeight}px)`;
};

function newTarget() {
  target = { x: Math.random() * 1.6 - 0.8, y: Math.random() * 1.2 - 0.7 };
  place($('.target'), target);
}

function start() {
  points = 0;
  timeLeft = ROUND;
  isOver = false;
  newTarget();
  showScore();
  api.playSound('begin');
}

function showScore() {
  $('.score').textContent = t('score', { count: points });
  api.sendToPhone({ type: 'score', points, isOver });
}

function hit() {
  points++;
  newTarget();
  showScore();
  api.playSound('combo');
  api.haptics('strong');
}

function finish() {
  isOver = true;
  $('.time').textContent = t('over');
  showScore();
  api.highscore(points);
  api.playSound('over');
}

start();

export default {
  /** Every picture, dt: seconds since the last one. Does not run during a pause, so nothing else has to be halted. */
  onFrame(dt) {
    place($('.pointer'), pointer);
    if (isOver) return;
    timeLeft -= dt;
    $('.time').textContent = Math.ceil(timeLeft);
    const distance = Math.hypot(((pointer.x - target.x) / 2) * innerWidth, ((pointer.y - target.y) / 2) * innerHeight);
    if (distance < (SIZE / 200) * innerWidth) hit();
    if (timeLeft <= 0) finish();
  },
  /** Where the phone of the host points */
  onPointer(x, y) {
    pointer.x = Math.max(-1, Math.min(1, x));
    pointer.y = Math.max(-1, Math.min(1, y));
  },
  /** Messages of the phone pages. from: 'self' for the host, otherwise the id of the friend */
  onMessage(m) {
    if (m.type === 'again' && isOver) start();
  },
  /** The size of the TV has changed */
  onResize() {
    place($('.target'), target);
  },
  /** Release everything that would go on running: timers, sounds, WebGL */
  dispose() {
    stage.innerHTML = '';
  },
};
