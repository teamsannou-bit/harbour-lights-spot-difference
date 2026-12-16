// The three pictures. Each scene is a painter that draws the SAME picture
// twice — once as the original (changed = false) and once with seven small
// alterations (changed = true) — plus a table of those alterations with the
// exact spot each one lives at. The diff centres below were chosen while
// drawing: every (x, y) is the centre of the element as drawn here, so a
// marker ring always lands on the real change.
//
// Panels are 600 x 480 in local coords. The caller translates the context
// to the panel's top-left corner before calling a painter.

import { mulberry32, painter } from './util.js';

function dawnHarbour(g, changed, rng) {
  // Dawn sky, sun, clouds, headland, sea.
  g.sky(0, 0, 600, 280, '#ffe3b0', '#ffbe78');
  g.fill('#fff3c4');
  g.circle(90, 70, 34);
  g.stroke('#f5c04a', 4);
  const rays = changed ? 5 : 8;
  for (let i = 0; i < rays; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    g.line(90 + Math.cos(a) * 44, 70 + Math.sin(a) * 44, 90 + Math.cos(a) * 58, 70 + Math.sin(a) * 58);
  }
  g.fill('rgba(255,255,255,0.9)');
  g.ellipse(300, 120, 70, 20);
  g.ellipse(430, 90, 58, 17);
  g.ellipse(180, 200, 62, 18);
  g.fill('#8a9a6d');
  g.poly([[0, 280], [0, 238], [62, 224], [122, 246], [186, 234], [224, 280]]);
  g.fill('#63b3d6');
  g.rect(0, 280, 600, 200);
  g.stroke('rgba(255,255,255,0.55)', 3);
  g.line(20, 320, 180, 320);
  g.line(380, 336, 560, 336);
  g.line(120, 368, 300, 368);
  g.line(420, 392, 580, 392);

  // Lighthouse, centre-right.
  g.fill('#f7f2e8');
  g.rect(432, 130, 46, 170);
  g.fill('#d94f3d');
  g.rect(432, 170, 46, 25);
  g.rect(432, 230, 46, 25);
  g.fill('#33415e');
  g.poly([[426, 132], [484, 132], [455, 104]]);
  g.line(455, 104, 455, 72);
  g.fill(changed ? '#3a6fd8' : '#e5484d');
  g.poly([[455, 74], [486, 84], [455, 94]]);
  g.fill(changed ? '#2b3550' : '#ffe27a');
  g.rect(448, 238, 14, 18);

  // Two sailboats.
  g.fill('#8a5a3b');
  g.poly([[90, 340], [170, 340], [158, 358], [102, 358]]);
  g.fill('#ffffff');
  g.poly([[130, 340], [130, 296], [162, 340]]);
  g.fill('#8a5a3b');
  g.poly([[300, 360], [360, 360], [350, 374], [310, 374]]);
  g.fill('#ffffff');
  g.poly([[330, 360], [330, 322], [356, 360]]);

  // Wooden pier along the bottom, with a crate, a cat and a bucket.
  g.fill('#9a7b52');
  g.rect(0, 400, 600, 80);
  g.stroke('#7d6240', 2);
  for (let x = 40; x < 600; x += 40) g.line(x, 400, x, 480);
  g.fill('#b98a4e');
  g.rect(520, 398, 56, 50);
  g.stroke('#8a6a38', 3);
  g.rect(520, 398, 56, 50);
  if (!changed) g.text('7', 548, 424, 30, '#5a3d1e', 'center');
  g.fill('#b98a4e');
  g.rect(118, 402, 64, 46);
  g.fill('#f08c2e');
  g.ellipse(150, 392, 20, 14);
  g.circle(138, 378, 11);
  g.poly([[130, 370], [134, 360], [140, 368]]);
  g.poly([[142, 368], [148, 359], [150, 369]]);
  g.stroke('#f08c2e', 6);
  if (changed) g.line(168, 392, 184, 414);
  else g.line(168, 392, 184, 368);
  g.fill('#c96f4a');
  g.ellipse(205, 436, 16, 10);
  g.fill('#e8e0d0');
  g.ellipse(205, 430, 12, 5);

  // Buoys: the middle one carries a white stripe in the original.
  g.fill('#f07b1d');
  g.circle(90, 445, 12);
  g.circle(300, 430, 14);
  g.circle(480, 440, 12);
  if (!changed) {
    g.fill('#ffffff');
    g.rect(286, 426, 28, 7);
  }

  // Three gulls; the middle one flies away in the changed picture.
  g.stroke('#4a4a4a', 3);
  const gulls = changed
    ? [[170, 180], [250, 180]]
    : [[170, 180], [210, 166], [250, 180]];
  for (const [gx, gy] of gulls) {
    g.line(gx - 10, gy, gx, gy - 6);
    g.line(gx, gy - 6, gx + 10, gy);
  }
  void rng;
}

