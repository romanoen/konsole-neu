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

| Script                                                           | Makes                                                            |
| ---------------------------------------------------------------- | ---------------------------------------------------------------- |
| `build-hit-sounds.mjs`                                           | all hits from one recording                                      |
| `build-phone-sounds.mjs`                                         | the sounds for the speaker of the phone, run after the first one |
| `build-announcer.py`                                             | the announcements                                                |
| `figures/build-meshes.mjs`, then `figures/build-medium-mesh.mjs` | the body parts, needs `meshoptimizer`                            |

## Doubles

The default. Whoever has no teammate plays both figures (`shareFigures` in `tv/players.js`), also a friend on the other side. One stands at the net, the other one covers the baseline.

**The ball simply comes over, and your timing decides who takes it** (`tv/net-play.js`), as in the game of the Switch:

- `offerEarly` works out for every ball when and where the figure at the net could volley it (`shot.early`). Not for serves, winners, balls over its head or far on the other side.
- Swing when it passes the net figure and that one hits (`swungAtNet`). Let it pass and the one at the baseline gets it. There is no chance in it.
- The figure at the net always runs for the ball and winds up (`runToNet`), so you can see that you may take it. The ring appears there first and moves to the back once the ball has passed.
- Only short and high balls belong to the net figure alone, nobody else would get there (`foeShoots` in `tv/opponent.js`).
- The computer at the net plays by the same idea: it catches balls that pass closely, hard ones less often (`playShot` in `tv/swing.js`).

The server and the one who returns are at the back, the others at the net. That changes with every point. Both rackets follow the phone, both figures share one power charge. If a friend plays in your team, everybody has one figure and you stand side by side.

## Serve

Every swing brings the ball over (`applySwing` and `applyShape` in `tv/swing.js`, tests in `tennis-easy-serve`):

- Raising the phone starts the toss. A swing with the ball still in the hand does it as well, the ball is then hit at the top.
- Timing only decides how fast the serve gets. Whoever hits when the ring turns green and whoever hits when they see the ball at the top, later by the delay of the TV, are both right. Before, the second group hit the net.
- Only the computer still makes faults at the serve.

## Direction of the phone

Swings are only recognized if the phone knows where the TV is (`align` in `phone/swing.js`). In the menu the sensor is off and starts with an arbitrary direction afterwards, so it is aligned before every match: the host while pointing at the TV after starting, guests with a tap ("Zeig auf den Fernseher", `phone/guest-role.js`). The match waits up to 20 seconds for that tap.

## Pace

Measured on 2026-12-27 from a video of Nintendo Switch Sports, by the sound of the hits. Seconds from racket to racket:

|                      | Reference  | Before       | Now                            |
| -------------------- | ---------- | ------------ | ------------------------------ |
| your ball            | 1.2 to 1.5 | 0.45 to 1.0  | 1.15 to 1.45, rocket serve 1.3 |
| ball of the opponent | 1.0 to 2.0 | 0.83 to 1.05 | 1.0 to 1.5                     |
| toss at the serve    | 0.83       | 0.93         | 0.93                           |

- `tempo` in `state.js` is 1 and does not rise in long rallies. It used to be 1.25 and went up to 1.56.
- `flightTime` in `shot.js` says how long your ball flies at least. `giveTime` in `flight.js` stretches the flight.
- Whether the opponent reaches a ball is decided before that, with the short times in `shot.js`. That keeps winners possible.
- Smashes that nobody can reach stay fast.

## Excitement

Counted with a virtual player on 2026-12-27: more than half of the points ended because the opponent simply hit the net or out, often after one to three shots. Nobody enjoys that, so:

- Most mistakes of the opponent become a high ball that you have to smash yourself (`step` in `rally.js`). In the first shots of a rally that is always so.
- A clean ball taken early at the net puts the other side under pressure and soon brings a ball to smash (`playShot` in `swing.js`).
- A hard ball is clearly faster than a soft one: 1.0 to 1.5 s (`flightTime` in `shot.js`). Balls towards you keep their minimum time.
- 2.3 s between two points instead of 2.9.

## Delay of the TV

Things move by an even clock (`src/shell/tv/steady-clock.js`), not by the time at which the page happens to start computing. Before, that differed by a few milliseconds from picture to picture, and the ball jumped unevenly at 60 pictures/s. The resolution also goes down as soon as more than 2.5 % of the pictures are late (`adapt` in `quality.js`), the average alone does not show them.

### A calm picture for AirPlay

A lone ball on a plain background runs smoothly over AirPlay, the game did not (tested on the TV on 2026-12-27), although the iPhone drew both cleanly. The difference is how much of the picture changes. The same rally as an H.264 video at constant quality (1080p60):

|                                               | average   | highest quarter of a second |
| --------------------------------------------- | --------- | --------------------------- |
| camera follows, crowd moves                   | 12 Mbit/s | 20 Mbit/s                   |
| camera stands still, crowd moves              | about 8   | 18                          |
| camera and crowd stand still during the rally | 5.4       | 7.4                         |

So `standsStill` in `tv/camera.js` keeps the camera in one place where it sees the whole court, without zoom or swinging at hits, and `updateStage()` stops the crowd during rallies. It can still be heard, and it jumps up when the point is over. In split screen the cameras still follow. On the TV of the user this is clearly smoother than before (2026-12-27).

The picture never stops or slows down when a ball is hit. There used to be a short freeze for impact (30 to 90 ms), slow motion and a shaking camera. Together with the delay that looked like stuttering. Force now comes from vibration, sound, trail and sparks.

Hard hits do not change the whole picture either (no darkening, no speed lines, no zoom). The frame log of 2026-12-27 shows about 60 pictures/s on the iPhone with single ones up to 46 ms late, so stronger stutter most likely arises on the way to the TV, and such effects are the hardest for a video stream.

AirPlay shows everything late, measured on 2026-12-26 on the TV of the user: 214 ms. The game learns this value from the swings (`learned` in `state.js`), remembers it for each TV by its AirPlay name (`tennis.delays`, `useTv`) and lets the ring turn green earlier by that amount. That fixes the timing, but not the lost reaction time.

Many people swing when they see the ball, not when the ring turns green, so they are late by the delay on every shot. `habit` (`recordTiming` in `swing.js`) is the median of how late the last seven swings of a player were, and the window for a good hit moves along with it (`compensation`). The ball waits at the racket for that long.

`giveTime` in `flight.js` therefore gives every ball that flies towards a human a minimum time: `reaction` in `LEVELS` plus the learned delay. It makes the ball fly longer and does not shrink the ring on such balls. Balls out of reach after a dive stay fast. An attack vibrates at once instead of waiting for the picture.
