# Haunted ("Spuk")

The players are the ghosts of a villa and scare the burglars away. The game contains lightning and sudden loud scares.

| On the phone | Effect |
|---|---|
| Move the phone | Point |
| Hold the thumb anywhere | Grab |
| Turn the wrist | Turn the object |
| Slide the thumb up or down | Move it back or forward |
| Swing and let go | Throw |
| Phone to the ear | Hear thoughts |
| Double tap | Hand to the middle |

`tv/index.js` is the course of the game, `tv/burglar.js` the behavior and the difficulty, `tv/world.js` room, furniture and light, `tv/people.js` figures and hands, `tv/audio.js` decides from which depth voices move from the TV to the phones.

`tv/index.js` and `tv/world.js` each consist of one very large function and are the last two files that have not been split yet.
