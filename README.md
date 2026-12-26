# Konsole

A game console without a console: the iPhone is the controller, the TV shows the game via AirPlay. Friends join with their own phone by scanning a QR code.

On the iPhone the app is called "Konsole Neu". The code is in English, everything the players see comes from language packs (German so far).

## Start

```bash
npm install          # once
npm run build        # src/ -> ios/Console/Web/
open ios/Console.xcodeproj
```

Then choose the iPhone in Xcode and press the start button. `ios/Console/Web/` is generated and not in Git, so **build before you press start in Xcode**.

| Command | What it does |
|---|---|
| `npm run build` | Builds the web pages of the app |
| `npm run watch` | Builds again after every change |
| `npm run new-game -- my-game "Mein Spiel"` | Creates a new game that can be played at once |
| `npm run check` | Are all texts, languages and pictures there? Does the poker opponent play sensibly? |
| `npm test` | Operates phone and TV in Chrome like a person would. `npm run build:debug && node tests/run.mjs tennis` runs only some tests |
| `npm run dev` | Server for trying out friends on the Mac |

## Where is what

```
src/
  shell/        the console itself: start screen, connecting, friends, pause
    phone/        page on the iPhone
    tv/           page on the TV
    guest/        page for friends in the browser
    locales/      its texts, one file per language
  games/        one folder per game, found automatically
    _template/    the starting point for new games
  avatar/       the figure of the players
  shared/       sounds, language packs, used by everything
ios/            the app: connects the pages, vibration, sensors, network
tools/          build, checks, new game, dev server
tests/          tests in Chrome
vendor/         three.js, Rapier, QR code
```

## Read on

- [Creating a game](docs/creating-a-game.md)
- [How it all fits together](docs/architecture.md): pages, messages, language packs
- [How it is operated](docs/controls.md): the gestures and why they are like this
- Details: [Tennis](docs/tennis.md) (courts, announcer, battery), [Haunted](docs/haunted.md)

## Before publishing

The announcer in tennis is a real voice under CC BY-SA 4.0. The app has to name her, that is still missing: [SOURCES.md](src/games/tennis/assets/SOURCES.md).
