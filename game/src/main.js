// Harbour Lights 2: boot and the game loop. The canvas holds the fixed
// 1280x720 field and scales to the window; the loop steps the timer on a
// fixed clock and redraws every frame. With ?shot= in the URL the game
// paints a staged screenshot moment instead (see shots.js) and flags
// window.__shotReady.
import { BEST_KEY, FIELD } from './config.js';
import { createWorld } from './world.js';
import { render } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { shotFromUrl, stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = FIELD.width;
canvas.height = FIELD.height;

const world = createWorld();
const audio = createAudio();
const status = document.getElementById('status');
// Screen readers hear each screen change through the status line.
createInput(canvas, world, audio, (screen) => {
  const names = { play: 'Playing.', clear: 'Level clear.', timeup: "Time's up.", allclear: 'All harbours cleared!' };
  if (status !== null) status.textContent = names[screen] ?? '';
});

function loadBest() {
  try {
    world.state.best = Number(window.localStorage.getItem(BEST_KEY) ?? 0) || 0;
  } catch {
    world.state.best = 0;
  }
}

function saveBest() {
  try {
    if (world.state.score > world.state.best) {
      world.state.best = world.state.score;
      window.localStorage.setItem(BEST_KEY, String(world.state.best));
    }
  } catch {
    // Private mode or no storage: the game plays on without a saved best.
  }
}

loadBest();

const shot = shotFromUrl();
if (shot !== null) {
  stageShot(world, shot);
  render(ctx, world);
  window.__shotReady = true;
} else {
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const events = world.tick(dt);
    if (events & 8) audio.playWrong(); // the low thud also marks time running out
    if (world.state.screen === 'allclear' || world.state.screen === 'clear') saveBest();
    render(ctx, world);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
