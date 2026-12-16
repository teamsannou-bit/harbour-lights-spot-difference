// render.js — Draws the two panels, found markers, tools and effects.
// One canvas holds both panels: left panel at (20,28), right at (700,28),
// each 560x400, so the magnifier, particles and hint box share one space.
import { PANEL_W, PANEL_H } from './scenes.js';

export const PANEL_LEFT = { x: 20, y: 28 };
export const PANEL_RIGHT = { x: 700, y: 28 };
export const CANVAS_W = 1280;
export const CANVAS_H = 440;

export function drawPanels(canvas, scene, found, fx) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  // panel titles
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillStyle = '#e8c96a';
  ctx.fillText('◈  ORIGINAL  原画  ◈', PANEL_LEFT.x + PANEL_W / 2, 13);
  ctx.fillText('◈  FORGERY  贋作 — spot what the forger changed  ◈', PANEL_RIGHT.x + PANEL_W / 2, 13);
  for (const [panel, side] of [[PANEL_LEFT, 'L'], [PANEL_RIGHT, 'R']]) {
    ctx.save();
    ctx.beginPath(); ctx.rect(panel.x, panel.y, PANEL_W, PANEL_H); ctx.clip();
    ctx.translate(panel.x, panel.y);
    scene.draw(ctx, side);
    // UV lamp: a soft glow pulses over one unfound difference
    if (fx.uvActive && fx.uvTarget) {
      const d = fx.uvTarget;
      const g = ctx.createRadialGradient(d.x, d.y, 4, d.x, d.y, d.r + 26);
      g.addColorStop(0, 'rgba(190,255,120,0.75)');
      g.addColorStop(1, 'rgba(190,255,120,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r + 26, 0, Math.PI * 2); ctx.fill();
    }
    // hint: a dashed frame around the quarter holding an unfound difference
    if (fx.hintActive && fx.hintTarget) {
      const d = fx.hintTarget;
      ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 3; ctx.setLineDash([10, 7]);
      ctx.strokeRect(d.x - 70, d.y - 60, 140, 120);
      ctx.setLineDash([]);
    }
    // numbered red rings on every difference already found
    // (white outer edge so the ring stays readable on dark oil paint)
    scene.diffs.forEach((d, i) => {
      if (!found.has(d.id)) return;
      const n = [...found].indexOf(d.id) + 1;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 6.5;
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r + 4, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#ff2e2e'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r + 4, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ff2e2e';
      ctx.beginPath(); ctx.arc(d.x, d.y - d.r - 8, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 15px Georgia, serif';
      ctx.fillText(String(n), d.x, d.y - d.r - 7);
    });
    ctx.restore();
    // gold frame around the panel
    ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 5;
    ctx.strokeRect(panel.x - 2, panel.y - 2, PANEL_W + 4, PANEL_H + 4);
    ctx.strokeStyle = '#6b4e12'; ctx.lineWidth = 1.5;
    ctx.strokeRect(panel.x - 7, panel.y - 7, PANEL_W + 14, PANEL_H + 14);
  }
  // "VS" medallion between the panels
  ctx.fillStyle = '#1a2440'; ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(640, 228, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e8c96a'; ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText('VS', 640, 229);
  // golden sparkle particles from recent finds
  for (const p of fx.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // floating "+300" score popups
  ctx.font = 'bold 20px Georgia, serif';
  for (const p of fx.popups) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = '#ffd94d';
    ctx.strokeStyle = '#7a5510'; ctx.lineWidth = 3;
    ctx.strokeText(p.text, p.x, p.y);
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.globalAlpha = 1;
  // magnifier: a ringed close-up that follows the cursor
  if (fx.loupeActive && fx.loupePos) {
    const { x, y } = fx.loupePos;
    const R = 74, ZOOM = 2.1;
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.clip();
    const src = panelSourceAt(canvas, x, y);
    if (src) {
      const sx = (x - src.x) - R / ZOOM, sy = (y - src.y) - R / ZOOM;
      ctx.drawImage(src.canvas, sx, sy, (R * 2) / ZOOM, (R * 2) / ZOOM, x - R, y - R, R * 2, R * 2);
    } else {
      ctx.fillStyle = '#1a2440'; ctx.fillRect(x - R, y - R, R * 2, R * 2);
    }
    ctx.restore();
    ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#6b4e12'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, R + 4, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#e8c96a'; ctx.font = 'bold 12px Georgia, serif';
    ctx.fillText('LOUPE ×2', x, y + R + 16);
  }
}

// Which panel (if any) a canvas point sits over, for the magnifier source.
function panelSourceAt(canvas, x, y) {
  for (const panel of [PANEL_LEFT, PANEL_RIGHT]) {
    if (x >= panel.x && x <= panel.x + PANEL_W && y >= panel.y && y <= panel.y + PANEL_H) {
      return { canvas, x: panel.x, y: panel.y };
    }
  }
  return null;
}

// Convert a click on the canvas into a panel-local point, or null.
export function clickToPanelPoint(canvas, clientX, clientY) {
  const r = canvas.getBoundingClientRect();
  const x = ((clientX - r.left) / r.width) * CANVAS_W;
  const y = ((clientY - r.top) / r.height) * CANVAS_H;
  for (const panel of [PANEL_LEFT, PANEL_RIGHT]) {
    if (x >= panel.x && x <= panel.x + PANEL_W && y >= panel.y && y <= panel.y + PANEL_H) {
      return { x: x - panel.x, y: y - panel.y, panelX: x, panelY: y };
    }
  }
  return null;
}
