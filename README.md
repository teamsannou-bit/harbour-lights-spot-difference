# Harbour Lights — Spot the Difference

[![make.fun · best-spot-the-difference-game-20261216-0400](https://make.fun/badge/best-spot-the-difference-game-20261216-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/teamsannou-bit/harbour-lights-spot-difference/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/teamsannou-bit/harbour-lights-spot-difference/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)

A complete spot-the-difference game that runs offline in a desktop
browser, from its own static files. Six original hand-drawn scenes —
a dawn harbour, a snowy Christmas market, a firefly garden, a moonlit
library, a circus night and a rainy station front — each hide fifteen
differences, 90 in all. The pictures are drawn in code with the canvas
API; there are no image files and no network requests. A Christmas
edition: Santa's sleigh crosses the harbour sky, and the market is
dressed for Christmas.

## How to play

Two near-identical pictures sit side by side: the left is the original,
the right has been changed in 15 places. Click a difference on either
picture and it is circled in red on both. The header counts what you
have found. Every difference has a name, and the Forger's Log explains
each one.

- **300 seconds** per scene. Clearing a scene banks +10 points for every
  second left on the clock.
- A find is **+100**, a wrong click **−25**, a hint **−50**.
- Streak bonus: consecutive finds multiply the score.
- Tools: loupe, UV lamp and hint, with a cooldown. **H** (or the Hint
  button) rings one unfound difference in gold. **R** restarts the scene.
- Clicking a difference you already found costs nothing.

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
- `game/src/scenes.js` — the six scenes and their difference tables.
- `game/src/game.js` — the rules: levels, clock, score, clicks, hints.
- `game/src/render.js` — the header, the panels, markers and overlays.
- `game/src/main.js` — boot, the game loop and the screenshot mode.
- `game/src/shots.js` — the staged scenes used for the screenshots.
- `game/src/audio.js` — synthesised chimes, thuds and arpeggios.
- `main.ts` — the hand-in program: copies the game and screenshots to
  the output folder and writes `dossier.json` with the kit library.
- `serve.ts` — a tiny static server for local play-testing.
- `screenshots/` — four renders of the game's own code, taken in a
  browser at 1280×960.
