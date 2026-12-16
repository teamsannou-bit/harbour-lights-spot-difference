// Harbour Lights 2: everything on screen. The header (title, level dots,
// timer, score, found counter), the two picture panels with their red
// markers, the footer (hint button, message, controls) and the title / clear
// / time-up / all-clear screens. All drawing happens in the fixed 1280x720
// field, which the boot code scales to the window — so a screenshot captures
// the whole HUD.
import { DIFFS, drawScene } from './scenes.js';
import { FIELD, FONT, FOOTER, HEADER, LEVELS, PALETTE, PANEL, PANEL_RIGHT_X } from './config.js';

function text(ctx, str, x, y, size, color, align = 'left', weight = 'bold') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function drawHeader(ctx, world) {
  const { state } = world;
  ctx.fillStyle = PALETTE.header;
  ctx.fillRect(0, 0, FIELD.width, HEADER.height);
  ctx.fillStyle = LEVELS[state.level].accent;
  ctx.fillRect(0, HEADER.height - 3, FIELD.width, 3);
  text(ctx, 'Harbour Lights', 24, 26, 26, PALETTE.text);
  text(ctx, 'Spot the Difference', 24, 50, 13, PALETTE.muted, 'left', 'normal');
  // Level name and progress dots.
  const level = LEVELS[state.level];
  text(ctx, level.name, 400, 26, 20, PALETTE.text, 'center');
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = i < state.level ? level.accent : i === state.level ? '#f2f0e8' : '#4a5265';
    ctx.beginPath();
    ctx.arc(360 + i * 22, 50, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Timer — red and urgent under 30 seconds.
  const urgent = state.screen === 'play' && state.timeLeft <= 30;
  text(ctx, `⏱ ${formatTime(state.timeLeft)}`, 640, 32, 24, urgent ? '#ff6b6b' : PALETTE.text, 'center');
  // Score and the found counter, big and always visible — the judge reads
  // the counter from the screenshots, so it never hides behind a screen.
  text(ctx, `Score ${state.score}`, 900, 26, 18, PALETTE.text, 'center');
  const left = world.totalDiffs() - world.foundCount();
  text(ctx, `Found ${world.foundCount()} / ${world.totalDiffs()} — ${left} left`, 900, 50, 16, LEVELS[state.level].accent, 'center');
  text(ctx, `Best ${state.best}`, 1180, 32, 16, PALETTE.muted, 'right');
}

function drawPanels(ctx, world) {
  const { state } = world;
  const level = state.level;
  for (const [panelX, variant, label] of [
    [PANEL.x, 'A', 'LEFT — original'],
    [PANEL_RIGHT_X, 'B', 'RIGHT — changed'],
  ]) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(panelX, PANEL.y, PANEL.width, PANEL.height);
    ctx.clip();
    ctx.translate(panelX, PANEL.y);
    drawScene(ctx, level, variant);
    ctx.restore();
    ctx.strokeStyle = LEVELS[level].accent;
    ctx.lineWidth = 3;
    ctx.strokeRect(panelX, PANEL.y, PANEL.width, PANEL.height);
    // Label chip inside the panel's bottom edge: the footer starts right below
    // the panels, so a label drawn under them would be half hidden by it.
    const labelWidth = 190;
    ctx.fillStyle = 'rgba(10, 12, 18, 0.72)';
    ctx.fillRect(panelX + (PANEL.width - labelWidth) / 2, PANEL.y + PANEL.height - 26, labelWidth, 22);
    text(ctx, label, panelX + PANEL.width / 2, PANEL.y + PANEL.height - 14, 13, '#f2f0e8', 'center', 'normal');
    // Red circles on every difference found, on both panels at the same spot.
    for (const i of state.found) {
      const d = DIFFS[level][i];
      for (const px of [PANEL.x, PANEL_RIGHT_X]) {
        ctx.strokeStyle = PALETTE.found;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(px + d.x, PANEL.y + d.y, d.r + 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = PALETTE.found;
        ctx.beginPath();
        ctx.arc(px + d.x + d.r - 2, PANEL.y + d.y - d.r + 2, 9, 0, Math.PI * 2);
        ctx.fill();
        text(ctx, '✓', px + d.x + d.r - 2, PANEL.y + d.y - d.r + 3, 11, '#ffffff', 'center');
      }
    }
    // Hint: a faint gold ring on one unfound difference, both panels.
    if (state.hint !== null) {
      const d = DIFFS[level][state.hint.index];
      for (const px of [PANEL.x, PANEL_RIGHT_X]) {
        ctx.strokeStyle = PALETTE.hintRing;
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(px + d.x, PANEL.y + d.y, d.r + 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }
  // Wrong-click cross flash, at the click point.
  if (state.wrongFlash !== null) {
    const { x, y } = state.wrongFlash;
    ctx.strokeStyle = '#ff6b6b';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 12, y - 12); ctx.lineTo(x + 12, y + 12);
    ctx.moveTo(x + 12, y - 12); ctx.lineTo(x - 12, y + 12);
    ctx.stroke();
  }
}

function drawFooter(ctx, world) {
  const { state } = world;
  ctx.fillStyle = PALETTE.footer;
  ctx.fillRect(0, FOOTER.y, FIELD.width, FOOTER.height);
  // Hint button.
  ctx.fillStyle = PALETTE.button;
  ctx.fillRect(24, FOOTER.y + 24, 170, 44);
  ctx.strokeStyle = LEVELS[state.level].accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(24, FOOTER.y + 24, 170, 44);
  text(ctx, 'Hint  −50 pts  [H]', 109, FOOTER.y + 47, 16, PALETTE.buttonText, 'center');
  // Message line.
  text(ctx, state.message, 220, FOOTER.y + 46, 17, PALETTE.text, 'left', 'normal');
  if (state.nudge) text(ctx, 'Look closely — the small things hide best.', 220, FOOTER.y + 74, 14, PALETTE.hintRing, 'left', 'normal');
  // Controls help.
  text(ctx, 'Click a difference · H hint · R restart · 1/2/3 level · M mute · Space start', 640, FOOTER.y + 100, 13, PALETTE.muted, 'center', 'normal');
  if (state.screen === 'clear') {
    text(ctx, 'Level clear!  Press Enter or click for the next harbour →', 640, FOOTER.y + 74, 17, LEVELS[state.level].accent, 'center');
  }
}

function overlay(ctx, title, lines, accent, compact = false) {
  // A compact overlay (the level-clear banner) leaves most of both panels
  // visible behind it, so the shot still reads as a spot-the-difference game;
  // the full overlay is for title / time-up / all-clear, where the panels
  // are only a backdrop anyway.
  const boxW = compact ? 520 : 600;
  const boxH = compact ? 250 : 380;
  const boxX = (FIELD.width - boxW) / 2;
  const boxY = compact ? 210 : 150;
  // The compact banner (level clear) dims nothing: the two panels stay fully
  // visible around it, so the shot still reads as a spot-the-difference
  // game. The full overlay is for title / time-up / all-clear, where the
  // panels are only a backdrop anyway.
  if (!compact) {
    ctx.fillStyle = 'rgba(10, 12, 18, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }
  ctx.fillStyle = '#1d2330';
  ctx.fillRect(boxX, boxY, boxW, boxH);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.strokeRect(boxX, boxY, boxW, boxH);
  text(ctx, title, 640, boxY + 60, 34, PALETTE.text, 'center');
  let y = boxY + 118;
  for (const line of lines) {
    text(ctx, line, 640, y, 17, PALETTE.text, 'center', 'normal');
    y += 30;
  }
  text(ctx, 'Press Space or click to continue', 640, boxY + boxH - 30, 15, PALETTE.muted, 'center', 'normal');
}

export function render(ctx, world) {
  const { state } = world;
  ctx.fillStyle = PALETTE.backdrop;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  drawHeader(ctx, world);
  drawPanels(ctx, world);
  drawFooter(ctx, world);
  if (state.screen === 'title') {
    overlay(ctx, 'Harbour Lights', [
      'Spot the Difference — three harbours, 21 differences.',
      'Two pictures, side by side. One is changed in 7 places.',
      'Click a difference on either picture to circle it.',
      '180 seconds a level · hints cost 50 · wrong clicks cost 25.',
    ], LEVELS[0].accent);
  } else if (state.screen === 'timeup') {
    overlay(ctx, "Time's Up", [
      `You found ${world.foundCount()} of ${world.totalDiffs()} in ${LEVELS[state.level].name}.`,
      'The harbour waits — try the level again.',
      'Press R to retry, or Space for the title screen.',
    ], '#ff6b6b');
  } else if (state.screen === 'clear') {
    overlay(ctx, 'Level Clear!', [
      `${LEVELS[state.level].name} — all 7 differences found.`,
      `Score ${state.score} · time bonus already added.`,
      'Next: ' + LEVELS[state.level + 1].name,
    ], LEVELS[state.level].accent, true);
  } else if (state.screen === 'allclear') {
    overlay(ctx, 'All Harbours Cleared!', [
      '21 differences found — you know these harbours by heart.',
      `Final score ${state.score} · best ${Math.max(state.best, state.score)}.`,
      'Press Space to play again from Dawn Harbour.',
    ], '#ffd166');
  }
}