export const DAWN_DIFFS = [
  { x: 90, y: 70, r: 26, name: 'Sun rays', note: 'The sun lost three of its rays.' },
  { x: 468, y: 84, r: 22, name: 'Flag', note: 'The lighthouse flag changed colour.' },
  { x: 455, y: 247, r: 22, name: 'Window', note: 'The lighthouse window went dark.' },
  { x: 150, y: 385, r: 26, name: 'Cat tail', note: 'The cat put its tail down.' },
  { x: 300, y: 430, r: 20, name: 'Buoy', note: 'The buoy lost its white stripe.' },
  { x: 210, y: 168, r: 22, name: 'Gull', note: 'One gull flew away.' },
  { x: 548, y: 424, r: 24, name: 'Crate 7', note: 'The painted 7 vanished from the crate.' },
];

function snowMarket(g, changed, rng) {
  // Pale winter sky and snow-covered street.
  g.sky(0, 0, 600, 300, '#dfe9f2', '#f2f6fa');
  g.fill('#f4f7fb');
  g.rect(0, 300, 600, 180);
  g.fill('#ffffff');
  g.ellipse(120, 320, 90, 14);
  g.ellipse(420, 330, 110, 16);
  g.ellipse(300, 460, 140, 14);

  // Paper-lantern string across the top; the second lantern is missing
  // in the changed picture.
  g.stroke('#6a5a4a', 2);
  g.line(15, 72, 585, 58);
  const lanternXs = changed ? [80, 280, 380, 480] : [80, 180, 280, 380, 480];
  for (const lx of lanternXs) {
    const ly = 66 + (lx / 600) * -12;
    g.fill('#d94f3d');
    g.ellipse(lx, ly + 16, 11, 14);
    g.fill('#f2c94c');
    g.rect(lx - 11, ly + 12, 22, 3);
  }

  // Three shopfronts with snow-capped roofs.
  const shops = [
    { x: 28, y: 190, w: 150, h: 150, colour: '#c96f4a' },
    { x: 208, y: 180, w: 170, h: 160, colour: '#4a7d8c' },
    { x: 408, y: 190, w: 150, h: 150, colour: '#8c6a4a' },
  ];
  for (const s of shops) {
    g.fill(s.colour);
    g.rect(s.x, s.y, s.w, s.h);
    g.fill('#ffffff');
    g.poly([[s.x - 8, s.y + 2], [s.x + s.w + 8, s.y + 2], [s.x + s.w - 2, s.y - 22], [s.x + 2, s.y - 22]]);
    g.fill('#6b3f2a');
    g.rect(s.x + 60, s.y + s.h - 70, 34, 70);
  }
  // Left shop window.
  g.fill('#bfe0ea');
  g.rect(44, 220, 44, 44);
  g.stroke('#6b3f2a', 3);
  g.line(66, 220, 66, 264);
  g.line(44, 242, 88, 242);
  // Middle shop sign: a kanji in the original, blank in the changed one.
  g.fill('#f7ead0');
  g.rect(268, 196, 48, 48);
  g.stroke('#6b3f2a', 3);
  g.rect(268, 196, 48, 48);
  if (!changed) g.text('湯', 292, 221, 32, '#4a3a28', 'center');
  // Right shop window: a cat sits in it in the original.
  g.fill('#bfe0ea');
  g.rect(428, 225, 56, 64);
  if (!changed) {
    g.fill('#4a4a4a');
    g.ellipse(456, 262, 14, 10);
    g.circle(452, 250, 8);
    g.poly([[446, 244], [449, 236], [453, 243]]);
    g.poly([[454, 243], [458, 235], [460, 244]]);
  } else {
    g.stroke('#8c6a4a', 3);
    g.line(428, 240, 484, 240);
    g.line(440, 225, 440, 289);
    g.line(472, 225, 472, 289);
  }

  // Chimney with smoke on the right shop; one puff fewer when changed.
  g.fill('#7a6a5e');
  g.rect(520, 140, 26, 40);
  g.fill('rgba(220,220,220,0.85)');
  const puffs = changed ? [[533, 122], [528, 78]] : [[533, 122], [540, 100], [528, 78]];
  for (const [px, py] of puffs) g.circle(px, py, 10);

  // Snowman with a carrot nose (the nose is the difference).
  g.fill('#ffffff');
  g.circle(300, 432, 30);
  g.circle(300, 398, 22);
  g.circle(300, 372, 15);
  g.fill('#333333');
  g.circle(294, 368, 2);
  g.circle(306, 368, 2);
  if (!changed) {
    g.fill('#f07b1d');
    g.poly([[312, 372], [336, 376], [312, 380]]);
  }
  g.stroke('#6b4a2a', 3);
  g.line(280, 398, 252, 382);
  g.line(320, 398, 348, 384);

  // Orange stall: six oranges in the original, five in the changed one.
  g.fill('#8a5a3b');
  g.rect(48, 360, 110, 14);
  g.rect(56, 374, 8, 40);
  g.rect(142, 374, 8, 40);
  const oranges = changed
    ? [[66, 348], [88, 348], [110, 348], [77, 330], [121, 330]]
    : [[66, 348], [88, 348], [110, 348], [77, 330], [99, 330], [121, 330]];
  for (const [ox, oy] of oranges) {
    g.fill('#f07b1d');
    g.circle(ox, oy, 9);
    g.fill('#3f7d3a');
    g.circle(ox, oy - 9, 3);
  }

  // Bicycle with a basket in the original.
  g.stroke('#333333', 3);
  g.ring(185, 432, 17, 3);
  g.ring(255, 432, 17, 3);
  g.line(185, 432, 220, 432);
  g.line(220, 432, 255, 432);
  g.line(220, 432, 205, 402);
  g.line(205, 402, 255, 432);
  g.line(205, 402, 232, 402);
  if (!changed) {
    g.fill('#a8763e');
    g.rect(268, 398, 26, 18);
    g.stroke('#8a6a38', 2);
    g.rect(268, 398, 26, 18);
  }

  // Falling snow, identical in both pictures (same seeded stream).
  g.fill('rgba(255,255,255,0.95)');
  for (let i = 0; i < 42; i += 1) {
    g.circle(Math.floor(rng() * 600), Math.floor(rng() * 300), 2 + rng() * 2);
  }
  // Footprints in the snow.
  g.fill('rgba(180,195,210,0.8)');
  for (let i = 0; i < 6; i += 1) g.ellipse(360 + i * 18, 452 - (i % 2) * 6, 7, 4);
}

