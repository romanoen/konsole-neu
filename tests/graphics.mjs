// Do all shaders compile, and does every one of their inputs get a value?
// Nothing else notices a mistake there: the game goes on, only the picture is wrong.
import { launch, wait } from './browser.mjs';

const learned = JSON.stringify({ n: 5, warmedUp: true });
const { phone, tv, check, screenshot, finish } = await launch('graphics', { storage: { 'tennis.learned': learned } });
const inspect = async (label) => {
  const names = await tv.evaluate(() => window.__unsetUniforms());
  check(`${label}: every shader input gets a value`, !names.length, names);
  await screenshot(label);
};
await inspect('start');
await phone.evaluate(() => __debug.launchGame('tennis'));
await wait(9000);
await inspect('stadium');
/** Draws one picture in which nothing is hidden, so effects that rarely appear are compiled as well */
const showEverything = () =>
  tv.evaluate(() => {
    const { renderer, camera, everyone } = __debug.activeGame._debug;
    let scene = everyone[0].g;
    while (scene.parent) scene = scene.parent;
    const hidden = [];
    scene.traverse((object) => {
      if (!object.visible) hidden.push(object);
    });
    for (const object of hidden) object.visible = true;
    renderer.render(scene, camera);
    for (const object of hidden) object.visible = false;
  });
await showEverything();
await inspect('stadium-effects');
await tv.evaluate(() => __debug.activeGame.onMessage({ type: 'choice', venue: 'beach' }, 'self'));
await wait(4000);
await showEverything();
await inspect('beach');
await finish();
