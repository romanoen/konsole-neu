// A friend with the app: before every match one tap tells the phone where the TV is, no matter how it was held before.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { launch, wait } from './browser.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const server = spawn(`${root}tools/dev-server/start.sh`, [`${root}.debug-build`]);
process.on('exit', () => server.kill());
await new Promise((resolve, reject) => {
  server.stdout.once('data', resolve);
  server.once('exit', () => reject(new Error('The dev server did not start')));
});
const { browser, phone, tv, tap, swipe, check, finish } = await launch('tennis-guest-aim', {
  network: true,
  storage: { 'tennis.leftHanded': '0', 'tennis.learned': JSON.stringify({ warmedUp: true }) },
});
await tap('#toRoster');
await wait(1500);
const link = new URL(await phone.evaluate(() => __debug.netUrl));
const guest = await (await browser.createBrowserContext()).newPage();
const errors = [];
guest.on('pageerror', (e) => errors.push(e.message));
await guest.setViewport({ width: 393, height: 852, isMobile: true, hasTouch: true });
await guest.evaluateOnNewDocument(() => localStorage.setItem('tennis.leftHanded', '0'));
await guest.goto(`http://127.0.0.1:${link.port}/?app=1&h=127.0.0.1&c=${link.searchParams.get('c')}`);
await wait(800);
await guest.evaluate(() => {
  document.getElementById('name').value = 'Kim';
  document.getElementById('joinButton').click();
  window.__heading = 0; // degrees, where the phone points
  let t = 0;
  setInterval(() => {
    const a = (window.__heading * Math.PI) / 180,
      c = Math.cos(a),
      s = Math.sin(a);
    window.motionData?.([c, s, 0, -s, c, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, (t += 0.01)]);
  }, 10);
});
await wait(1500);
await phone.bringToFront();
await swipe(200, 300, 200, 650);
await wait(900);
await phone.evaluate(() => __debug.launchGame('tennis'));
for (let i = 0; i < 20 && !(await tv.evaluate(() => !!__debug.activeGame)); i++) await wait(400);
await wait(1500);
const direction = () => guest.evaluate(() => Math.round(__debug.state.phoneGame._debug.racket.yaw));
const asks = () => guest.evaluate(() => !!document.querySelector('#panel .centre.aim'));
const isReady = () => tv.evaluate(() => __debug.activeGame._debug.game.state !== 'wait');

for (const [match, wrong, right] of [
  ['first match', 100, 30],
  ['rematch', -120, -50],
]) {
  await guest.evaluate((x) => (window.__heading = x), wrong);
  await tap('.start');
  for (let i = 0; i < 20 && !(await asks()); i++) await wait(250);
  check(`${match}: the phone asks to point at the TV`, await asks());
  await wait(2500);
  check(`${match}: the match waits for it`, !(await isReady()));
  if (match === 'first match') await guest.screenshot({ path: `${root}.debug-build/guest-aim.png` });
  await guest.evaluate((x) => (window.__heading = x), right);
  await wait(200);
  await guest.evaluate(() => document.querySelector('#panel .centre').click());
  await wait(400);
  check(`${match}: aligned`, (await direction()) === right, await direction());
  check(`${match}: the question is gone`, !(await asks()));
  for (let i = 0; i < 12 && !(await isReady()); i++) await wait(250);
  check(`${match}: it starts`, await isReady());
  if (match === 'first match') {
    // The match is over, everybody is back in the menu
    await tv.evaluate(() =>
      Object.assign(__debug.activeGame._debug.game, { state: 'pause', shot: null, isOver: true, next: 0 }),
    );
    for (let i = 0; i < 40 && !(await tv.evaluate(() => __debug.activeGame._debug.menu.open)); i++) await wait(250);
    await wait(2500);
  }
}
await tv.evaluate(() =>
  Object.assign(__debug.activeGame._debug.game, { state: 'pause', shot: null, isOver: true, next: 0 }),
);
await wait(3500);
await tap('.start');
for (let i = 0; i < 20 && !(await asks()); i++) await wait(250);
await guest.evaluate(() => document.querySelector('#panel .isNew').click());
await wait(300);
check('calibrating instead: the question is gone', !(await asks()));
await guest.evaluate(() => document.querySelector('#panel .centre').click());
await wait(300);
check('calibrating goes on after a tap', await guest.evaluate(() => !!__debug.state.phoneGame._debug.calib));
check('no script errors on the guest page', !errors.length, errors);
await finish();
