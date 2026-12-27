# How it all fits together

```
  iPhone screen              app (Swift)                 TV (AirPlay)
  phone.html   <-------->  MessageHub.swift  <-------->  tv.html
                                  |
                            PartyServer.swift
                                  |  wifi, WebSocket
                    guest.html in the browser or app of friends
```

All pages are web pages. Swift only does what a web page cannot: AirPlay, vibration, motion sensor, camera, network.

The **phone page decides everything**: which game runs, who takes part, what is stored. The TV page draws and runs the games.

## Building

`tools/build.mjs` turns `src/` into `ios/Console/Web/`: one HTML file per page and up to three scripts per game. A game script is a function `(stage, api)`, it only loads when the game starts.

| Import | Contents |
|---|---|
| `@console/game` | `stage` and `api` of the running game |
| `@console/i18n` | `t`, `language`, `formatNumber`, `translatePage`, with the texts of the game or of the shell |
| `@console/audio` | Loads sound packs |
| `@console/three` | three.js, shared by all |
| `@console/avatar` | Parts and colors of the figure |
| `@console/games` | List of all games, only for the shell |
| `@vendor/...` | Rapier (physics), QR code |

## Files of a page

`index.js` holds the page together. `state.js` has the values that several files change. Everything else has a file of its own with a sentence at the top saying what it is for.

## Messages

Every message is an object with a `topic`. A page sends with `emit()` in its `bridge.js`. The hub answers the topics it knows and passes the rest on to the other page, to its function `receive`.

**For the app** (`MessageHub.swift`, `PartyServer.swift`)

| topic | Fields |
|---|---|
| `haptics` | `effect`, `strength` |
| `phoneSound` | `game`, `name` |
| `sensor` | `isOn`, `rawData` |
| `sensorRest` | `isOn`: slow during the pause, so the alignment is kept |
| `darkness` | `isOn`: dims the phone |
| `frameLog` | `line`: how smoothly the game runs, see Measuring |
| `screenEdge` | `isOn`: the first pull at the top belongs to the game |
| `devices` | `isOn`: search for TVs and for parties |
| `scan` | `isOn`, `x`, `y`, `w`, `h`: camera at this place |
| `settings` | opens the iOS settings |
| `network` | starts the server for friends |
| `offer` | `isOn`, `name`, `code`: can be found by other consoles |
| `sendToGuest` | `id` (`*` for all), `m` |
| `admitGuest`, `dropGuest` | `id` |

**From the app to the phone page**, as calls of global functions: `televisions(isThere)`, `devices({ list, forbidden })`, `rounds({ list })`, `network({ topic: 'ready' | 'failed' | 'here' | 'gone' | 'from', … })`, `joinParty({ h, c })`, `cameraOn(problem)`, `code(text)`, `comeBack(true)`, `motionData([…])`.

**From the app to the TV page**: `pointer([x, y, z], ms)` and through `receive` the topics `battery`, `heat`, `tvName` (the AirPlay device, empty if unknown) and `guest`.

**Between phone and TV**: `pose` (how far the card is pulled up), `lineup`, `game`, `suspend`, `restart`, `leaving`, `roster`, `avatar`, `name`, `recenter`, `cursorMode`, `hover`, `picked`, `tap`, `soundKit`, `scoreState`, `highscore`, `gameMessage`.

## Friends

The phone of the host serves `guest.html` on port 8770 and holds the connections on port 8771. A friend may only send input to the TV after giving the right code from the QR code. Everything stays in the wifi. If a friend has the app, the page passes on to it with `konsole://mit?h=<address>&c=<code>`.

## Trying it out without an iPhone

Open `ios/Console/Web/phone.html` and `tv.html` in two windows of the same browser, they find each other. On the keyboard the arrow keys replace the swiping. With `npm run dev` and `phone.html?network` friends can join as well.

## What is stored

In `localStorage` of the phone page, always with a prefix: `player.…`, `guest.…`, `<game>.…`. `src/shared/storage-migration.js` takes over the German names from before the refactoring. It can go as soon as every phone has started the new version once.

## Measuring

While a game runs, the TV page writes down every ten seconds how many pictures came too late. The app keeps that in `Documents/frame-log.txt`. Reading it on the Mac:

```bash
xcrun devicectl device copy from --device <id> --domain-type appDataContainer --domain-identifier de.handykonsole.prototyp.neu --source Documents/frame-log.txt --destination .
```

It only measures the drawing. What gets lost on the way to the TV is not in there.

## Tests

`tests/*.mjs` open phone and TV in Chrome. Besides the operation they check what is easily overlooked when renaming: do all shaders compile, does every shader input get a value (`graphics`), does the browser understand all styles (`styles`), do the messages between the phones arrive (`party`).
