import { launch } from './browser.mjs';
// Somebody who already played the first version of the console: character, records, swing and settings have to survive.
const { phone, tv, check, finish } = await launch('old-storage', {
  storage: {
    name: 'Kim',
    avatar: JSON.stringify({ haut: 4, frisur: 3 }),
    verlauf: JSON.stringify({
      tennis: { zuletzt: Date.now(), sek: 1200, best: { text: 'Längster Ballwechsel', wert: 12, einheit: 'Schläge' } },
    }),
    'obst-best': '37',
    links: '1',
    'tennis-menue': JSON.stringify({ ort: 'strand', art: '2-2', staerke: 'profi', laenge: 2 }),
  },
});
const stored = await phone.evaluate(() => ({ ...localStorage }));
check('name', stored['player.name'] === 'Kim', stored);
check('character', JSON.parse(stored['player.avatar']).skinTone === 4, stored['player.avatar']);
check('hand', stored['tennis.leftHanded'] === '1', stored);
check(
  'settings',
  /"venue":"beach","mode":"2-2","skill":"proLevel","matchLength":2/.test(stored['tennis.menu']),
  stored['tennis.menu'],
);
const shown = await tv.evaluate(() => document.body.textContent);
check(
  'longest rally on the TV',
  shown.includes('Längster Ballwechsel') && shown.includes('12 Schläge'),
  shown.slice(0, 900),
);
check(
  'fruit record',
  /37 Punkte/.test(shown) || (await phone.evaluate(() => __debug.history.fruit?.best?.value)) === 37,
  shown.slice(0, 900),
);
await finish();
