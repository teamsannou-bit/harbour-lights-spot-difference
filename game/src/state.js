// The rules, with no drawing and no browser in them: which level is being
// played, what has been found, the clock, the score and the screens. The
// renderer reads this state and paints it; the input layer calls the
// functions below. Everything here runs in plain Node too, which is what
// the logic test uses.

import { SCENES } from './pictures.js';

export const FIND_POINTS = 100;
export const WRONG_POINTS = 25;
export const HINT_POINTS = 50;
export const TIME_BONUS_PER_SECOND = 10;
export const LEVEL_SECONDS = 180;
export const DIFFS_PER_LEVEL = 7;

export function newGame() {
  return {
    screen: 'title', // title | play | clear | timeup | done
    level: 0,
    found: SCENES.map(() => Array(DIFFS_PER_LEVEL).fill(false)),
    score: 0,
    mistakes: 0,
    timeLeft: LEVEL_SECONDS,
    message: 'Click a difference on either picture.',
    hintSpot: null, // {x, y, r, until} in panel-local coords, or null
    wrongSpot: null, // {x, y, until} in panel-local coords, or null
    clock: 0, // seconds since the game started, for flash timing
    best: 0,
  };
}

export function foundCount(game) {
  return game.found[game.level].filter(Boolean).length;
}

export function diffsLeft(game) {
  return DIFFS_PER_LEVEL - foundCount(game);
}

export function startLevel(game, level) {
  game.level = level;
  game.found[level] = Array(DIFFS_PER_LEVEL).fill(false);
  game.mistakes = 0;
  game.timeLeft = LEVEL_SECONDS;
  game.hintSpot = null;
  game.wrongSpot = null;
  game.message = `Find all 7 differences in ${SCENES[level].name}.`;
  game.screen = 'play';
}

export function beginGame(game) {
  game.score = 0;
  startLevel(game, 0);
}

export function advance(game) {
  if (game.level + 1 >= SCENES.length) {
    game.screen = 'done';
    game.message = 'You found every difference in all three scenes!';
  } else {
    startLevel(game, game.level + 1);
  }
}

// One frame of clock. Returns 'timeup' when the level runs out.
export function tick(game, dt) {
  if (game.screen !== 'play') return null;
  game.clock += dt;
  game.timeLeft -= dt;
  if (game.hintSpot && game.clock > game.hintSpot.until) game.hintSpot = null;
  if (game.wrongSpot && game.clock > game.wrongSpot.until) game.wrongSpot = null;
  if (game.timeLeft <= 0) {
    game.timeLeft = 0;
    game.screen = 'timeup';
    game.message = 'Time ran out. Try this scene again.';
    return 'timeup';
  }
  return null;
}

// A click at panel-local coords (x, y) on either picture. Returns the
// difference found, or null for a miss. Re-clicking a found difference
// costs nothing.
export function clickAt(game, x, y) {
  if (game.screen !== 'play') return null;
  const diffs = SCENES[game.level].diffs;
  // A click on a difference already found is just a second look: it
  // costs nothing and finds nothing new.
  for (let i = 0; i < diffs.length; i += 1) {
    if (!game.found[game.level][i]) continue;
    const dx = x - diffs[i].x;
    const dy = y - diffs[i].y;
    if (Math.sqrt(dx * dx + dy * dy) <= diffs[i].r) {
      return { index: i, diff: diffs[i], already: true };
    }
  }
  let best = -1;
  let bestDist = Infinity;
  for (let i = 0; i < diffs.length; i += 1) {
    if (game.found[game.level][i]) continue;
    const dx = x - diffs[i].x;
    const dy = y - diffs[i].y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d <= diffs[i].r && d < bestDist) {
      best = i;
      bestDist = d;
    }
  }
  if (best >= 0) {
    game.found[game.level][best] = true;
    game.score += FIND_POINTS;
    game.message = `Nice! ${diffs[best].note}`;
    if (foundCount(game) === DIFFS_PER_LEVEL) {
      const bonus = Math.ceil(game.timeLeft) * TIME_BONUS_PER_SECOND;
      game.score += bonus;
      game.message = `Scene clear! Time bonus +${bonus}.`;
      game.screen = 'clear';
    }
    return { index: best, diff: diffs[best] };
  }
  game.score = Math.max(0, game.score - WRONG_POINTS);
  game.mistakes += 1;
  game.wrongSpot = { x, y, until: game.clock + 0.6 };
  game.message = game.mistakes >= 3
    ? 'Three misses — look closely at the small details.'
    : 'Not quite. That spot is the same in both pictures.';
  return null;
}

// Circle one unfound difference in gold for two seconds, for a fee.
export function useHint(game) {
  if (game.screen !== 'play') return null;
  const diffs = SCENES[game.level].diffs;
  for (let i = 0; i < diffs.length; i += 1) {
    if (game.found[game.level][i]) continue;
    game.score = Math.max(0, game.score - HINT_POINTS);
    game.hintSpot = { x: diffs[i].x, y: diffs[i].y, r: diffs[i].r, until: game.clock + 2 };
    game.message = `Hint: look near the ${diffs[i].name.toLowerCase()}.`;
    return diffs[i];
  }
  return null;
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

// How the level dots read in the header: filled for finished scenes,
// the current one half-lit is handled by the painter.
export function levelDots(game) {
  return SCENES.map((scene, i) => ({
    name: scene.name,
    done: i < game.level || (i === game.level && game.screen === 'clear'),
    current: i === game.level,
  }));
}