export const MARKET_DIFFS = [
  { x: 180, y: 88, r: 22, name: 'Lantern', note: 'One paper lantern is missing.' },
  { x: 292, y: 220, r: 24, name: 'Sign', note: 'The bathhouse sign lost its character.' },
  { x: 320, y: 376, r: 24, name: 'Carrot', note: 'The snowman lost its carrot nose.' },
  { x: 99, y: 330, r: 20, name: 'Orange', note: 'One orange vanished from the stall.' },
  { x: 538, y: 100, r: 22, name: 'Smoke', note: 'One puff of chimney smoke is gone.' },
  { x: 281, y: 407, r: 20, name: 'Basket', note: 'The bicycle lost its basket.' },
  { x: 456, y: 257, r: 24, name: 'Cat', note: 'The cat left the shop window.' },
];

function fireflyGarden(g, changed, rng) {
  // Night sky, stars and the moon (one crater fewer when changed).
  g.sky(0, 0, 600, 480, '#0f1930', '#1d2f52');
  g.fill('#ffffff');
  for (let i = 0; i < 24; i += 1) {
    g.circle(Math.floor(rng() * 600), Math.floor(rng() * 200), 1 + rng() * 1.5);
  }
  g.fill('#f5eeda');
  g.circle(90, 80, 30);
  g.fill('#d8cfae');
  g.circle(80, 72, 6);
  if (!changed) g.circle(102, 88, 5);

  // Bamboo stalks on the left.
  g.stroke('#3f7d3a', 4);
  g.line(34, 480, 40, 220);
  g.line(58, 480, 52, 250);
  g.fill('#4a9a44');
  g.ellipse(30, 260, 16, 5);
  g.ellipse(64, 290, 16, 5);
  g.ellipse(36, 330, 16, 5);

  // Pine tree with a small bird on one branch (the bird is the diff).
  g.fill('#5a3d26');
  g.rect(424, 180, 14, 70);
  g.fill('#1f4d33');
  g.poly([[400, 192], [462, 192], [431, 138]]);
  g.poly([[392, 216], [470, 216], [431, 160]]);
  g.poly([[404, 240], [458, 240], [431, 196]]);
  if (!changed) {
    g.fill('#2b2b2b');
    g.ellipse(455, 150, 8, 5);
    g.fill('#f07b1d');
    g.poly([[462, 149], [468, 151], [462, 153]]);
  }

  // Stone lantern: its flame burns in the original, not in the changed one.
  g.fill('#8a8a7a');
  g.rect(505, 262, 30, 10);
  g.rect(514, 232, 12, 30);
  g.rect(502, 222, 36, 12);
  g.fill(changed ? '#6a6a6a' : '#ffd94d');
  g.circle(520, 214, 7);
  if (!changed) {
    g.fill('rgba(255,217,77,0.25)');
    g.circle(520, 214, 14);
  }

  // The pond with four koi (three when changed) and lily pads.
  g.fill('#2a6f8f');
  g.ellipse(300, 395, 170, 55);
  g.fill('#3a8fb0');
  g.ellipse(300, 390, 150, 44);
  g.fill('#3f7d3a');
  g.ellipse(220, 420, 16, 6);
  g.ellipse(370, 415, 14, 5);
  const koi = changed
    ? [[200, 382, '#f08c2e'], [258, 402, '#f5f5f5'], [378, 400, '#f08c2e']]
    : [[200, 382, '#f08c2e'], [258, 402, '#f5f5f5'], [318, 378, '#f08c2e'], [378, 400, '#f5f5f5']];
  for (const [kx, ky, kc] of koi) {
    g.fill(kc);
    g.ellipse(kx, ky, 16, 7);
    g.poly([[kx - 16, ky], [kx - 28, ky - 7], [kx - 28, ky + 7]]);
  }

  // Fireflies: seven in the original, six in the changed picture.
  const flies = changed
    ? [[240, 270], [300, 310], [360, 280], [420, 320], [480, 290], [150, 340]]
    : [[180, 300], [240, 270], [300, 310], [360, 280], [420, 320], [480, 290], [150, 340]];
  for (const [fx, fy] of flies) g.sparkle(fx, fy, 7, '#ffe27a');

  // Stepping stones across the pond's edge; the middle one is missing
  // in the changed picture.
  g.fill('#9a9a8a');
  const stones = changed ? [150, 200, 300, 350] : [150, 200, 250, 300, 350];
  for (const sx of stones) g.ellipse(sx, 442, 20, 8);

  // A frog on its stone (the stone is empty when changed).
  g.fill('#8a8a7a');
  g.ellipse(560, 425, 26, 9);
  if (!changed) {
    g.fill('#4da64d');
    g.circle(560, 412, 11);
    g.fill('#ffffff');
    g.circle(556, 402, 3);
    g.circle(564, 402, 3);
    g.fill('#222222');
    g.circle(556, 402, 1.5);
    g.circle(564, 402, 1.5);
  }

  // Mushrooms at the pond's edge.
  g.fill('#f5f5f5');
  g.rect(76, 428, 5, 12);
  g.fill('#d94f3d');
  g.ellipse(78, 428, 10, 6);
  void rng;
}

