// The staged scenes behind ?shot=.... Each one takes a fresh game, plays
// it forward by finding a fixed set of differences, and leaves it in a
// state worth photographing: markers on the found differences, several
// still unfound, and the counter showing how many remain. The same seed
// always gives the same frame, because the pictures are drawn from a
// seeded stream and the found sets below are fixed.

import { SCENES } from './pictures.js';
import { clickAt, startLevel } from './state.js';

// level, found indices, seconds left on the clock, score shown.
const SHOTS = {
  'L1-play': { level: 0, found: [0, 1, 4], timeLeft: 98, score: 300 },
  'L2-play': { level: 1, found: [0, 2], timeLeft: 121, score: 200 },
  'L3-play': { level: 2, found: [0, 1, 2, 5], timeLeft: 74, score: 400 },
  'L1-clear': { level: 0, found: [0, 1, 2, 3, 4, 5, 6], timeLeft: 63, score: 1330 },
};

export function stageShot(name, game) {
  const spec = SHOTS[name] || SHOTS['L1-play'];
  startLevel(game, spec.level);
  game.timeLeft = spec.timeLeft;
  game.score = 0;
  for (const i of spec.found) {
    const d = SCENES[spec.level].diffs[i];
    clickAt(game, d.x, d.y);
  }
  // The score shown is the staged total (for the clear shot that already
  // includes the time bonus the clicks banked).
  game.score = spec.score;
  game.screen = name === 'L1-clear' ? 'clear' : 'play';
  return game;
}

export function shotNames() {
  return Object.keys(SHOTS);
}
