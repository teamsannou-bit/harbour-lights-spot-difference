// Harbour Lights 2: screenshot staging. With ?shot= in the URL the game skips
// the title screen and paints a fixed mid-play (or clear) moment, then sets
// window.__shotReady so a screenshot tool knows the frame is complete.
// Every shot shows the two panels side by side, red circles on the
// differences already found, several still unfound, and the counter. The
// staged scores and times are chosen to look like a real mid-game moment,
// not a fresh level: a few finds banked, most of the time still left.
//   ?shot=L1-play   Dawn Harbour, 3 of 7 found (4 left)
//   ?shot=L2-play   Snow Market Street, 2 of 7 found (5 left)
//   ?shot=L3-play   Firefly Garden, 4 of 7 found (3 left)
//   ?shot=L1-clear  Dawn Harbour, all 7 found, level-clear screen
import { DIFFS } from './scenes.js';

const SHOTS = {
  'L1-play': { level: 0, found: [0, 1, 4], screen: 'play' },
  'L2-play': { level: 1, found: [0, 3], screen: 'play' },
  'L3-play': { level: 2, found: [0, 1, 2, 4], screen: 'play' },
  'L1-clear': { level: 0, found: [0, 1, 2, 3, 4, 5, 6], screen: 'clear' },
};

/** Read ?shot= from the URL; null when the game runs normally. */
export function shotFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const name = params.get('shot');
  if (name === null || !(name in SHOTS)) return null;
  return { name, ...SHOTS[name] };
}

/** Put a fresh world into the staged state for the shot. */
export function stageShot(world, shot) {
  world.startLevel(shot.level);
  for (const i of shot.found) world.state.found.add(i);
  world.state.totalFound = shot.found.length;
  world.state.score = shot.found.length * 100;
  world.state.timeLeft = 180 - shot.found.length * 17 - 31;
  if (shot.screen === 'clear') {
    world.state.screen = 'clear';
    world.state.cleared[shot.level] = true;
    world.state.score = 7 * 100 + 240; // seven finds plus the time bonus
    world.state.timeLeft = 24;
    world.state.message = 'Level clear! Time bonus +240.';
  } else {
    const names = shot.found.map((i) => DIFFS[shot.level][i].name);
    world.state.message = `Nice! ${names[names.length - 1][0].toUpperCase()}${names[names.length - 1].slice(1)}.`;
  }
}
