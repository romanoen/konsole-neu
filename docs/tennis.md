# Tennis

## Course of a match

- The score is written large in the middle after every point (`bigScore` in `tv/hud.js`), and the announcer says it. She only says scores, nothing else. The recordings are in `assets/audio/effects/call-*.m4a`, put together by `tools/build-announcer.py`. `announce()` in `phone/sounds.js` makes her sound as if she came from the loudspeakers of the hall.
- Warming up only happens the very first time, after calibrating, with new players or with the button "Einschlagen".
- On the court nothing lights up to show where the ball should go or will go. The target field, arrow and service box were removed on purpose.
- A match is always opened by the human player. Among friends it changes with a rematch. Before the first ball there are about 9 seconds of rest (`begin` in `tv/calibration.js`), then the ball waits in the hand for up to 15 seconds (`game.patience` in `tv/serve.js`).

## Courts

"Stadion / Strand" in the menu. Rules, control and flight of the ball are the same.

The beach is in `tv/beach.js` and `tv/beach/`: sea and sand in one shader, palms, parasols, boats, people. It is only built when somebody chooses it. The world slopes down slightly towards the outside and the camera looks a little higher, otherwise the horizon would lie above the picture. Instead of the stadium you hear the sea.

A further court: a file like `tv/beach.js`, then `setVenue` in `tv/graphics.js`, `VENUES` in the menu of the TV, one line in `phone/menu.js`, texts in `locales/`.

## Battery

Measured on 2026-12-26 on an iPhone 14 Pro, only the TV part during a rally: the graphics chip was busy 58 % of the time before, 31 to 45 % afterwards, both at 60 pictures/s. The consumption per hour can only be measured without a cable, that has not been done yet.

- **Dark phone:** during a rally the phone turns black after 4 s and goes down to 12 % brightness (`savePower` in `src/shell/phone/panel.js`, `ScreenDimmer.swift`). A game switches that on with `api.allowDarkScreen(true)`.
- **Resolution:** at most 1600 pixels wide, 1440 in low power mode, 1280 when hot, 1120 when critical (`WIDTHS` and `saveEnergy` in `tv/graphics/quality.js`).
- **Sensor:** during the pause it only runs with 4 values per second and reports nothing. Off is not possible, the alignment would be lost.
- **Menu:** 30 pictures/s. **Video walls:** 5 pictures/s. **Sky in the stadium:** computed once as a picture.
- **Figures:** in the game and in the menu they use a medium mesh with 40 % of the triangles (`tv/figures/medium-mesh.js`), the fine one only in close-ups.

## Tools

In `tools/`. The results are in Git, they are only needed after a change.

| Script | Makes |
|---|---|
| `build-hit-sounds.mjs` | all hits from one recording |
| `build-phone-sounds.mjs` | the sounds for the speaker of the phone, run after the first one |
| `build-announcer.py` | the announcements |
| `figures/build-meshes.mjs`, then `figures/build-medium-mesh.mjs` | the body parts, needs `meshoptimizer` |

## Delay of the TV

AirPlay shows everything late, measured on 2026-12-26 on the TV of the user: 214 ms. The game learns this value from the swings (`learned` in `state.js`), remembers it and lets the ring turn green earlier by that amount. That fixes the timing, but not the lost reaction time.

`giveTime` in `flight.js` therefore gives every ball that flies towards a human a minimum time: `reaction` in `LEVELS` plus the learned delay. It makes the ball fly longer, does not shrink the ring on such balls and does not learn from them. Balls out of reach after a dive stay fast. An attack vibrates at once instead of waiting for the picture.
