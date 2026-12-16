// shots.js — Screenshot presets (?shot=...). The game itself renders these
// states, so every screenshot is a real render of the game's own code.
//   ?shot=start   title screen
//   ?shot=play1   harbour, 10 found
//   ?shot=play2   market, 12 found, UV lamp glowing
//   ?shot=play3   garden, 10 found, loupe open
//   ?shot=play4   library, 12 found, log full
//   ?shot=end     gallery complete screen
import { SCENES } from './scenes.js';

const PRESETS = {
  play1: { scene: 0, found: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], score: 2400, combo: 10, timeLeft: 252 },
  play2: { scene: 1, found: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], score: 3600, combo: 12, timeLeft: 198, uv: 12 },
  play3: { scene: 2, found: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], score: 2400, combo: 10, timeLeft: 245, loupe: { x: 980, y: 375 } },
  play4: { scene: 3, found: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], score: 3600, combo: 12, timeLeft: 176 },
};

export function applyShotPreset(game, ui) {
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  if (!shot) return false;
  if (shot === 'start') { ui.showScreen('title'); game.renderHud(); return true; }
  if (shot === 'end') {
    game.state.status = 'done';
    game.state.sceneIndex = 5;
    game.state.totalFound = 90;
    game.state.score = 32400;
    game.state.bestCombo = 5;
    game.state.misses = 3;
    game.state.found = new Set(SCENES[5].diffs.slice(0, 5).map((d) => d.id));
    game.state.foundOrder = SCENES[5].diffs.slice(0, 5).map((d) => d.id);
    game.state.timeLeft = 41;
    ui.showScreen('done');
    game.renderHud();
    game.renderLog();
    return true;
  }
  const p = PRESETS[shot];
  if (!p) return false;
  game.state.frozen = true; // freeze the clock so the shot is stable
  game.startScene(p.scene);
  const scene = SCENES[p.scene];
  game.state.found = new Set(p.found.map((i) => scene.diffs[i].id));
  game.state.foundOrder = p.found.map((i) => scene.diffs[i].id);
  game.state.totalFound = p.found.length;
  game.state.score = p.score;
  game.state.combo = p.combo;
  game.state.bestCombo = p.combo;
  game.state.timeLeft = p.timeLeft;
  if (p.uv !== undefined) {
    game.state.uv.active = true;
    game.state.uv.target = scene.diffs[p.uv];
  }
  if (p.loupe) {
    game.state.loupe.active = true;
    game.state.loupe.pos = p.loupe;
  }
  ui.showScreen('play');
  game.renderHud();
  game.renderLog();
  return true;
}
