# Creating a game

```bash
npm run new-game -- balloon "Ballon"
npm run build
```

The game is on the start screen now and can be played: a small game in which you point at targets. Change it into yours. There is no list to add it to, every folder in `src/games/` with a `manifest.js` is part of the console.

## The folder

```
src/games/balloon/
  manifest.js         position, colors, kind of control
  locales/de.json     all texts
  tv/index.js         the picture and the rules          (without it the game is "coming soon")
  phone/index.js      page on the phone                  (optional)
  guest/index.js      page for friends in the browser    (optional, otherwise they get phone/)
  shared/             code used by several pages         (optional)
  assets/audio/<pack>/  sounds                           (optional)
  public/             tile.jpg (600x720), preview.jpg (1920x1080), if you like also tile.mp4 and preview.mp4
```

`public/` is copied as it is. Split `tv/` into as many files as you like, only `index.js` is fixed.

## manifest.js

| Field | Meaning |
|---|---|
| `order` | Position on the start screen, small numbers first |
| `tint`, `deep` | Color of the card and of the background |
| `multiplayer` | May friends join? |
| `motion` | `'pointer'`: the phone moves a pointer on the TV. `'raw'`: the phone page gets all sensor data and decides itself, like the tennis swing. `'none'`: touch only |
| `hasMenu` | The game has its own menu. "Start over" then leads there |

## A page

Both pages work the same way: draw into `stage`, talk through `api`, export the hooks.

```js
import { api, stage } from '@console/game';
import { t } from '@console/i18n';

stage.innerHTML = `<h1>${t('title')}</h1>`;

export default {
  onFrame(dt) {},
  dispose() {},
};
```

All modules of a game run again on every start, so variables at the top of a file always begin fresh.

### Hooks on the TV

Only `onFrame` and `dispose` are required.

| Hook | When |
|---|---|
| `onFrame(dt)` | Every picture, `dt` in seconds. Does not run during a pause or on the start screen, so the game stands still by itself. Timers (`setTimeout`) go on running, better count with `dt` |
| `dispose()` | The game ends. Stop timers, sounds and WebGL |
| `onPointer(x, y, time)` | Where the host points. -1 to 1, 0 is the middle, y upwards. Can go beyond the edge, up to 3 |
| `onTap()` | The host has tapped the phone |
| `onMessage(m, from)` | A phone page has sent something. `from` is `'self'` or the id of a friend |
| `onGuestInput(id, m)` | Finger or pointer of a friend, without a detour |
| `onPlayers()` | Someone has joined or left, see `api.players()` |
| `onResize()` | The size of the picture has changed |
| `onTv(name)` | Another TV, at the start it is in `api.tv`. Empty if unknown |
| `onEnergy({ heat, lowPower })` | The phone is hot (`heat` 0 to 3) or in low power mode: draw less |
| `wantsCalmPointer()` | `true`: the pointer should be calm, for example in a menu |

### api on the TV

| Call | Effect |
|---|---|
| `sendToPhone(m, to)` | To the phone page, `to` is a player id, without it the host |
| `players()` | `[{ id, name, tint, … }]`, the host has the id `'self'` |
| `faceOf(id)` | Picture of the player as a data URL |
| `highscore(value, plus)` | Stores the record, `plus` adds to it |
| `showStatus({ phase, points, hearts, best })` | For games without a phone page: the console shows this on the phone. `phase`: `'ready'`, `'running'`, `'over'` |
| `haptics(effect, strength)` | Vibration of the host. Names: `ios/Console/Haptics.swift`, for example `tick`, `strong`, `good`, `perfect`, `nope`, `victory` |
| `playSound(name, value)` | Sound from the console: `src/shared/ui-sounds.js`, for example `begin`, `combo`, `over`, `record` |
| `createMagnet()` | Pulls the pointer towards the field that is probably meant |
| `recenter()` | Aligns the pointer once more, for example after an intro |

### Hooks and api on the phone

Hooks: `onMessage(m)`, `onMotion(data)` (with `motion: 'raw'`, 16 numbers, order in `ios/Console/WebPage.swift`), `onRecenter()`, `onSound(value)`, `dispose()` (required).

| Call | Effect |
|---|---|
| `sendToTv(m)` | To `onMessage` on the TV |
| `haptics(effect, strength)` | Vibration of this phone |
| `setMotion('pointer' \| 'raw' \| 'none')` | Changes the kind of control during the game |
| `setInMenu(isOn)` | More room, without the pause button |
| `allowDarkScreen(isOn)` | The phone may go dark while everybody looks at the TV |
| `playPhoneSound(game, name)` | WAV from `public/phone-sounds/` through the speaker of the phone, although the rest comes from the TV. Only in the app |
| `guest` | `true` on the phone of a friend. There only `sendToTv` and `haptics` exist |

Messages are any objects with a `type`. For guests `pose`, `swing`, `shape` and `s` take the fast way.

## Texts

Never write visible text into the code, but into `locales/de.json`:

```json
{ "score": { "one": "{count} Punkt", "other": "{count} Punkte" }, "wins": "{name} gewinnt!" }
```

```js
t('score', { count: 3 }); // 3 Punkte
t('wins', { name: 'Kim' });
```

`info` holds the texts for the start screen. A new language is one more file, for example `en.json`, in `src/shell/locales/` and in every game. `npm run check` says what is missing. The phone chooses the language itself, German is the fallback. Do not name a variable `t` in a place where you need a text.

## 3D and sounds

- `import THREE from '@console/three'` is already loaded and costs nothing extra. `three` and `three/addons/...` pack a second copy with addons into the game.
- `import { loadAudioPack, decodeBase64 } from '@console/audio'`: `await loadAudioPack('balloon', 'effects')` gives `{ name: base64 }` of all files in `assets/audio/effects/`. `fetch()` does not work in the app, because it opens the pages as local files.
- `import { PARTS } from '@console/avatar'`: colors of the player figure.
- Write down in `assets/SOURCES.md` where recordings come from.
- Always measure 3D games on a real iPhone, it computes the TV picture at the same time.

## Examples

| Game | Good example for |
|---|---|
| `fruit` | The pointer as a sword, no phone page, several players on one screen |
| `poker` | Secret cards on the phone, rules in `shared/`, computer opponents |
| `haunted` | Physics, light, sounds from the phone |
| `tennis` | Raw sensor data, own menu, everything split into small files |
