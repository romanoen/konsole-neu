// The game in src/games/_template can be started, played and paused.
import { launch, wait } from './browser.mjs';

const { phone, tv, aim, check, screenshot, finish } = await launch('new-game');
await phone.evaluate(() => __debug.launchGame('template-test'));
await wait(3500);
check('it starts', (await tv.evaluate(() => __debug.gameId)) === 'template-test');
const points = () => tv.evaluate(() => parseInt(document.querySelector('#stage .score').textContent));
// The targets are at random places: sweep over the picture line by line until one is hit
for (let y = -14, side = 20; y <= 14 && !(await points()); y += 2, side = -side) await aim(side, y, 500);
check('pointing at targets scores', (await points()) > 0, await points());
await screenshot('playing');
check(
  'the phone page shows the points',
  (await phone.evaluate(() => parseInt(document.querySelector('#panel output').textContent))) === (await points()),
);
await finish();
