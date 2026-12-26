import { launch, wait } from './browser.mjs';
const a = await launch('other-games'),
  { touch, phone, tv, phoneState, check, screenshot, swipe, tap } = a;
for (const id of ['fruit', 'poker', 'haunted']) {
  await phone.evaluate((i) => {
    __debug.goTo(__debug.lineup.indexOf(i));
  }, id);
  await wait(900);
  await touch.tap(196, 350);
  await wait(400);
  if (!(await phoneState()).gameId) await touch.tap(196, 350);
  await wait(3500);
  let g = await tv.evaluate(() => {
    if (__debug.activeGame) __debug.activeGame.mark = 5;
    return [!!__debug.activeGame, __debug.gameId];
  });
  check(id + ' starts', g[0] && g[1] === id, g);
  await swipe(196, 90, 196, 620, 220);
  await wait(1200);
  g = await tv.evaluate(() => [__debug.suspendedGame?.id, !!__debug.activeGame]);
  check(id + ' is halted', g[0] === id && !g[1], g);
  await screenshot(id);
  const unset = await tv.evaluate(() => window.__unsetUniforms());
  check(id + ': every shader input gets a value', !unset.length, unset);
  await touch.tap(196, 350);
  await wait(3400);
  g = await tv.evaluate(() => [__debug.activeGame?.mark, __debug.countingDown > 0]);
  check(id + ' continues', g[0] === 5 && !g[1], g);
  await swipe(196, 90, 196, 620, 220);
  await wait(1200);
}
await a.finish();
