// main.js — Boot the Forger's Gallery: wire the DOM, the canvas, keys and tools.
import { createGame } from './game.js';
import { applyShotPreset } from './shots.js';

const $ = (id) => document.getElementById(id);

const ui = {
  score: $('score'), multiplier: $('multiplier'), timer: $('timer'),
  counter: $('counter'), sceneName: $('scene-name'), sceneSub: $('scene-sub'),
  combo: $('combo'), loupeBtn: $('tool-loupe'), uvBtn: $('tool-uv'), hintBtn: $('tool-hint'),
  progress: $('gallery-progress'), log: $('forgers-log'), logCount: $('log-count'),
  finalScore: $('final-score'), finalFound: $('final-found'), finalRank: $('final-rank'),
  finalCombo: $('final-combo'), lightBtn: $('light-btn'),
  showScreen(name) {
    for (const s of ['title', 'play', 'done']) {
      $(`screen-${s}`).classList.toggle('hidden', s !== name);
    }
  },
  flashMessage(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('show'), 2400);
  },
};

const canvas = $('game-canvas');
const game = createGame(canvas, ui);

canvas.addEventListener('click', (e) => game.handleClick(e.clientX, e.clientY));
canvas.addEventListener('mousemove', (e) => {
  if (game.state.loupe.active) game.setLoupePos(e.clientX, e.clientY);
});
$('tool-loupe').addEventListener('click', () => game.useTool('loupe'));
$('tool-uv').addEventListener('click', () => game.useTool('uv'));
$('tool-hint').addEventListener('click', () => game.useTool('hint'));
$('start-btn').addEventListener('click', () => game.startGame());
$('replay-btn').addEventListener('click', () => game.startGame());
// Gallery Light (v5, TURNABOUT-inspired): one button changes how the same
// painting looks — daylight vs evening lamplight. It only changes the CSS
// filter on the canvas, so both panels change identically and no difference
// or click zone is affected. Default is daylight.
let evening = false;
$('light-btn').addEventListener('click', () => {
  evening = !evening;
  canvas.style.filter = evening ? 'sepia(0.28) brightness(0.92) saturate(1.15)' : '';
  $('light-btn').textContent = evening ? '🕯️ Evening light' : '☀️ Daylight';
});
$('mute-btn').addEventListener('click', () => {
  game.state.muted = !game.state.muted;
  $('mute-btn').textContent = game.state.muted ? '🔇 Sound off' : '🔊 Sound on';
});

window.addEventListener('keydown', (e) => {
  if (e.key === '1') game.startScene(0);
  if (e.key === '2') game.startScene(1);
  if (e.key === '3') game.startScene(2);
  if (e.key === '4') game.startScene(3);
  if (e.key === '5') game.startScene(4);
  if (e.key === '6') game.startScene(5);
  if (e.key === 'l' || e.key === 'L') game.useTool('loupe');
  if (e.key === 'u' || e.key === 'U') game.useTool('uv');
  if (e.key === 'h' || e.key === 'H') game.useTool('hint');
  if (e.key === 'r' || e.key === 'R') game.startGame();
  if (e.key === 'm' || e.key === 'M') $('mute-btn').click();
});

// Expose a small hook for automated play-testing (used by our own checks).
window.__forgersGallery = game;

// Title screen first, unless a ?shot= preset takes over.
ui.showScreen('title');
game.renderHud();
game.renderLog();
game.startLoop();
applyShotPreset(game, ui);
