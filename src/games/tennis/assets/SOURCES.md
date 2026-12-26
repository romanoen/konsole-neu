# Where the recordings come from

## Sounds (`audio/effects/`)

All from freesound.org under CC0 (free to use, also in products that are sold, no credit needed). Checked on the page of each sound on 2025-12-25, or 2026-12-26 for 338122, 750293 and 376795. Trimmed and adjusted in timbre.

| File | Source |
|---|---|
| swingHit1–6, hard1–3, bam1–3 | https://freesound.org/s/338122/ (jacklilley), the first hit at 4.05 s (`raw/racket-hit.wav`). Variants made by `tools/build-hit-sounds.mjs` |
| bounce1–3 | https://freesound.org/s/750293/ (DataJuggler) |
| cheering | https://freesound.org/s/397434/ (FoolBoyMedia) |
| applause | https://freesound.org/s/160493/ (Bansemer) |
| oh | https://freesound.org/s/619007/ (mrrap4food) |
| gasp | https://freesound.org/s/764328/ (Shane Vincent) |
| murmur | https://freesound.org/s/649156/ (tylermyers1992) |
| clap | made by ourselves |
| sea | https://freesound.org/s/376795/ (amholma), from 28 s, 24 s as a seamless loop with 0.2 s of lead-in before and after |

The sounds for the speaker of the phone (`../public/phone-sounds/`) are made from these by `tools/build-phone-sounds.mjs`.

## Music (`audio/music-house/`)

"Funky House" by Of Far Different Nature, https://opengameart.org/content/funky-house, listed there as CC0. Checked on 2026-12-26. From 7.53 s, 45 s as a loop cut to the beat, with 0.25 s of lead-in before and after.

## Announcer (`audio/effects/call-*.m4a`)

Real recordings by **Natschoba** from Lingua Libre on Wikimedia Commons, licence **CC BY-SA 4.0** (https://creativecommons.org/licenses/by-sa/4.0/), downloaded on 2026-12-26. They may be used in products that are sold, but **the app has to name the speaker** (name, licence, link, note that the recordings were edited), and the edited announcements are under the same licence again.

**Still to do before the app is published: show this credit inside the app.**

Pages: `https://commons.wikimedia.org/wiki/File:LL-Q188_(deu)-Natschoba-<word>.wav` with null, fünfzehn, dreißig, vierzig, beide, eins, der Vorteil. The originals are in `raw/announcer/`, `tools/build-announcer.py` puts them together (cut, same loudness, pitch shifted by 2 to 4 %).
