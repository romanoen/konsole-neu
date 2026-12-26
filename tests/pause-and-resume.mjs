import { launch, wait } from './browser.mjs';
const a = await launch('pause-and-resume', { storage: { 'tennis.leftHanded': '0' } }),
  { touch, phone, tv, phoneState, tvState, check, screenshot, swipe, tap } = a;
const G = () =>
  tv.evaluate(() => {
    const q = (__debug.activeGame || __debug.suspendedGame?.runtime)?._debug;
    return {
      l: !!__debug.activeGame,
      p: __debug.suspendedGame?.id,
      menuOpen: q?.menu?.open,
      T: q?.game?.T,
      st: q?.game?.state,
      z: __debug.countingDown,
      mark: (__debug.activeGame || __debug.suspendedGame?.runtime)?.mark,
    };
  });
await touch.tap(196, 350);
await wait(3500);
for (let i = 0; i < 20 && (await G()).menuOpen === undefined; i++) await wait(400);
await tap('.start');
await wait(2500);
let g = await G();
check('the match is running', g.menuOpen === false && g.l, g);
await tv.evaluate(() => {
  __debug.activeGame.mark = 7;
});
await screenshot('match');
await swipe(196, 400, 196, 430, 120);
await wait(500);
let l = await phoneState();
check('a small slip does nothing', l.open === 1, l);
await swipe(196, 480, 196, 545, 600);
await wait(700);
l = await phoneState();
check('a hesitant small pull springs back', l.open === 1 && l.gameId === 'tennis', l);
await touch.touchStart(196, 250);
for (let i = 1; i <= 10; i++) {
  await touch.touchMove(196, 250 + i * 22);
  await wait(12);
}
await wait(150);
await screenshot('pulling');
for (let i = 1; i <= 10; i++) {
  await touch.touchMove(196, 470 + i * 22);
  await wait(12);
}
await touch.touchEnd();
await wait(1100);
l = await phoneState();
g = await G();
const k = await phone.evaluate(() => document.querySelector('.page.game button').textContent);
check(
  'swiping down: start screen, game halted',
  l.open === 0 && !l.gameId && g.p === 'tennis' && !l.listening && k === 'Weiterspielen',
  [l, g, k],
);
await screenshot('home');
const T = g.T;
await wait(1000);
g = await G();
check('it really stands still', g.T === T, g);
await swipe(196, 600, 196, 250, 130);
await wait(1100);
g = await G();
check('swiping up: the same game, counting down', g.l && g.mark === 7 && g.z > 0, g);
await wait(2200);
g = await G();
check('continues instead of starting over', g.l && g.mark === 7 && !g.menuOpen && g.T > T, [T, g]);
await tap('.pauseButton');
await wait(800);
l = await phoneState();
check('pause', l.open === 0.5, l);
await screenshot('pause');
await tap('#pause .leave');
await wait(1100);
g = await G();
check('pause > start screen halts it as well', g.p === 'tennis', g);
await swipe(330, 450, 80, 450);
await wait(800);
await touch.tap(196, 350);
await wait(500);
l = await phoneState();
check('another game asks first', !l.gameId, l);
await touch.tap(196, 350);
await wait(2200);
l = await phoneState();
g = await G();
check('the second tap ends tennis and starts fruit', l.gameId === 'fruit' && !g.p && g.mark === undefined, [l, g]);
await screenshot('fruit');
await a.finish();
