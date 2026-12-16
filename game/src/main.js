// Boot and the one loop. Two modes share the painter:
//  - ?shot=<name> stages that scene, paints it twice and sets
//    window.__shotReady, so a screenshot tool can wait for a settled frame.
//  - otherwise the game runs: intents from the input layer drive the
//    state machine, the clock ticks in real time, and the painter draws
//    every animation frame.
//
// The best score lives in localStorage under BEST_KEY and survives visits
// in this browser only.

import { newGame, beginGame, advance, startLevel, tick, clickAt, useHint } from './state.js';
import { paintGame, FIELD_W, FIELD_H } from './paint.js';
import { wireInput } from './keys.js';
import { makeSound } from './sound.js';
import { stageShot } from './shots.js';

const BEST_KEY = 'harbour-lights.best';
const SEED = 20261216;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : SEED;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
const game = newGame();
const sound = makeSound();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts one visit.
  }
}

function announce(message) {
  status.textContent = message;
}

function fitCanvas() {
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(window.innerWidth * ratio);
  canvas.height = Math.round(window.innerHeight * ratio);
  const scale = Math.min(canvas.width / FIELD_W, canvas.height / FIELD_H);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - FIELD_W * scale) / 2, (canvas.height - FIELD_H * scale) / 2);
}

function runShot(name) {
  game.best = readBest();
  stageShot(name, game);
  announce(`${game.screen === 'clear' ? 'Scene clear' : 'Playing'} — staged for a screenshot.`);
  let painted = 0;
  const paint = () => {
    fitCanvas();
    paintGame(ctx, game, seed);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
}

function runGame() {
  game.best = readBest();
  let last = performance.now();

  function onIntent(intent) {
    if (intent.type === 'blur') return;
    if (intent.type === 'mute') {
      const muted = sound.toggleMute();
      game.message = muted ? 'Sound off.' : 'Sound on.';
      return;
    }
    if (game.screen === 'title' && (intent.type === 'start' || intent.type === 'click')) {
      beginGame(game);
      announce('Playing. Find all 7 differences.');
      return;
    }
    if (game.screen === 'done' && intent.type === 'start') {
      beginGame(game);
      return;
    }
    if (game.screen === 'clear' && intent.type === 'start') {
      advance(game);
      sound.clear();
      return;
    }
    if (game.screen === 'timeup' && intent.type === 'restart') {
      startLevel(game, game.level);
      return;
    }
    if (game.screen !== 'play') return;
    if (intent.type === 'click') {
      const found = clickAt(game, intent.x, intent.y);
      if (found && !found.already) sound.found();
      else if (!found) sound.miss();
      if (game.screen === 'clear') {
        sound.clear();
        if (game.score > game.best) {
          game.best = game.score;
          saveBest(game.best);
        }
      }
      announce(game.message);
    } else if (intent.type === 'hint') {
      if (useHint(game)) sound.hint();
      announce(game.message);
    } else if (intent.type === 'restart') {
      startLevel(game, game.level);
      announce('Scene restarted.');
    } else if (intent.type === 'level') {
      if (intent.level < 3) startLevel(game, intent.level);
    }
  }

  wireInput(canvas, onIntent);

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.25);
    last = now;
    if (game.screen === 'play') {
      const event = tick(game, dt);
      if (event === 'timeup') {
        sound.timeup();
        announce(game.message);
      }
    }
    fitCanvas();
    paintGame(ctx, game, seed);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.screen === 'play') {
      game.message = 'Paused while the tab is hidden — the clock keeps running.';
    }
  });

  announce('Harbour Lights. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