export const GARDEN_DIFFS = [
  { x: 90, y: 80, r: 20, name: 'Moon', note: 'A crater vanished from the moon.' },
  { x: 318, y: 378, r: 18, name: 'Koi', note: 'One koi swam away.' },
  { x: 520, y: 216, r: 20, name: 'Flame', note: 'The stone lantern went out.' },
  { x: 180, y: 300, r: 18, name: 'Firefly', note: 'One firefly blinked out.' },
  { x: 455, y: 150, r: 18, name: 'Bird', note: 'The little bird flew off the pine.' },
  { x: 250, y: 442, r: 20, name: 'Stone', note: 'A stepping stone sank.' },
  { x: 560, y: 418, r: 18, name: 'Frog', note: 'The frog hopped away.' },
];

export const SCENES = [
  { name: 'Dawn Harbour', accent: '#e5484d', draw: dawnHarbour, diffs: DAWN_DIFFS },
  { name: 'Snow Market Street', accent: '#4a7d8c', draw: snowMarket, diffs: MARKET_DIFFS },
  { name: 'Firefly Garden', accent: '#ffd94d', draw: fireflyGarden, diffs: GARDEN_DIFFS },
];

// Paint one scene into a panel. The context is translated so the painter
// works in panel-local coords, and clipped to the 600x480 panel.
export function paintScene(ctx, sceneIndex, changed, px, py, seed) {
  const scene = SCENES[sceneIndex];
  ctx.save();
  ctx.beginPath();
  ctx.rect(px, py, 600, 480);
  ctx.clip();
  ctx.translate(px, py);
  const rng = mulberry32(seed + sceneIndex * 7919);
  scene.draw(painter(ctx), changed, rng);
  ctx.restore();
}
