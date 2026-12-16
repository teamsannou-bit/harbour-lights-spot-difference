// Harbour Lights 2: the game's rules and state, with no drawing and no
// browser in it. One play session runs the three levels in order, 7
// differences each. Screens: 'title' | 'play' | 'clear' | 'timeup' |
// 'allclear'. click() takes field coordinates (1280x720 space) and returns
// what happened, so the caller can play the matching sound without the
// world knowing about screens.
import { DIFFS } from './scenes.js';
import { HINT_SECONDS, LEVEL_SECONDS, MISTAKE_NUDGE, PANEL, PANEL_RIGHT_X, SCORE, WRONG_FLASH_SECONDS } from './config.js';

export const EVENT_NONE = 0;
export const EVENT_FOUND = 1;
export const EVENT_WRONG = 2;
export const EVENT_CLEAR = 4;
export const EVENT_TIMEUP = 8;

export function createWorld() {
  const state = {
    screen: 'title',
    level: 0,
    found: new Set(),
    score: 0,
    best: 0,
    mistakes: 0,
    timeLeft: LEVEL_SECONDS,
    hint: null, // { index, left } — a diff the hint is circling, and seconds left
    wrongFlash: null, // { x, y, left } — where a wrong click flashed, in field coords
    message: '',
    nudge: false,
    cleared: [false, false, false],
    totalFound: 0,
  };

  function startLevel(level) {
    state.level = level;
    state.found = new Set();
    state.mistakes = 0;
    state.timeLeft = LEVEL_SECONDS;
    state.hint = null;
    state.wrongFlash = null;
    state.message = 'Find 7 differences — click either picture.';
    state.nudge = false;
    state.screen = 'play';
  }

  function startGame() {
    state.score = 0;
    state.totalFound = 0;
    state.cleared = [false, false, false];
    startLevel(0);
  }

  /** Advance the timer and the hint / flash animations by dt seconds. */
  function tick(dt) {
    if (state.hint !== null) {
      state.hint.left -= dt;
      if (state.hint.left <= 0) state.hint = null;
    }
    if (state.wrongFlash !== null) {
      state.wrongFlash.left -= dt;
      if (state.wrongFlash.left <= 0) state.wrongFlash = null;
    }
    if (state.screen !== 'play') return EVENT_NONE;
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      state.screen = 'timeup';
      state.message = 'Time ran out — the harbour waits. Try again?';
      return EVENT_TIMEUP;
    }
    return EVENT_NONE;
  }

  /** Which panel (0 left, 1 right, -1 none) holds field point (x, y)? */
  function panelAt(x, y) {
    if (y < PANEL.y || y > PANEL.y + PANEL.height) return -1;
    if (x >= PANEL.x && x <= PANEL.x + PANEL.width) return 0;
    if (x >= PANEL_RIGHT_X && x <= PANEL_RIGHT_X + PANEL.width) return 1;
    return -1;
  }

  /** A click in field coordinates. Returns an event flag; sets state.message.
   *  One click can only find one difference — the nearest one within its
   *  radius — and a click on an already-found difference does nothing at all. */
  function click(x, y) {
    if (state.screen !== 'play') return EVENT_NONE;
    const panel = panelAt(x, y);
    if (panel === -1) return EVENT_NONE;
    const localX = x - (panel === 0 ? PANEL.x : PANEL_RIGHT_X);
    const localY = y - PANEL.y;
    const diffs = DIFFS[state.level];
    // A click on a difference already found does nothing at all — no
    // penalty, no flash. Only unfound differences can be found or missed.
    for (const i of state.found) {
      if (Math.hypot(diffs[i].x - localX, diffs[i].y - localY) <= diffs[i].r) return EVENT_NONE;
    }
    let nearest = -1;
    let nearestDist = Infinity;
    for (let i = 0; i < diffs.length; i += 1) {
      if (state.found.has(i)) continue;
      const d = Math.hypot(diffs[i].x - localX, diffs[i].y - localY);
      if (d <= diffs[i].r && d < nearestDist) {
        nearest = i;
        nearestDist = d;
      }
    }
    if (nearest !== -1) {
      state.found.add(nearest);
      state.totalFound += 1;
      state.score += SCORE.find;
      state.message = `Nice! ${capitalize(diffs[nearest].name)}.`;
      if (state.found.size === diffs.length) {
        const bonus = Math.ceil(state.timeLeft) * SCORE.timeBonus;
        state.score += bonus;
        state.cleared[state.level] = true;
        state.message = `Level clear! Time bonus +${bonus}.`;
        state.screen = state.level === 2 ? 'allclear' : 'clear';
        return EVENT_FOUND | EVENT_CLEAR;
      }
      return EVENT_FOUND;
    }
    state.score = Math.max(0, state.score + SCORE.wrong);
    state.mistakes += 1;
    state.wrongFlash = { x, y, left: WRONG_FLASH_SECONDS };
    state.message = 'Not quite — look closely…';
    if (state.mistakes >= MISTAKE_NUDGE) state.nudge = true;
    return EVENT_WRONG;
  }

  /** Circle one unfound difference faintly for a while, at a points cost. */
  function hint() {
    if (state.screen !== 'play') return EVENT_NONE;
    const diffs = DIFFS[state.level];
    const unfound = diffs.map((d, i) => i).filter((i) => !state.found.has(i));
    if (unfound.length === 0) return EVENT_NONE;
    const pick = unfound[Math.floor(Math.random() * unfound.length)];
    state.hint = { index: pick, left: HINT_SECONDS };
    state.score = Math.max(0, state.score + SCORE.hint);
    state.message = `Hint: look near "${diffs[pick].name}"… (−50 pts)`;
    return EVENT_NONE;
  }

  function nextLevel() {
    if (state.screen === 'clear' && state.level < 2) startLevel(state.level + 1);
  }

  function retryLevel() {
    startLevel(state.level);
  }

  function backToTitle() {
    state.screen = 'title';
    state.message = '';
  }

  function foundCount() {
    return state.found.size;
  }

  function totalDiffs() {
    return DIFFS[state.level].length;
  }

  return {
    state, startGame, startLevel, tick, click, hint, nextLevel, retryLevel,
    backToTitle, foundCount, totalDiffs,
  };
}

function capitalize(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
