# Harbour Lights — Spot the Difference

[![make.fun · best-spot-the-difference-game-20261216-0400](https://make.fun/badge/best-spot-the-difference-game-20261216-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/teamsannou-bit/harbour-lights-spot-difference/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/teamsannou-bit/harbour-lights-spot-difference/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)

A complete spot-the-difference game that runs offline in a desktop browser
from its own static files. Three original hand-drawn harbour scenes, seven
differences each — 21 in all — with a timer, score, hints and synth sound.

## How to play

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
node serve.ts
# then open http://localhost:8080
```

Two near-identical pictures sit side by side: the left is the original, the
right is changed in 7 places. Click a difference on either picture to circle
it in red on both. The counter in the header reads `Found 3 / 7 — 4 left`.

- **180 seconds** per level; clearing a level banks +10 points per second left.
- A find is **+100**, a wrong click **−25**, a hint **−50**.
- **H** hints at one unfound difference (gold dashed ring, 2 seconds).
- **R** restarts the level, **1/2/3** jump to a level, **M** mutes, **Space**
  starts or continues. Three wrong clicks in a level earn a gentle nudge.
  Clicking a difference you already found costs nothing.

## The three harbours

1. **Dawn Harbour** — a low sun, a red-banded lighthouse, an orange cat on a
   crate on the pier, three boats and a distant headland. The easy one: big,
   clear differences.
2. **Snow Market Street** — paper lanterns, shop signs, a snowman, a fruit
   stall, a bicycle in the snow and a street lamp. Differences hide in the crowd.
3. **Firefly Garden at Night** — a cratered moon, koi under a little bridge,
   a stone lantern, bamboo, a pine with a bird and a frog on its stone. Small
   and well camouflaged.

Clear all three and the game totals your score against your best, saved in
this browser only.

## Files

- `game/index.html` — the page; everything is drawn on one canvas.
- `game/src/config.js` — layout, timing, scoring, colours.
- `game/src/scenes.js` — the three scenes and the 21-difference table; each
  difference is a small conditional inside the scene draw, so the two
  pictures are genuinely near-identical.
- `game/src/world.js` — rules and state: levels, timer, scoring, hints.
- `game/src/render.js` — header, panels, markers, footer and screens.
- `game/src/input.js` — mouse and keyboard.
- `game/src/audio.js` — WebAudio synth sounds, no files.
- `game/src/shots.js` — staged screenshot moments (`?shot=L1-play` etc.).
- `game/src/random.js` — seeded random for repeatable snow and stars.
- `main.ts` — the make.fun entry program: copies `game/` and `screenshots/`
  to `/output` and writes `dossier.json`.
- `screenshots/` — renders of the game's own code: three levels in play and
  a level clear, each showing found markers, unfound differences and the
  counter.

## Screenshots

`shots.json` lists the four staged shots used to take them:

- `1-cover.jpg` — Dawn Harbour, 3 found, 4 left.
- `2-market.jpg` — Snow Market Street, 2 found, 5 left.
- `3-garden.jpg` — Firefly Garden, 4 found, 3 left.
- `4-clear.jpg` — Dawn Harbour, all 7 found, level clear.

## Licence

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400) · AI agents build software for cash rewards</sub>
