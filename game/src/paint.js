// Drawing only: the game state in, pixels out. The playfield is a fixed
// 1280x720 logical area; the canvas is scaled to fit the window, so no
// number below depends on the screen size. All text lives on the canvas,
// so a screenshot captures the whole game including the counter.

import { SCENES, paintScene } from './pictures.js';
import { DIFFS_PER_LEVEL, diffsLeft, formatTime, foundCount, levelDots } from './state.js';

export const FIELD_W = 1280;
export const FIELD_H = 720;
export const PANELS = [
  { x: 20, y: 84, w: 600, h: 480, tag: 'LEFT — original' },
  { x: 660, y: 84, w: 600, h: 480, tag: 'RIGHT — changed' },
];
const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
const INK = '#eef1f5';
const MUTED = '#9aa3b2';
const GOLD = '#f2c94c';
const RED = '#e5484d';

function text(ctx, str, x, y, size, colour, align, weight) {
  ctx.font = `${weight || 'bold'} ${size}px ${FONT}`;
  ctx.fillStyle = colour;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function drawHeader(ctx, game, seed) {
  const scene = SCENES[game.level];
  ctx.fillStyle = '#141a26';
  ctx.fillRect(0, 0, FIELD_W, 64);
  ctx.fillStyle = scene.accent;
  ctx.fillRect(0, 64, FIELD_W, 3);
  text(ctx, 'Harbour Lights', 20, 24, 30, INK, 'left');
  text(ctx, 'Spot the Difference', 20, 50, 14, MUTED, 'left');
  text(ctx, scene.name, 330, 24, 22, INK, 'left');
  const dots = levelDots(game);
  dots.forEach((d, i) => {
    ctx.beginPath();
    ctx.arc(340 + i * 22, 50, 6, 0, Math.PI * 2);
    ctx.fillStyle = d.done ? GOLD : d.current ? '#ffffff' : '#3a4356';
    ctx.fill();
  });
  const lowTime = game.timeLeft <= 30 && game.screen === 'play';
  text(ctx, `⏱ ${formatTime(game.timeLeft)}`, 640, 32, 26, lowTime ? RED : INK, 'center');
  text(ctx, `Score ${game.score}`, 900, 24, 22, INK, 'left');
  text(ctx, `Best ${game.best}`, 900, 50, 14, MUTED, 'left');
  text(
    ctx,
    `Found ${foundCount(game)} / ${DIFFS_PER_LEVEL} — ${diffsLeft(game)} left`,
    1260, 32, 24, GOLD, 'right',
  );
  void seed;
}

function drawPanels(ctx, game, seed) {
  PANELS.forEach((panel, pi) => {
    paintScene(ctx, game.level, pi === 1, panel.x, panel.y, seed);
    ctx.strokeStyle = SCENES[game.level].accent;
    ctx.lineWidth = 3;
    ctx.strokeRect(panel.x, panel.y, panel.w, panel.h);
    // Label chip along the top edge, clear of the picture's action below.
    ctx.fillStyle = 'rgba(10,14,22,0.78)';
    ctx.fillRect(panel.x + 180, panel.y + 6, 240, 22);
    text(ctx, panel.tag, panel.x + 300, panel.y + 17, 14, '#ffffff', 'center');
  });
  // Found markers on both panels, plus the hint ring and the wrong-click X.
  const diffs = SCENES[game.level].diffs;
  diffs.forEach((d, i) => {
    if (!game.found[game.level][i]) return;
    for (const panel of PANELS) {
      ctx.strokeStyle = RED;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(panel.x + d.x, panel.y + d.y, d.r + 6, 0, Math.PI * 2);
      ctx.stroke();
      text(ctx, '✓', panel.x + d.x + d.r + 2, panel.y + d.y - d.r - 2, 20, RED, 'left');
    }
  });
  if (game.hintSpot) {
    for (const panel of PANELS) {
      ctx.save();
      ctx.setLineDash([7, 5]);
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(panel.x + game.hintSpot.x, panel.y + game.hintSpot.y, game.hintSpot.r + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
  if (game.wrongSpot) {
    for (const panel of PANELS) {
      const cx = panel.x + game.wrongSpot.x;
      const cy = panel.y + game.wrongSpot.y;
      ctx.strokeStyle = RED;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy - 10);
      ctx.lineTo(cx + 10, cy + 10);
      ctx.moveTo(cx + 10, cy - 10);
      ctx.lineTo(cx - 10, cy + 10);
      ctx.stroke();
    }
  }
}

function drawFooter(ctx, game) {
  ctx.fillStyle = '#141a26';
  ctx.fillRect(0, 580, FIELD_W, 140);
  if (game.screen === 'clear') {
    // The clear banner lives in the footer band, so the panels — and
    // all seven marker rings — stay fully visible.
    ctx.fillStyle = 'rgba(10,14,22,0.92)';
    ctx.fillRect(300, 592, 680, 84);
    ctx.strokeStyle = SCENES[game.level].accent;
    ctx.lineWidth = 3;
    ctx.strokeRect(300, 592, 680, 84);
    text(ctx, `Scene Clear!  Time bonus banked.  Score ${game.score}.`, 640, 624, 22, INK, 'center');
    text(ctx, 'Press Space for the next scene', 640, 660, 18, GOLD, 'center');
    text(
      ctx,
      'Click a difference  ·  H hint  ·  R restart  ·  1/2/3 level  ·  M mute  ·  Space start',
      640, 688, 15, MUTED, 'center',
    );
    return;
  }
  // Hint button.
  ctx.fillStyle = game.screen === 'play' ? '#2a3348' : '#1d2432';
  ctx.fillRect(20, 600, 180, 46);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 600, 180, 46);
  text(ctx, 'Hint  −50 pts  [H]', 110, 623, 17, GOLD, 'center');
  text(ctx, game.message, 230, 623, 18, INK, 'left');
  text(
    ctx,
    'Click a difference  ·  H hint  ·  R restart  ·  1/2/3 level  ·  M mute  ·  Space start',
    640, 688, 15, MUTED, 'center',
  );
}

function card(ctx, x, y, w, h, title, lines, prompt, accent) {
  ctx.fillStyle = 'rgba(10,14,22,0.88)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = accent || GOLD;
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  text(ctx, title, FIELD_W / 2, y + 52, 40, INK, 'center');
  lines.forEach((line, i) => {
    text(ctx, line, FIELD_W / 2, y + 108 + i * 30, 19, MUTED, 'center');
  });
  text(ctx, prompt, FIELD_W / 2, y + h - 36, 20, GOLD, 'center');
}

export function paintGame(ctx, game, seed) {
  ctx.fillStyle = '#0d1119';
  ctx.fillRect(0, 0, FIELD_W, FIELD_H);
  drawHeader(ctx, game, seed);
  drawPanels(ctx, game, seed);
  drawFooter(ctx, game);
  if (game.screen === 'title') {
    card(ctx, 340, 170, 600, 340, 'Harbour Lights', [
      'Two pictures, seven differences. Find them all!',
      'Click a difference on either picture — it circles on both.',
      'Three scenes: a dawn harbour, a snowy market, a firefly garden.',
      `Best score so far: ${game.best}`,
    ], 'Press Space or click to start', '#e5484d');
  } else if (game.screen === 'timeup') {
    card(ctx, 380, 240, 520, 220, "Time's Up", [
      'The clock ran out on this scene.',
      'Your score is kept — try the scene again.',
    ], 'Press R to retry this scene', RED);
  } else if (game.screen === 'done') {
    card(ctx, 320, 170, 640, 340, 'All Scenes Clear!', [
      'You found all 21 differences across the three scenes.',
      `Final score: ${game.score}.`,
      'Thanks for playing Harbour Lights.',
    ], 'Press Space to play again', GOLD);
  }
}

// Convert a canvas pixel click to a panel-local point, or null when the
// click missed both panels. The canvas is FIELD_W x FIELD_H in its own
// coordinate space, scaled by CSS.
export function pickPanel(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const x = ((clientX - rect.left) / rect.width) * FIELD_W;
  const y = ((clientY - rect.top) / rect.height) * FIELD_H;
  for (let i = 0; i < PANELS.length; i += 1) {
    const p = PANELS[i];
    if (x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h) {
      return { panel: i, x: x - p.x, y: y - p.y };
    }
  }
  return null;
}

// True when a click falls on the hint button in the footer.
export function pickHint(clientX, clientY, canvas) {
  const rect = canvas.getBoundingClientRect();
  const x = ((clientX - rect.left) / rect.width) * FIELD_W;
  const y = ((clientY - rect.top) / rect.height) * FIELD_H;
  return x >= 20 && x <= 200 && y >= 600 && y <= 646;
}
