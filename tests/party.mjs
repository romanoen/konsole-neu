// A friend joins with the link from the QR code. Uses the real server of the app (tools/dev-server).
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

const { browser, phone, tv, tap, swipe, check, screenshot, finish } = await launch('party', { network: true });
await tap('#toRoster');
await wait(1500);
const link = await phone.evaluate(() => __debug.netUrl.replace(/\/\/[^:]+/, '//127.0.0.1'));
check('the server is ready', /^http:\/\/127\.0\.0\.1:8770\/\?c=\w{4}$/.test(link), link);

const guest = await (await browser.createBrowserContext()).newPage();
const errors = [];
guest.on('pageerror', (e) => errors.push(e.message));
await guest.setViewport({ width: 393, height: 852, isMobile: true, hasTouch: true });
await guest.goto(link);
await wait(800);
await guest.evaluate(() => {
  window.__vibrations = [];
  navigator.vibrate = (pattern) => window.__vibrations.push(pattern);
  document.getElementById('name').value = 'Kim';
  document.getElementById('joinButton').click();
});
await wait(1500);
const names = await phone.evaluate(() => [...__debug.guests.values()].map((g) => g.name));
check('the friend is in the round', names.join() === 'Kim', names);
await screenshot('joined');

await phone.bringToFront();
await swipe(200, 300, 200, 650);
await wait(900);
await phone.evaluate(() => __debug.launchGame('fruit'));
await wait(6000);
const state = await tv.evaluate(() => ({ gameId: __debug.gameId, players: __debug.api.players().map((p) => p.name) }));
check('the game knows both players', state.gameId === 'fruit' && state.players.includes('Kim'), state);
check('the friend sees the game surface', await guest.evaluate(() => !document.getElementById('surface').hidden));
await tv.evaluate(() => {
  const id = __debug.api.players().find((p) => p.name === 'Kim').id;
  __debug.api.sendToPhone({ type: 'haptics', effect: 'bomb' }, id);
});
await wait(500);
const vibrations = await guest.evaluate(() => window.__vibrations);
check('the friend feels the vibration of the game', JSON.stringify(vibrations.at(-1)) === '[60,30,90]', vibrations);
await guest.close();
await wait(800);
check(
  'the phone notices that the friend is gone',
  await phone.evaluate(() => [...__debug.guests.values()].every((g) => g.gone)),
);
check('no script errors on the guest page', !errors.length, errors);
await finish();
