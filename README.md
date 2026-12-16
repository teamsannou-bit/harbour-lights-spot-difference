# Harbour Lights — Spot the Difference

[![make.fun · best-spot-the-difference-game-20261216-0400](https://make.fun/badge/best-spot-the-difference-game-20261216-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/teamsannou-bit/harbour-lights-spot-difference/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/teamsannou-bit/harbour-lights-spot-difference/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)

A complete spot-the-difference game that runs offline in a desktop
browser, from its own static files. Three original hand-drawn scenes —
a dawn harbour, a snowy market street and a firefly garden at night —
each hide seven differences, 21 in all. The pictures are drawn in code
with the canvas API; there are no image files and no network requests.

## How to play

Two near-identical pictures sit side by side: the left is the original,
the right has been changed in 7 places. Click a difference on either
picture and it is circled in red on both. The header counts what you
have found: `Found 3 / 7 — 4 left`.

- **180 seconds** per scene. Clearing a scene banks +10 points for every
  second left on the clock.
- A find is **+100**, a wrong click **−25**, a hint **−50**.
- **H** (or the Hint button) rings one unfound difference in gold for
  two seconds. **R** restarts the scene. **1 / 2 / 3** jump between
  scenes. **M** mutes the sound. **Space** starts or continues.
- Clicking a difference you already found costs nothing. Three wrong
  clicks in a scene earn a gentle nudge to look at the small details.

## Running it

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
node serve.ts
# then open http://localhost:8080
```

Sounds are synthesised with the Web Audio API, so there are no audio
files to load. Your best score is kept in the browser's local storage.

## Layout

- `game/index.html` — the page and its canvas.
- `game/src/util.js` — a seeded random stream and small drawing helpers.
- `game/src/pictures.js` — the three scenes and their difference tables.
- `game/src/state.js` — the rules: levels, clock, score, clicks, hints.
- `game/src/paint.js` — the header, the panels, markers and overlays.
- `game/src/keys.js` — mouse and keyboard input, as plain intents.
- `game/src/sound.js` — synthesised chimes, thuds and arpeggios.
- `game/src/shots.js` — the staged scenes used for the screenshots.
- `game/src/main.js` — boot, the game loop and the screenshot mode.
- `main.ts` — the hand-in program: copies the game and screenshots to
  the output folder and writes `dossier.json` with the kit library.
- `serve.ts` — a tiny static server for local play-testing.
- `screenshots/` — four renders of the game's own code, taken in a
  browser at 1280×720. The first by name is the cover: the dawn harbour
  mid-game, three differences found and four still to find.
