import { launch, wait } from './browser.mjs';
const a = await launch('pointer'),
  { touch, phone, tv, phoneState, tvState, check, screenshot, aim } = a;
let l = await phoneState();
check(
  'start: all games, connected',
  l.lineup === 'tennis,fruit,poker,haunted,template-test,bowling,quiz' && !l.connecting,
  l,
);
await screenshot('start');
await a.swipe(330, 450, 80, 450);
await wait(700);
l = await phoneState();
check('swiping selects the next game', l.selected === 'fruit' && !l.cursorOn, l);
await touch.touchStart(196, 350);
await wait(700);
l = await phoneState();
let v = await tvState();
check('holding shows the cursor on the selected card', l.cursorOn && v.visible > 0.9 && v.hovered === 'fruit', [l, v]);
await aim(-12, 0);
await wait(700);
l = await phoneState();
v = await tvState();
check('turning right selects further right', l.index > 1 && v.hovered === l.selected, [l, v]);
await screenshot('pointing');
const selected = l.selected;
await aim(-14, 24);
await wait(600);
v = await tvState();
l = await phoneState();
check('upwards: the selection stays', l.selected === selected || l.index > 1, [l, v]);
await screenshot('up');
await aim(-12, 0);
await wait(500);
const before = (await phoneState()).selected;
await touch.touchEnd();
await wait(700);
l = await phoneState();
v = await tvState();
check(
  'letting go: cursor gone, selection stays, nothing started',
  !l.cursorOn && v.visible < 0.05 && l.selected === before && !l.gameId && !l.listening && !v.peeking,
  [l, v],
);
await aim(10, 5);
await wait(300);
l = await phoneState();
check('nothing moves without holding', l.selected === before, l);
await touch.touchStart(196, 350);
await wait(500);
await aim(40, 5, 500);
await wait(800);
l = await phoneState();
check('far left: first game', l.selected === 'tennis', [l, await tvState()]);
await touch.touchEnd();
await wait(500);
await a.swipe(200, 300, 200, 600);
await wait(500);
l = await phoneState();
check('pulling down on the start screen does nothing', l.place === 0 && l.roster === 0 && !l.connecting, l);
await a.swipe(200, 600, 200, 300);
await wait(500);
l = await phoneState();
check('swiping up starts', l.open > 0 && l.gameId === 'tennis', l);
await a.finish();
