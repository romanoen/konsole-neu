# How it is operated

**Start screen**

| Gesture | Effect |
|---|---|
| Swipe sideways | Move the selection |
| Tap or swipe up | Send the game to the TV |
| Hold the thumb | Cursor on the TV. When you let go the card it points at stays selected, nothing starts |

**In a game**

| Gesture | Effect |
|---|---|
| Swipe down | Fetches the game back and leads to the start screen. It is paused, not ended |
| "Pause" button at the bottom | Pause. If the thumb rests on it for longer than 0.6 s it does not count |

Afterwards the card says "Weiterspielen", and there is a countdown before the game goes on. Only one game can be paused at a time. Whoever starts another one is asked once. If the TV disconnects or the app is closed, the paused game is gone.

**Menus inside games** are visible buttons on the phone, without swiping and without the cursor. The TV only shows what is selected. All important buttons are at the bottom, within reach of the thumb.

"Beim Halten / Immer an" at the bottom of the start screen switches when the cursor is there. It is only for comparing and goes as soon as the decision is made (`#mode` in `src/shell/phone`).

| Place | Task |
|---|---|
| `src/shell/phone/cursor.js` | Cursor on and off |
| `src/shell/phone/history.js` | Order of the games: last played, the others, "coming soon" |
| `src/shell/phone/index.js` | Swiping, starting, pausing, continuing |
| `src/shell/tv/pointer.js` | Position of the cursor, middle, `Magnet` |
| `src/shell/tv/game-runner.js` | Loads, pauses and ends games |
| `isInGame` in `ios/Console/WebPage.swift` | In a game the notification center only comes at the second pull |
