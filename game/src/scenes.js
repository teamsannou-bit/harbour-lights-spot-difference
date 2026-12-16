// scenes.js — The three paintings of the Forger's Gallery, v4.
// Oil-painting rewrite: no flat fills, no thick black outlines.
// Every surface is built from a dark undercoat + many short brush strokes
// with jittered colour, soft glows, grain and a vignette, so the picture
// reads as oil on canvas rather than a cartoon.
// All art is procedural Canvas 2D: no image assets, no network.
//
// Determinism: every brush cluster uses its own seeded RNG (mulberry32,
// seed from a stable name), so a difference branch never shifts the
// strokes that follow it — the two panels differ ONLY in the 7 diffs.
// The 6 paintings (3 scenes x 2 sides) are painted once into offscreen
// canvases and blitted each frame, so thousands of strokes stay cheap.
export const PANEL_W = 560;
export const PANEL_H = 400;

// ------------------------------------------------------------ seeded random
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rngFor(key) { return mulberry32(hashStr(key)); }

// ------------------------------------------------------------ colour helpers
function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16 & 255, n >> 8 & 255, n & 255];
}
// tone(hex, f): f>0 mixes toward white, f<0 toward black. f in [-1,1].
function tone(hex, f) {
  const [r, g, b] = hexRgb(hex);
  const t = f >= 0 ? 255 : 0, a = Math.abs(f);
  return `rgb(${Math.round(r + (t - r) * a)},${Math.round(g + (t - g) * a)},${Math.round(b + (t - b) * a)})`;
}
// jittered tone of a base colour, lightness shift in [-amt, amt]
function jit(rng, hex, amt) { return tone(hex, (rng() * 2 - 1) * amt); }
function rgba(hex, a) {
  const [r, g, b] = hexRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

// ------------------------------------------------------------ brush helpers
function stroke(ctx, x, y, len, ang, w, color, alpha = 0.9) {
  ctx.strokeStyle = color; ctx.globalAlpha = alpha; ctx.lineWidth = w;
  ctx.beginPath(); ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len); ctx.stroke();
  ctx.globalAlpha = 1;
}
// Fill a rectangle with n short brush strokes, roughly along `ang`.
function hatch(ctx, rng, x, y, w, h, n, base, ang, len, wd, amt = 0.16, alpha = 0.85) {
  for (let i = 0; i < n; i++) {
    const px = x + rng() * w, py = y + rng() * h;
    stroke(ctx, px, py, len * (0.6 + rng() * 0.8), ang + (rng() - 0.5) * 0.7,
      wd * (0.7 + rng() * 0.6), jit(rng, base, amt), alpha * (0.6 + rng() * 0.4));
  }
}
// Fill an ellipse-ish blob with strokes (clipped to the ellipse).
function blob(ctx, rng, cx, cy, rx, ry, n, base, ang, len, wd, amt = 0.18) {
  ctx.save();
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.clip();
  hatch(ctx, rng, cx - rx, cy - ry, rx * 2, ry * 2, n, base, ang, len, wd, amt);
  ctx.restore();
}
// Soft radial glow (light bloom, cloud puff, lantern halo, moon halo).
function glow(ctx, x, y, r, color, alpha = 0.5) {
  const g = ctx.createRadialGradient(x, y, 1, x, y, r);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(0.6, rgba(color, alpha * 0.35));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}
function circle(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
function ellipse(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); ctx.fill();
}
function poly(ctx, pts) {
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath(); ctx.fill();
}
function rect(ctx, x, y, w, h) { ctx.fillRect(x, y, w, h); }
function text(ctx, s, x, y, size, color, font = 'bold') {
  ctx.fillStyle = color; ctx.font = `${font} ${size}px Georgia, serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y);
}
function star(ctx, x, y, r, color) {
  ctx.fillStyle = color; ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4, rr = i % 2 === 0 ? r : r * 0.4;
    ctx[i === 0 ? 'moveTo' : 'lineTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath(); ctx.fill();
}
// Canvas grain: fine speckles over the whole panel.
function grain(ctx, rng, n = 700) {
  for (let i = 0; i < n; i++) {
    const x = rng() * PANEL_W, y = rng() * PANEL_H;
    ctx.fillStyle = rng() < 0.5 ? 'rgba(255,244,220,0.05)' : 'rgba(10,8,20,0.06)';
    ctx.fillRect(x, y, 1 + rng() * 1.6, 1);
  }
}
// Vignette: darken the panel edges like a painting in a frame.
function vignette(ctx) {
  const g = ctx.createRadialGradient(280, 200, 120, 280, 200, 380);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(8,6,16,0.30)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, PANEL_W, PANEL_H);
}

// Offscreen painting cache: paint once, blit every frame.
const cache = new Map();
function painting(id, side, painter) {
  const key = id + side;
  if (!cache.has(key)) {
    const c = document.createElement('canvas');
    c.width = PANEL_W; c.height = PANEL_H;
    const pctx = c.getContext('2d');
    pctx.lineCap = 'round'; pctx.lineJoin = 'round';
    painter(pctx, side === 'R');
    // NOTE: grain seed deliberately has NO side in it — the two panels
    // must be pixel-identical except for the 7 differences.
    grain(pctx, rngFor(id + 'grain'));
    vignette(pctx);
    cache.set(key, c);
  }
  return cache.get(key);
}

// ---------------------------------------------------------------- harbour
// Harbour Lights — dawn sky above, glittering water below, underwater world.
function paintHarbour(ctx, forgery) {
  // ---- dawn sky (0..150): layered gradient + horizontal brushwork
  const sky = ctx.createLinearGradient(0, 0, 0, 150);
  sky.addColorStop(0, '#241d4e'); sky.addColorStop(0.45, '#8a3a52');
  sky.addColorStop(0.75, '#c94b4b'); sky.addColorStop(1, '#ffb347');
  ctx.fillStyle = sky; rect(ctx, 0, 0, PANEL_W, 150);
  const skyRng = rngFor('harbour-sky');
  hatch(ctx, skyRng, 0, 0, PANEL_W, 60, 90, '#3a2f6e', 0, 26, 3, 0.14, 0.5);
  hatch(ctx, skyRng, 0, 55, PANEL_W, 55, 90, '#a34a52', 0, 26, 3, 0.14, 0.5);
  hatch(ctx, skyRng, 0, 105, PANEL_W, 45, 80, '#e07a4a', 0, 26, 3, 0.14, 0.5);
  // sun: halo, layered disc, warm rays bleeding into the clouds
  glow(ctx, 100, 78, 62, '#ffd98a', 0.55);
  glow(ctx, 100, 78, 34, '#ffe9b0', 0.8);
  ctx.fillStyle = '#ffdf9e'; circle(ctx, 100, 78, forgery ? 20 : 28);
  ctx.fillStyle = '#fff3c4'; circle(ctx, 100, 78, forgery ? 14 : 19);
  const sunRng = rngFor('harbour-sun');
  hatch(ctx, sunRng, 78, 56, 44, 44, 26, '#ffe9b0', 0.6, 10, 2, 0.12, 0.7);
  // clouds: five in the original, four in the forgery — puffy, layered
  const clouds = [[190, 40, 34], [300, 28, 26], [420, 52, 30], [520, 30, 22], [250, 84, 20]];
  const cloudList = forgery ? clouds.slice(0, 4) : clouds;
  for (let i = 0; i < cloudList.length; i++) {
    const [x, y, r] = cloudList[i];
    const cr = rngFor('harbour-cloud' + i);
    glow(ctx, x, y, r + 14, '#ffcf9e', 0.35);
    ctx.fillStyle = tone('#ffd6aa', -0.12); ellipse(ctx, x, y + 4, r, r * 0.62);
    ctx.fillStyle = '#ffe2bd'; ellipse(ctx, x, y - 2, r * 0.92, r * 0.55);
    blob(ctx, cr, x, y, r, r * 0.6, 22, '#ffdfba', 0.1, 12, 3, 0.12);
    blob(ctx, cr, x, y - r * 0.28, r * 0.7, r * 0.34, 12, '#fff3d8', 0.1, 9, 2.5, 0.1);
    ctx.fillStyle = tone('#c98a6a', -0.1);
    ellipse(ctx, x, y + r * 0.42, r * 0.85, r * 0.18);
  }
  // gulls: five in the original, four in the forgery — dark bodies, pale bellies
  const gulls = [[210, 50], [270, 70], [330, 46], [390, 66], [450, 52]];
  const gullList = forgery ? gulls.filter((_, i) => i !== 2) : gulls;
  for (const [x, y] of gullList) {
    ctx.strokeStyle = '#241d3a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x - 10, y + 2);
    ctx.quadraticCurveTo(x - 4, y - 8, x, y);
    ctx.quadraticCurveTo(x + 4, y - 8, x + 10, y + 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,230,200,0.8)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x - 6, y + 1); ctx.quadraticCurveTo(x, y - 3, x + 6, y + 1); ctx.stroke();
  }
  // Santa's sleigh (v6 Christmas): two reindeer pulling a red sleigh low
  // over the harbour town, Santa in red with a white beard, a sack of
  // presents behind him. Original only — the forgery's sky is empty.
  if (!forgery) {
    ctx.save(); ctx.translate(0, -12); // fly clear of the town rooftops below
    // golden light trail behind the sleigh
    glow(ctx, 398, 112, 26, '#ffd94d', 0.35);
    ctx.strokeStyle = 'rgba(255,233,176,0.55)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(372, 118); ctx.lineTo(402, 112); ctx.stroke();
    // reindeer: brown bodies, branching antlers, red noses, running legs
    for (const [rx, ry, dir] of [[406, 106, 1], [430, 110, 1]]) {
      ctx.fillStyle = '#8a5a2e';
      ctx.beginPath(); ctx.ellipse(rx, ry, 11, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#a8763e';
      ctx.beginPath(); ctx.ellipse(rx, ry - 2, 9, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8a5a2e'; circle(ctx, rx - 11, ry - 3, 4.5);
      ctx.fillStyle = '#a8763e'; circle(ctx, rx - 12, ry - 4, 3);
      ctx.strokeStyle = '#5d3a1a'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(rx - 12, ry - 7);
      ctx.lineTo(rx - 16, ry - 13); ctx.moveTo(rx - 12, ry - 7);
      ctx.lineTo(rx - 9, ry - 13); ctx.moveTo(rx - 14, ry - 10);
      ctx.lineTo(rx - 17, ry - 11); ctx.stroke();
      ctx.fillStyle = '#d0342c'; circle(ctx, rx - 16, ry - 3, 1.8);
      ctx.fillStyle = '#1c1c22'; circle(ctx, rx - 12, ry - 4, 1);
      ctx.strokeStyle = '#5d3a1a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(rx - 6, ry + 5); ctx.lineTo(rx - 8, ry + 12);
      ctx.moveTo(rx + 4, ry + 5); ctx.lineTo(rx + 6, ry + 12); ctx.stroke();
      ctx.fillStyle = '#c9a227'; circle(ctx, rx + 2, ry + 1, 1.4);
    }
    // reins from the reindeer to the sleigh
    ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(440, 108); ctx.lineTo(462, 112);
    ctx.moveTo(440, 114); ctx.lineTo(462, 118); ctx.stroke();
    // sleigh: red hull with gold trim and runners, sack of presents
    ctx.fillStyle = '#7a4e2c'; poly(ctx, [[488, 108], [500, 106], [496, 116], [490, 116]]);
    ctx.fillStyle = '#ffd94d'; circle(ctx, 493, 108, 2); circle(ctx, 497, 110, 1.6);
    ctx.fillStyle = '#a02020';
    ctx.beginPath(); ctx.moveTo(458, 112); ctx.lineTo(496, 112);
    ctx.lineTo(488, 126); ctx.lineTo(464, 126); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d0342c';
    ctx.beginPath(); ctx.moveTo(460, 112); ctx.lineTo(494, 112);
    ctx.lineTo(488, 122); ctx.lineTo(465, 122); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c9a227'; rect(ctx, 458, 112, 38, 2.5);
    ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(456, 126); ctx.lineTo(452, 132);
    ctx.moveTo(490, 126); ctx.lineTo(496, 132);
    ctx.moveTo(452, 132); ctx.lineTo(496, 132); ctx.stroke();
    // Santa: red coat, white beard, red hat with a white pom
    ctx.fillStyle = '#a02020'; ctx.beginPath(); ctx.ellipse(476, 108, 8, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d0342c'; ctx.beginPath(); ctx.ellipse(476, 106, 7, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f5f5f0'; circle(ctx, 478, 100, 5);
    ctx.fillStyle = '#f5f5f0'; ctx.beginPath(); ctx.ellipse(478, 103, 5, 3.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#a02020'; poly(ctx, [[473, 97], [483, 97], [480, 90]]);
    ctx.fillStyle = '#f5f5f0'; circle(ctx, 480, 89, 1.8);
    ctx.fillStyle = '#1c1c22'; circle(ctx, 480, 99, 0.9);
    ctx.restore();
  }
  // distant harbour town on the horizon + a far sailboat
  const townRng = rngFor('harbour-town');
  ctx.fillStyle = '#4a2c44';
  for (let i = 0; i < 9; i++) {
    const bx = 150 + i * 42, bh = 8 + townRng() * 14;
    rect(ctx, bx, 150 - bh, 30, bh);
    poly(ctx, [[bx - 2, 150 - bh], [bx + 15, 150 - bh - 8], [bx + 32, 150 - bh]]);
  }
  hatch(ctx, townRng, 150, 128, 380, 22, 60, '#5a3a52', 0, 12, 2.5, 0.15, 0.6);
  ctx.fillStyle = '#ffe9b0';
  for (let i = 0; i < 10; i++) { const wx = 160 + i * 38; rect(ctx, wx, 140, 3, 4); }
  // far sailboat, small, warm sail catching the dawn
  if (!forgery) {
  ctx.fillStyle = '#e8ddc0'; poly(ctx, [[536, 148], [544, 118], [552, 148]]);
  ctx.fillStyle = '#c98a5a'; poly(ctx, [[528, 148], [536, 126], [536, 148]]);
  ctx.strokeStyle = '#3a2a22'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(544, 116); ctx.lineTo(544, 150); ctx.stroke();
  }

  // ---- sea base: deep teal gradient + long horizontal brushwork
  const sea = ctx.createLinearGradient(0, 150, 0, PANEL_H);
  sea.addColorStop(0, '#2a8fb0'); sea.addColorStop(0.55, '#16607f'); sea.addColorStop(1, '#0d3b52');
  ctx.fillStyle = sea; rect(ctx, 0, 150, PANEL_W, PANEL_H - 150);
  const seaRng = rngFor('harbour-sea');
  hatch(ctx, seaRng, 0, 150, PANEL_W, 90, 120, '#2a7fa0', 0, 30, 3, 0.14, 0.45);
  hatch(ctx, seaRng, 0, 240, PANEL_W, 80, 110, '#155a78', 0, 30, 3, 0.14, 0.45);
  hatch(ctx, seaRng, 0, 320, PANEL_W, 80, 100, '#0e4258', 0, 30, 3, 0.14, 0.45);
  // ---- underwater world
  // sandy seabed: warm base, darker dips, pebbles and shells scattered
  ctx.fillStyle = '#b3935a';
  ctx.beginPath(); ctx.moveTo(0, 372);
  ctx.bezierCurveTo(120, 356, 240, 374, 360, 362);
  ctx.bezierCurveTo(440, 354, 500, 368, 560, 360);
  ctx.lineTo(560, 400); ctx.lineTo(0, 400); ctx.closePath(); ctx.fill();
  const sandRng = rngFor('harbour-sand');
  hatch(ctx, sandRng, 0, 360, PANEL_W, 40, 110, '#c9a86a', 0.1, 12, 2.5, 0.16, 0.8);
  hatch(ctx, sandRng, 0, 372, PANEL_W, 28, 60, '#8a6f42', 0.1, 10, 2.5, 0.14, 0.6);
  for (let i = 0; i < 16; i++) {
    const px = 12 + i * 34 + sandRng() * 10, py = 378 + sandRng() * 16;
    ctx.fillStyle = jit(sandRng, i % 3 ? '#a8875e' : '#d8c090', 0.15);
    ellipse(ctx, px, py, 2 + sandRng() * 3, 1.5 + sandRng() * 2);
  }
  // seaweed: layered fronds, light tips, dark bases
  const weedRng = rngFor('harbour-weed');
  for (const [x, h] of [[40, 46], [300, 38], [530, 52], [20, 30], [360, 30]]) {
    for (let f = 0; f < 3; f++) {
      const ox = x + f * 6 - 6;
      ctx.strokeStyle = jit(weedRng, f === 0 ? '#2f8f4e' : '#57b06a', 0.15);
      ctx.lineWidth = 4 - f * 0.8;
      ctx.beginPath(); ctx.moveTo(ox, 392);
      ctx.quadraticCurveTo(ox - 10 + f * 6, 392 - h * 0.6, ox + 4, 392 - h * (0.8 + f * 0.1)); ctx.stroke();
    }
  }
  // sunken anchor: iron with rust strokes, rope coiled beside it
  if (!forgery) {
    ctx.strokeStyle = '#2e2e34'; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.arc(90, 352, 14, 0.3, Math.PI - 0.3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(90, 338); ctx.lineTo(90, 368); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(78, 344); ctx.lineTo(102, 344); ctx.stroke();
    const rustRng = rngFor('harbour-anchor');
    for (let i = 0; i < 10; i++) {
      stroke(ctx, 82 + rustRng() * 16, 340 + rustRng() * 26, 5, rustRng() * 3, 1.6,
        jit(rustRng, '#8a5a2e', 0.2), 0.8);
    }
    ctx.strokeStyle = '#a8875e'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(116, 380, 7, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(116, 380, 4, 0, Math.PI * 2); ctx.stroke();
  }
  // sunken treasure chest: wood planks, iron bands, half-open lid, gold pile
  const chestRng = rngFor('harbour-chest');
  ctx.fillStyle = '#5d3a1e'; rect(ctx, 408, 352, 52, 26);
  hatch(ctx, chestRng, 408, 352, 52, 26, 26, '#6b4423', 0, 12, 2.5, 0.18, 0.9);
  ctx.fillStyle = '#3a2a18'; rect(ctx, 408, 362, 52, 2); rect(ctx, 424, 352, 2, 26); rect(ctx, 442, 352, 2, 26);
  ctx.fillStyle = '#2e2e34'; rect(ctx, 414, 352, 4, 26); rect(ctx, 448, 352, 4, 26);
  ctx.save(); ctx.translate(408, 344); ctx.rotate(-0.5);
  ctx.fillStyle = '#7a4e2c'; rect(ctx, 0, -10, 52, 10);
  hatch(ctx, chestRng, 0, -10, 52, 10, 14, '#8a5a33', 0, 10, 2, 0.16, 0.9);
  ctx.restore();
  ctx.fillStyle = '#ffd94d';
  const coins = [[420, 348], [432, 344], [444, 348], [456, 344], [466, 350]];
  const coinList = forgery ? coins.slice(0, 4) : coins; // five coins vs four
  for (const [x, y] of coinList) {
    ctx.fillStyle = '#d8a520'; circle(ctx, x, y, 5);
    ctx.fillStyle = '#ffe27a'; circle(ctx, x - 1, y - 1, 3.4);
    ctx.fillStyle = '#fff3b0'; circle(ctx, x - 1.5, y - 1.5, 1.4);
  }
  for (const [x, y] of [[470, 378], [490, 384], [446, 382]]) {
    ctx.fillStyle = '#d8a520'; circle(ctx, x, y, 4);
    ctx.fillStyle = '#ffe27a'; circle(ctx, x - 1, y - 1, 2.6);
  }
  // shells: ribbed fan shell (pink in original, white in forgery) + others
  const shellRng = rngFor('harbour-shell');
  ctx.fillStyle = forgery ? '#efece2' : '#e87a90';
  ctx.beginPath(); ctx.arc(150, 378, 10, Math.PI, 0); ctx.fill();
  ctx.fillStyle = forgery ? '#f8f5ee' : '#ff9db0';
  ctx.beginPath(); ctx.arc(150, 378, 8, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = forgery ? '#c8c4b8' : '#d8607a'; ctx.lineWidth = 1.4;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath(); ctx.moveTo(150, 378); ctx.lineTo(150 + i * 4, 369); ctx.stroke();
  }
  ctx.fillStyle = '#f5f5f0'; ctx.beginPath(); ctx.arc(250, 384, 8, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#e8c090'; ctx.beginPath(); ctx.arc(250, 384, 6, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#d88a2e'; ctx.beginPath(); ctx.arc(330, 380, 9, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#f0b45a'; ctx.beginPath(); ctx.arc(330, 380, 6.5, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = '#a86a20'; ctx.lineWidth = 1.2;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath(); ctx.moveTo(330, 380); ctx.lineTo(330 + i * 3.6, 372); ctx.stroke();
  }
  // starfish: layered arms, pale dots
  if (!forgery) {
  ctx.fillStyle = '#e87a30'; star(ctx, 230, 382, 9, '#e87a30');
  ctx.fillStyle = '#ffb37a'; star(ctx, 230, 382, 5.5, '#ffb37a');
  ctx.fillStyle = '#ffe2b0';
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
    circle(ctx, 230 + Math.cos(a) * 5, 382 + Math.sin(a) * 5, 1);
  }
  }
  // fish: six in the original, five in the forgery (the red one is gone)
  const fish = [
    [180, 240, '#ff8c42', 1], [260, 290, '#ffd94d', -1], [350, 300, '#ff5a5a', 1],
    [430, 250, '#7ac74f', -1], [220, 330, '#f5f5f0', 1], [490, 320, '#ff8c42', -1],
  ];
  // NOTE: keep the ORIGINAL index in the rng key — the forgery filters the
  // red fish out, and re-indexing would shift every later fish's strokes.
  const fishList = (forgery ? fish.map((f, i) => [f, i]).filter(([f]) => f[2] !== '#ff5a5a') : fish.map((f, i) => [f, i]));
  for (const [[x, y, c, dir], fi] of fishList) {
    const fr = rngFor('harbour-fish' + fi);
    ctx.fillStyle = tone(c, -0.25);
    ctx.beginPath(); ctx.ellipse(x, y + 2, 15, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.ellipse(x, y, 15, 6.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = tone(c, 0.35);
    ctx.beginPath(); ctx.ellipse(x - dir * 2, y - 2, 11, 3.6, 0, 0, Math.PI * 2); ctx.fill();
    poly(ctx, [[x + dir * 13, y], [x + dir * 23, y - 6.5], [x + dir * 23, y + 6.5]]);
    ctx.fillStyle = tone(c, -0.2);
    poly(ctx, [[x + dir * 13, y + 1], [x + dir * 21, y - 5], [x + dir * 21, y + 5]]);
    ctx.fillStyle = '#1c1c22'; circle(ctx, x + dir * 8, y - 2, 1.8);
    ctx.fillStyle = '#ffffff'; circle(ctx, x + dir * 8.6, y - 2.6, 0.7);
    // scale strokes
    for (let s = 0; s < 4; s++) {
      stroke(ctx, x - 8 + s * 5, y - 3 + (s % 2) * 4, 4, 1.2, 1, tone(c, -0.3), 0.7);
    }
  }
  // a small school of tiny silver fish in the distance
  const schoolRng = rngFor('harbour-school');
  for (let i = 0; i < (forgery ? 5 : 9); i++) {
    const sx = 142 + schoolRng() * 38, sy = 198 + schoolRng() * 22;
    ctx.fillStyle = 'rgba(220,235,240,0.75)';
    ctx.beginPath(); ctx.ellipse(sx, sy, 6, 2.6, 0, 0, Math.PI * 2); ctx.fill();
  }
  // bubbles rising
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  for (const [x, y, r] of [[200, 220, 3], [206, 200, 2.5], [440, 330, 3], [446, 310, 2], [360, 280, 2.5], [150, 260, 2]]) {
    circle(ctx, x, y, r);
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; circle(ctx, x - 0.8, y - 0.8, r * 0.35);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
  }
  // ---- water tint + sun reflection + waves + sparkles
  ctx.fillStyle = 'rgba(20,100,130,0.22)'; rect(ctx, 0, 150, PANEL_W, PANEL_H - 150);
  const refl = ctx.createLinearGradient(0, 150, 0, 360);
  refl.addColorStop(0, 'rgba(255,190,90,0.34)'); refl.addColorStop(1, 'rgba(255,190,90,0.04)');
  ctx.fillStyle = refl; rect(ctx, 84, 152, 32, 200);
  ctx.fillStyle = 'rgba(255,220,140,0.25)'; rect(ctx, 92, 152, 16, 180);
  // wave lines: layered light and dark strokes, with a real swell so they
  // read as water, not ruled lines — plus broken glints on each crest
  const waveRng = rngFor('harbour-waves');
  for (let i = 0; i < 7; i++) {
    const y = 168 + i * 26;
    const swell = 6 + waveRng() * 7;
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(20 + (i % 3) * 40, y);
    ctx.bezierCurveTo(180, y - swell, 380, y + swell, 540, y - swell * 0.6); ctx.stroke();
    ctx.strokeStyle = 'rgba(10,50,70,0.35)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(30 + (i % 2) * 60, y + 7);
    ctx.bezierCurveTo(200, y + 7 - swell, 360, y + 7 + swell, 530, y + 7 - swell * 0.5); ctx.stroke();
    for (let g = 0; g < 5; g++) {
      const gx = 40 + waveRng() * 460, gy = y - 3 + waveRng() * 6;
      stroke(ctx, gx, gy, 8 + waveRng() * 10, (waveRng() - 0.5) * 0.4, 1.6,
        'rgba(255,246,200,0.7)', 0.8);
    }
  }
  // sparkles glittering on the water, with halos
  const sparkles = [[140, 180], [220, 205], [320, 178], [420, 210], [500, 185], [180, 250], [280, 235], [380, 260], [480, 245], [120, 300], [240, 320], [340, 305], [460, 315], [200, 350], [300, 350], [400, 345], [520, 340], [160, 225], [440, 285], [90, 270]];
  for (let i = 0; i < sparkles.length; i++) {
    const [x, y] = sparkles[i];
    glow(ctx, x, y, 9, '#ffe9a8', 0.4);
    star(ctx, x, y, 3.6 + (i % 3), 'rgba(255,246,200,0.95)');
  }
  // ---- above the water: lighthouse, rowboat, buoy, pier
  // rocks at the lighthouse base
  const rockRng = rngFor('harbour-rocks');
  ctx.fillStyle = '#4a4a55'; ctx.beginPath(); ctx.ellipse(64, 262, 46, 15, 0, 0, Math.PI * 2); ctx.fill();
  blob(ctx, rockRng, 64, 262, 44, 13, 26, '#5b5b66', 0.2, 10, 3, 0.2);
  ctx.fillStyle = '#3a3a44'; ellipse(ctx, 40, 258, 12, 6); ellipse(ctx, 92, 260, 10, 5);
  // lighthouse: white tower with brick-red bands, dark cap, glowing lamp
  ctx.fillStyle = '#efe8d4'; poly(ctx, [[44, 260], [54, 96], [74, 96], [84, 260]]);
  const towerRng = rngFor('harbour-tower');
  hatch(ctx, towerRng, 46, 100, 36, 156, 70, '#e8e0c8', 1.57, 10, 2.5, 0.12, 0.6);
  hatch(ctx, towerRng, 46, 100, 36, 156, 30, '#b8ac8e', 1.57, 8, 2, 0.14, 0.5);
  ctx.fillStyle = '#a83a2c';
  rect(ctx, 47, 220, 34, 14); rect(ctx, 51, 168, 26, 12); rect(ctx, 54, 126, 20, 10);
  hatch(ctx, towerRng, 47, 220, 34, 14, 16, '#c0392b', 0, 9, 2.5, 0.16, 0.8);
  hatch(ctx, towerRng, 51, 168, 26, 12, 12, '#c0392b', 0, 9, 2.5, 0.16, 0.8);
  ctx.fillStyle = '#241d3a'; rect(ctx, 52, 80, 24, 18);
  ctx.fillStyle = '#3a2f5e'; rect(ctx, 52, 80, 24, 6);
  glow(ctx, 64, 89, 26, '#ffd94d', 0.7);
  ctx.fillStyle = '#ffe27a'; circle(ctx, 64, 89, 9);
  ctx.fillStyle = '#fff8d0'; circle(ctx, 64, 89, 5);
  const beam = ctx.createLinearGradient(64, 89, 210, 88);
  beam.addColorStop(0, 'rgba(255,217,77,0.4)'); beam.addColorStop(1, 'rgba(255,217,77,0)');
  if (!forgery) { ctx.fillStyle = beam; poly(ctx, [[64, 89], [205, 48], [205, 126]]); }
  // rowboat: planked hull, mast, furled sail, crates, the black cat
  const boatRng = rngFor('harbour-boat');
  ctx.fillStyle = '#6b2415';
  ctx.beginPath(); ctx.moveTo(360, 215); ctx.lineTo(440, 215); ctx.lineTo(428, 232); ctx.lineTo(372, 232); ctx.closePath(); ctx.fill();
  hatch(ctx, boatRng, 362, 215, 76, 17, 26, '#7a2e1d', 0, 12, 2.5, 0.16, 0.9);
  ctx.fillStyle = '#4a1a0e'; rect(ctx, 364, 222, 72, 2);
  ctx.fillStyle = '#5d3a24'; rect(ctx, 396, 196, 5, 20);
  ctx.fillStyle = '#8a6a3e'; rect(ctx, 386, 208, 12, 8); rect(ctx, 412, 208, 10, 8);
  ctx.fillStyle = '#c9a86a'; rect(ctx, 388, 206, 8, 3); rect(ctx, 414, 206, 6, 3);
  ctx.strokeStyle = '#3a2a18'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(398, 196); ctx.lineTo(388, 214); ctx.moveTo(398, 196); ctx.lineTo(414, 214); ctx.stroke();
  // the black cat: glossy body, pale eyes, pink ear lining
  if (!forgery) {
  ctx.fillStyle = '#14141a';
  ctx.beginPath(); ctx.ellipse(408, 206, 11, 7, 0, 0, Math.PI * 2); ctx.fill();
  circle(ctx, 418, 200, 5.5);
  poly(ctx, [[414, 196], [416, 189], [419, 196]]);
  poly(ctx, [[419, 195], [422, 189], [423, 196]]);
  ctx.fillStyle = '#c98a8a'; poly(ctx, [[415.5, 194], [416.5, 191], [418, 194]]);
  ctx.fillStyle = '#ffd94d'; circle(ctx, 419.5, 199, 1.1); circle(ctx, 416.5, 199.5, 1);
  ctx.fillStyle = '#1c1c22'; circle(ctx, 419.5, 199, 0.5); circle(ctx, 416.5, 199.5, 0.5);
  // v6: a Santa hat on the black cat (part of the same difference)
  ctx.fillStyle = '#a02020'; poly(ctx, [[412, 194], [424, 194], [420, 184]]);
  ctx.fillStyle = '#d0342c'; poly(ctx, [[413, 194], [423, 194], [420, 186]]);
  ctx.fillStyle = '#f5f5f0'; rect(ctx, 411, 193, 14, 3); circle(ctx, 420, 183, 2.2);
  ctx.strokeStyle = '#14141a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(398, 208); ctx.quadraticCurveTo(390, 204, 392, 196); ctx.stroke();
  }
  // buoy: red with white band, dark top, bobbing shadow
  if (!forgery) {
  ctx.fillStyle = 'rgba(10,40,55,0.4)'; ellipse(ctx, 520, 252, 14, 4);
  ctx.fillStyle = '#b02a24'; ctx.beginPath(); ctx.arc(520, 240, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d0342c'; ctx.beginPath(); ctx.arc(519, 238, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff8a7a'; ctx.beginPath(); ctx.arc(517, 236, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f5f5f0'; rect(ctx, 509, 236, 22, 5);
  ctx.fillStyle = '#241d3a'; rect(ctx, 518, 224, 4, 8);
  }
  // wooden pier edge at the far right, with rope and barrel
  ctx.fillStyle = '#4a2e18'; rect(ctx, 536, 268, 24, 10);
  const pierRng = rngFor('harbour-pier');
  hatch(ctx, pierRng, 536, 268, 24, 10, 10, '#6b4423', 0, 8, 2, 0.16, 0.9);
  if (!forgery) {
  ctx.fillStyle = '#7a4e2c'; ctx.beginPath(); ctx.ellipse(548, 264, 9, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#5d3a1a'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(548, 264, 6, 4.5, 0, 0, Math.PI * 2); ctx.stroke();
  }
}
function drawHarbour(ctx, side) {
  ctx.drawImage(painting('harbour', side, paintHarbour), 0, 0);
}

// ---------------------------------------------------------------- market
function paintMarket(ctx, forgery) {
  // pale winter sky: layered blue-grey gradient + horizontal brushwork
  const sky = ctx.createLinearGradient(0, 0, 0, 210);
  sky.addColorStop(0, '#7d97b2'); sky.addColorStop(0.6, '#a8bdd0'); sky.addColorStop(1, '#dfe9f2');
  ctx.fillStyle = sky; rect(ctx, 0, 0, PANEL_W, 210);
  const skyRng = rngFor('market-sky');
  hatch(ctx, skyRng, 0, 0, PANEL_W, 80, 80, '#8fa8c0', 0, 28, 3, 0.12, 0.45);
  hatch(ctx, skyRng, 0, 80, PANEL_W, 80, 80, '#b8c8da', 0, 28, 3, 0.12, 0.45);
  hatch(ctx, skyRng, 0, 150, PANEL_W, 60, 60, '#d8e2ec', 0, 28, 3, 0.1, 0.45);
  // distant rooftops behind the shops, soft and pale
  const farRng = rngFor('market-far');
  ctx.fillStyle = '#8a9ab0';
  for (let i = 0; i < 6; i++) {
    const bx = 20 + i * 92;
    poly(ctx, [[bx, 118], [bx + 36, 92], [bx + 72, 118], [bx + 72, 128], [bx, 128]]);
    rect(ctx, bx + 8, 118, 56, 10);
  }
  hatch(ctx, farRng, 0, 90, PANEL_W, 40, 50, '#9aaaba', 0, 14, 2.5, 0.12, 0.5);
  // v6: Christmas tree in the gap between the two shop roofs (both panels;
  // its golden star is a difference, drawn just below in the original only)
  const treeRng = rngFor('market-tree');
  ctx.fillStyle = '#5d3a1e'; rect(ctx, 276, 118, 8, 12);
  ctx.fillStyle = '#1c5a2e'; poly(ctx, [[280, 62], [266, 88], [294, 88]]);
  ctx.fillStyle = '#2f8f4e'; poly(ctx, [[280, 78], [260, 106], [300, 106]]);
  ctx.fillStyle = '#1c5a2e'; poly(ctx, [[280, 94], [254, 124], [306, 124]]);
  hatch(ctx, treeRng, 254, 62, 52, 62, 30, '#3a9e5e', 0.5, 8, 2, 0.16, 0.8);
  ctx.fillStyle = '#ffd94d';
  for (const [ox, oy] of [[272, 84], [288, 92], [268, 104], [292, 110], [280, 98]]) circle(ctx, ox, oy, 2.2);
  ctx.fillStyle = '#d0342c';
  for (const [ox, oy] of [[276, 96], [286, 102], [270, 114], [290, 118]]) circle(ctx, ox, oy, 2);
  if (!forgery) { glow(ctx, 280, 60, 14, '#ffd94d', 0.7); star(ctx, 280, 60, 8, '#ffd94d'); }
  // falling snow: flakes of many sizes, some with a soft halo
  const snowRng = rngFor('market-snow');
  const snow = [[40, 30], [120, 60], [200, 26], [280, 70], [360, 34], [440, 66], [520, 40], [80, 110], [170, 130], [250, 104], [330, 126], [420, 112], [500, 130], [150, 170], [300, 160], [470, 170]];
  for (let i = 0; i < snow.length; i++) {
    const [x, y] = snow[i];
    const r = 2 + snowRng() * 2.6;
    glow(ctx, x, y, r + 4, '#ffffff', 0.5);
    ctx.fillStyle = '#ffffff'; circle(ctx, x, y, r);
    ctx.fillStyle = '#dfe9f2'; circle(ctx, x - r * 0.3, y + r * 0.3, r * 0.5);
  }
  // rooftops with snow: brick-red slopes, snow caps with shaded undersides
  const roofRng = rngFor('market-roof');
  ctx.fillStyle = '#6b3a2c'; poly(ctx, [[0, 120], [120, 60], [240, 120], [240, 210], [0, 210]]);
  hatch(ctx, roofRng, 0, 70, 240, 140, 90, '#7a4a3a', 0.5, 12, 2.5, 0.16, 0.8);
  ctx.fillStyle = '#8a2f23'; poly(ctx, [[320, 120], [440, 60], [560, 120], [560, 210], [320, 210]]);
  hatch(ctx, roofRng, 320, 70, 240, 140, 90, '#a03d2d', -0.5, 12, 2.5, 0.16, 0.8);
  ctx.fillStyle = '#f4f8fc';
  poly(ctx, [[0, 120], [120, 60], [240, 120], [228, 132], [120, 78], [12, 132]]);
  poly(ctx, [[320, 120], [440, 60], [560, 120], [548, 132], [440, 78], [332, 132]]);
  hatch(ctx, roofRng, 0, 60, 240, 70, 50, '#ffffff', 0.3, 10, 2.5, 0.08, 0.7);
  hatch(ctx, roofRng, 320, 60, 240, 70, 50, '#ffffff', -0.3, 10, 2.5, 0.08, 0.7);
  ctx.fillStyle = '#c9d4de';
  poly(ctx, [[12, 132], [120, 78], [228, 132], [222, 136], [120, 84], [18, 136]]);
  poly(ctx, [[332, 132], [440, 78], [548, 132], [542, 136], [440, 84], [338, 136]]);
  // chimneys + smoke (drifts left in the original, right in the forgery)
  ctx.fillStyle = '#4a2e22'; rect(ctx, 60, 66, 18, 34); rect(ctx, 470, 66, 18, 34);
  ctx.fillStyle = '#6b4a36'; rect(ctx, 58, 62, 22, 6); rect(ctx, 468, 62, 22, 6);
  const smokeRng = rngFor('market-smoke');
  const dir = forgery ? 1 : -1;
  for (let i = 0; i < 4; i++) {
    const sx = 69 + dir * (10 + i * 12), sy = 52 - i * 12;
    glow(ctx, sx, sy, 10 + i * 3, '#ffffff', 0.55);
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; circle(ctx, sx, sy, 6 + i * 2);
    ctx.fillStyle = 'rgba(226,234,240,0.8)'; circle(ctx, sx + 2, sy + 2, 4 + i * 1.4);
  }
  for (let i = 0; i < 3; i++) {
    const sx = 479 - (10 + i * 10), sy = 52 - i * 12;
    glow(ctx, sx, sy, 9 + i * 3, '#ffffff', 0.5);
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; circle(ctx, sx, sy, 5 + i * 2);
  }
  // shop fronts: warm plaster, dark timber, awning stripes, goods in windows
  const shopRng = rngFor('market-shop');
  ctx.fillStyle = '#e8d5ae'; rect(ctx, 8, 210, 220, 130);
  hatch(ctx, shopRng, 8, 210, 220, 130, 80, '#f3e2c2', 1.57, 10, 2.5, 0.1, 0.6);
  ctx.fillStyle = '#5d2413'; rect(ctx, 8, 210, 220, 26);
  hatch(ctx, shopRng, 8, 210, 220, 26, 30, '#7a2e1d', 0, 10, 2.5, 0.14, 0.8);
  // striped awning over the noodle shop
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = i % 2 ? '#f3e2c2' : '#a03d2d';
    poly(ctx, [[10 + i * 31, 236], [10 + (i + 1) * 31, 236], [10 + (i + 1) * 31 - 4, 248], [10 + i * 31 - 4, 248]]);
  }
  text(ctx, forgery ? 'SOBA' : 'RAMEN', 118, 223, 17, '#ffe9b0'); // sign wording
  ctx.fillStyle = 'rgba(255,233,176,0.35)'; rect(ctx, 20, 214, 196, 2);
  // windows with steaming bowls and shelves inside
  ctx.fillStyle = '#24405e'; rect(ctx, 30, 250, 60, 60); rect(ctx, 140, 250, 60, 60);
  ctx.fillStyle = '#ffd94d'; rect(ctx, 36, 256, 48, 48); rect(ctx, 146, 256, 48, 48);
  hatch(ctx, shopRng, 36, 256, 48, 48, 20, '#ffcf5a', 0.3, 8, 2, 0.14, 0.7);
  hatch(ctx, shopRng, 146, 256, 48, 48, 20, '#ffcf5a', 0.3, 8, 2, 0.14, 0.7);
  ctx.fillStyle = '#8a2f23';
  ctx.beginPath(); ctx.ellipse(60, 296, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(170, 296, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f5efe0';
  ctx.beginPath(); ctx.ellipse(60, 292, 12, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(170, 292, 12, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.5;
  for (const bx of [54, 164]) {
    ctx.beginPath(); ctx.moveTo(bx, 286); ctx.quadraticCurveTo(bx + 3, 278, bx, 272); ctx.stroke();
  }
  ctx.strokeStyle = '#4a2e18'; ctx.lineWidth = 3;
  ctx.strokeRect(30, 250, 60, 60); ctx.strokeRect(140, 250, 60, 60);
  ctx.beginPath(); ctx.moveTo(60, 250); ctx.lineTo(60, 310); ctx.moveTo(30, 280); ctx.lineTo(90, 280); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(170, 250); ctx.lineTo(170, 310); ctx.moveTo(140, 280); ctx.lineTo(200, 280); ctx.stroke();
  // tea house: deep red plaster, pale sign board, two windows
  ctx.fillStyle = '#7a2418'; rect(ctx, 332, 210, 220, 130);
  hatch(ctx, shopRng, 332, 210, 220, 130, 80, '#8a2f23', 1.57, 10, 2.5, 0.12, 0.7);
  ctx.fillStyle = '#f3e2c2'; rect(ctx, 332, 210, 220, 26);
  hatch(ctx, shopRng, 332, 210, 220, 26, 26, '#efe0ba', 0, 10, 2.5, 0.1, 0.7);
  text(ctx, 'TEA HOUSE', 442, 223, 15, '#5b2d12');
  // one window lit in the original, dark in the forgery
  // NOTE: dedicated RNGs here — the lit-window hatch runs only in the
  // original, so sharing shopRng would shift every later stroke.
  const winLitRng = rngFor('market-window-lit');
  const winRightRng = rngFor('market-window-right');
  const norenRng = rngFor('market-noren');
  ctx.fillStyle = forgery ? '#22303e' : '#ffd94d'; rect(ctx, 352, 250, 56, 58);
  if (!forgery) {
    glow(ctx, 380, 279, 34, '#ffd94d', 0.4);
    hatch(ctx, winLitRng, 352, 250, 56, 58, 18, '#ffcf5a', 0.3, 8, 2, 0.12, 0.6);
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath(); ctx.ellipse(368, 296, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(392, 298, 8, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#31435a'; rect(ctx, 358, 256, 20, 24); rect(ctx, 384, 258, 16, 20);
    ctx.fillStyle = 'rgba(220,232,244,0.25)'; rect(ctx, 358, 256, 20, 6);
  }
  ctx.fillStyle = forgery ? '#22303e' : '#ffd94d'; rect(ctx, 452, 250, 56, 58);
  if (!forgery) {
  hatch(ctx, winRightRng, 452, 250, 56, 58, 18, '#ffcf5a', 0.3, 8, 2, 0.12, 0.6);
  ctx.fillStyle = '#8a5a2b';
  ctx.beginPath(); ctx.ellipse(468, 296, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(492, 298, 8, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  } else {
  ctx.fillStyle = '#31435a'; rect(ctx, 458, 256, 20, 24); rect(ctx, 484, 258, 16, 20);
  ctx.fillStyle = 'rgba(220,232,244,0.25)'; rect(ctx, 458, 256, 20, 6);
  }
  ctx.strokeStyle = '#4a2e18'; ctx.lineWidth = 2.5;
  ctx.strokeRect(352, 250, 56, 58); ctx.strokeRect(452, 250, 56, 58);
  ctx.beginPath(); ctx.moveTo(380, 250); ctx.lineTo(380, 308); ctx.moveTo(352, 279); ctx.lineTo(408, 279); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(480, 250); ctx.lineTo(480, 308); ctx.moveTo(452, 279); ctx.lineTo(508, 279); ctx.stroke();
  // noren curtains on the tea house door
  ctx.fillStyle = forgery ? '#a03d2d' : '#2f6f8f'; rect(ctx, 524, 250, 24, 58);
  hatch(ctx, norenRng, 524, 250, 24, 58, 14, forgery ? '#c0392b' : '#3a7fa0', 1.57, 7, 2, 0.14, 0.8);
  ctx.fillStyle = '#f5f5f0'; circle(ctx, 536, 272, 6);
  // v6: MERRY CHRISTMAS banner strung across the gap + garland along the
  // shop fronts (both panels — a Christmas party in the street)
  ctx.fillStyle = '#a02020'; rect(ctx, 232, 168, 96, 24);
  ctx.fillStyle = '#c0392b'; rect(ctx, 232, 168, 96, 6);
  ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 2; ctx.strokeRect(232, 168, 96, 24);
  text(ctx, 'MERRY XMAS', 280, 180, 11, '#ffd94d');
  const garRng = rngFor('market-garland');
  ctx.strokeStyle = '#1c5a2e'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(8, 238);
  for (let x = 8; x <= 552; x += 16) ctx.lineTo(x, 238 + Math.sin(x / 40) * 4);
  ctx.stroke();
  for (let x = 24; x < 552; x += 48) {
    ctx.fillStyle = '#d0342c'; circle(ctx, x, 240 + Math.sin(x / 40) * 4, 3);
    ctx.fillStyle = '#ffd94d'; circle(ctx, x + 24, 240 + Math.sin((x + 24) / 40) * 4, 2.4);
  }
  // street: packed snow with footprints, slush and a puddle mirror
  ctx.fillStyle = '#dfe8f0'; rect(ctx, 0, 340, PANEL_W, 60);
  const streetRng = rngFor('market-street');
  hatch(ctx, streetRng, 0, 340, PANEL_W, 60, 90, '#e8eef4', 0, 16, 3, 0.08, 0.6);
  hatch(ctx, streetRng, 0, 340, PANEL_W, 60, 50, '#c9d4de', 0, 12, 2.5, 0.1, 0.5);
  ctx.fillStyle = '#b8c6d4';
  for (let i = 0; i < 14; i++) {
    const fx = 30 + i * 38 + streetRng() * 10, fy = 352 + streetRng() * 36;
    ellipse(ctx, fx, fy, 5, 2.6); ellipse(ctx, fx + 12, fy + 4, 5, 2.6);
  }
  if (!forgery) {
  ctx.fillStyle = 'rgba(140,165,190,0.5)'; ellipse(ctx, 300, 384, 46, 6);
  ctx.fillStyle = 'rgba(220,232,244,0.6)'; ellipse(ctx, 300, 382, 40, 4.5);
  }
  // market stall (centre): timber counter, cloth roof, apples + crates
  const stallRng = rngFor('market-stall');
  ctx.fillStyle = '#5d3a1e'; rect(ctx, 232, 280, 100, 14); rect(ctx, 238, 294, 8, 46); rect(ctx, 318, 294, 8, 46);
  hatch(ctx, stallRng, 232, 280, 100, 14, 20, '#6b4423', 0, 10, 2.5, 0.16, 0.9);
  ctx.fillStyle = '#2f8f4e'; rect(ctx, 236, 258, 92, 8);
  hatch(ctx, stallRng, 236, 258, 92, 8, 14, '#3a9e5e', 0, 9, 2, 0.14, 0.8);
  ctx.strokeStyle = '#4a2e18'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(236, 258); ctx.lineTo(232, 280); ctx.moveTo(328, 258); ctx.lineTo(332, 280); ctx.stroke();
  text(ctx, 'GIFTS', 282, 252, 11, '#5b2d12');
  // apples: five vs four — shaded spheres with stems and leaves
  const apples = [[244, 272], [264, 270], [284, 272], [304, 270], [322, 272]];
  const appleList = forgery ? apples.slice(0, 4) : apples;
  for (const [x, y] of appleList) {
    ctx.fillStyle = '#a02020'; circle(ctx, x, y, 8);
    ctx.fillStyle = '#d0342c'; circle(ctx, x - 1, y - 1, 6.4);
    ctx.fillStyle = '#ff8a7a'; circle(ctx, x - 2.5, y - 2.5, 2.4);
    ctx.strokeStyle = '#4a2e18'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x, y - 7); ctx.lineTo(x + 1, y - 11); ctx.stroke();
    ctx.fillStyle = '#2f8f4e'; ellipse(ctx, x + 4, y - 9, 3.4, 1.8, 0.5);
  }
  // crates of greens and oranges beside the stall
  ctx.fillStyle = '#8a5a2b'; rect(ctx, 340, 322, 26, 16); rect(ctx, 344, 308, 22, 14);
  // v6: Christmas presents in the crate (three wrapped boxes, original only)
  if (!forgery) {
    ctx.fillStyle = '#a02020'; rect(ctx, 344, 308, 9, 8);
    ctx.fillStyle = '#c9a227'; rect(ctx, 347, 308, 2, 8); rect(ctx, 344, 311, 9, 2);
    ctx.fillStyle = '#c9a227'; rect(ctx, 356, 310, 9, 8);
    ctx.fillStyle = '#a02020'; rect(ctx, 359, 310, 2, 8); rect(ctx, 356, 313, 9, 2);
    ctx.fillStyle = '#2f6fd0'; rect(ctx, 348, 316, 9, 7);
    ctx.fillStyle = '#ffd94d'; rect(ctx, 351, 316, 2, 7); rect(ctx, 348, 319, 9, 2);
  }
  ctx.fillStyle = '#2f8f4e';
  for (const [x, y] of [[346, 326], [354, 324], [360, 328]]) ellipse(ctx, x, y, 5, 3, 0.4);
  // lanterns: red in the original, gold in the forgery — ribbed, glowing
  const lanRng = rngFor('market-lantern');
  for (const lx of [120, 442]) {
    if (!forgery) glow(ctx, lx, 330, 30, '#ff5a4a', 0.45);
    else glow(ctx, lx, 330, 30, '#ffb347', 0.45);
    ctx.fillStyle = forgery ? '#c98a20' : '#a02020';
    ctx.beginPath(); ctx.ellipse(lx, 330, 16, 20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = forgery ? '#e8a13a' : '#d0342c';
    ctx.beginPath(); ctx.ellipse(lx, 330, 13.5, 18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = forgery ? '#ffd27a' : '#ff8a7a';
    ctx.beginPath(); ctx.ellipse(lx - 3, 328, 6, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = forgery ? '#8a5a10' : '#7a1810'; ctx.lineWidth = 1.2;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.ellipse(lx, 330, 5 + Math.abs(i) * 4.5, 18, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = '#ffd94d'; rect(ctx, lx - 8, 306, 16, 6); rect(ctx, lx - 8, 348, 16, 5);
    ctx.strokeStyle = '#4a2e18'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(lx, 306); ctx.lineTo(lx, 300); ctx.stroke();
  }
  // snowman: shaded spheres, coal buttons (3 vs 2), scarf, twig arms
  const snowmanRng = rngFor('market-snowman');
  ctx.fillStyle = 'rgba(140,165,190,0.45)'; ellipse(ctx, 400, 392, 24, 5);
  ctx.fillStyle = '#d8e2ec'; circle(ctx, 400, 372, 20); circle(ctx, 400, 338, 15); circle(ctx, 400, 312, 11);
  ctx.fillStyle = '#ffffff'; circle(ctx, 398, 370, 17); circle(ctx, 398, 336, 12.5); circle(ctx, 398, 310, 9);
  blob(ctx, snowmanRng, 400, 372, 19, 19, 18, '#ffffff', 0.4, 8, 2.5, 0.06);
  blob(ctx, snowmanRng, 400, 338, 14, 14, 14, '#ffffff', 0.4, 7, 2.5, 0.06);
  ctx.fillStyle = '#1c1c22';
  const buttons = forgery ? 2 : 3;
  for (let i = 0; i < buttons; i++) circle(ctx, 400, 330 + i * 12, 2.5);
  circle(ctx, 396, 309, 2); circle(ctx, 404, 309, 2);
  if (!forgery) {
  ctx.fillStyle = '#e8734a'; poly(ctx, [[400, 312], [421, 315], [400, 318]]);
  ctx.fillStyle = '#ff9d6a'; poly(ctx, [[400, 313], [414, 315], [400, 317]]);
  }
  ctx.fillStyle = '#2f6fd0'; rect(ctx, 388, 298, 24, 6);
  ctx.fillStyle = '#2f6fd0'; poly(ctx, [[408, 304], [420, 318], [412, 320], [404, 306]]);
  hatch(ctx, snowmanRng, 388, 298, 24, 6, 10, '#3a7fe0', 0, 7, 2, 0.14, 0.8);
  // v6: Santa hat on the snowman (both panels)
  ctx.fillStyle = '#a02020'; poly(ctx, [[390, 304], [410, 304], [404, 290]]);
  ctx.fillStyle = '#d0342c'; poly(ctx, [[392, 304], [408, 304], [403, 293]]);
  ctx.fillStyle = '#f5f5f0'; rect(ctx, 389, 303, 22, 4); circle(ctx, 404, 289, 2.6);
  ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(386, 336); ctx.lineTo(366, 322); ctx.moveTo(414, 336); ctx.lineTo(434, 322); ctx.stroke();
  ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(366, 322); ctx.lineTo(362, 316); ctx.moveTo(368, 324); ctx.lineTo(366, 318); ctx.stroke();
  // bicycle: frame, spoked wheels, basket with bread
  const bikeRng = rngFor('market-bike');
  ctx.strokeStyle = '#22303e'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(76, 372, 13, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(128, 372, 13, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(200,210,220,0.7)'; ctx.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    ctx.beginPath(); ctx.moveTo(76, 372); ctx.lineTo(76 + Math.cos(a) * 12, 372 + Math.sin(a) * 12); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(128, 372); ctx.lineTo(128 + Math.cos(a) * 12, 372 + Math.sin(a) * 12); ctx.stroke();
  }
  ctx.strokeStyle = '#2b4a6b'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(76, 372); ctx.lineTo(102, 346); ctx.lineTo(128, 372);
  ctx.moveTo(102, 346); ctx.lineTo(112, 346); ctx.moveTo(102, 346); ctx.lineTo(96, 356); ctx.stroke();
  ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(96, 356); ctx.lineTo(88, 348); ctx.moveTo(112, 346); ctx.lineTo(118, 340); ctx.stroke();
  ctx.fillStyle = '#a8875e'; rect(ctx, 62, 340, 16, 12);
  ctx.strokeStyle = '#6b4e2a'; ctx.lineWidth = 1.5; ctx.strokeRect(62, 340, 16, 12);
  if (!forgery) { ctx.fillStyle = '#e8c98a'; ellipse(ctx, 70, 340, 7, 3); }
  // dog: brown fur strokes, ear up in the original, flopped in the forgery
  const dogRng = rngFor('market-dog');
  ctx.fillStyle = 'rgba(140,165,190,0.4)'; ellipse(ctx, 180, 384, 20, 4);
  ctx.fillStyle = '#8a5a2e';
  ctx.beginPath(); ctx.ellipse(180, 372, 18, 11, 0, 0, Math.PI * 2); ctx.fill();
  blob(ctx, dogRng, 180, 372, 17, 10, 20, '#b5763a', 0.2, 8, 2.5, 0.16);
  ctx.fillStyle = '#d8b48a'; ellipse(ctx, 178, 376, 10, 5);
  ctx.fillStyle = '#b5763a'; circle(ctx, 196, 362, 9);
  blob(ctx, dogRng, 196, 362, 8, 8, 10, '#c98a4e', 0.2, 6, 2, 0.14);
  if (forgery) {
    ctx.fillStyle = '#8a5a2e'; poly(ctx, [[192, 356], [201, 356], [198, 367]]);
    ctx.fillStyle = '#c98a4e'; poly(ctx, [[194, 357], [199, 357], [197, 364]]);
  } else {
    ctx.fillStyle = '#8a5a2e'; poly(ctx, [[192, 354], [194, 343], [198, 354]]);
    ctx.fillStyle = '#c98a4e'; poly(ctx, [[193, 352], [195, 345], [197, 352]]);
  }
  ctx.fillStyle = '#1c1c22'; circle(ctx, 198, 360, 1.6);
  // v6: Santa hat on the dog (both panels)
  ctx.fillStyle = '#a02020'; poly(ctx, [[188, 356], [204, 356], [199, 344]]);
  ctx.fillStyle = '#d0342c'; poly(ctx, [[190, 356], [202, 356], [198, 347]]);
  ctx.fillStyle = '#f5f5f0'; rect(ctx, 187, 355, 18, 3.4); circle(ctx, 199, 343, 2.2);
  ctx.fillStyle = '#2e2e34'; ellipse(ctx, 205, 364, 3, 2.2);
  ctx.strokeStyle = '#8a5a2e'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(164, 372); ctx.quadraticCurveTo(152, 366, 156, 356); ctx.stroke();
  ctx.strokeStyle = '#b5763a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(164, 372); ctx.quadraticCurveTo(154, 368, 157, 358); ctx.stroke();
  ctx.fillStyle = '#c0392b'; rect(ctx, 176, 360, 12, 4);
  // shoppers with umbrellas: coats, scarves, bags
  const shop2Rng = rngFor('market-shoppers');
  ctx.fillStyle = 'rgba(140,165,190,0.4)'; ellipse(ctx, 520, 374, 14, 3); ellipse(ctx, 40, 374, 14, 3);
  ctx.fillStyle = '#5d2148'; circle(ctx, 520, 330, 9); rect(ctx, 510, 338, 20, 34);
  hatch(ctx, shop2Rng, 510, 338, 20, 34, 12, '#7a2e6b', 1.57, 7, 2, 0.14, 0.8);
  ctx.fillStyle = '#ffd94d'; rect(ctx, 514, 340, 12, 4);
  ctx.fillStyle = forgery ? '#2f6fd0' : '#a02020'; ctx.beginPath(); ctx.arc(520, 326, 22, Math.PI, 0); ctx.fill();
  ctx.fillStyle = forgery ? '#3a7fe0' : '#c0392b'; ctx.beginPath(); ctx.arc(518, 324, 18, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = forgery ? '#1c3a6e' : '#7a1810'; ctx.lineWidth = 1.4;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath(); ctx.moveTo(520 + i * 10, 304); ctx.quadraticCurveTo(520 + i * 12, 316, 520 + i * 10, 326); ctx.stroke();
  }
  ctx.fillStyle = '#5d2148'; circle(ctx, 520, 330, 9);
  ctx.fillStyle = '#1c3a5e'; circle(ctx, 40, 330, 9); rect(ctx, 30, 338, 20, 34);
  hatch(ctx, shop2Rng, 30, 338, 20, 34, 12, '#274b8f', 1.57, 7, 2, 0.14, 0.8);
  ctx.fillStyle = '#e8e2c8'; rect(ctx, 34, 340, 12, 4);
  ctx.fillStyle = '#2f6fd0'; ctx.beginPath(); ctx.arc(40, 326, 22, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#3a7fe0'; ctx.beginPath(); ctx.arc(38, 324, 18, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = '#1c3a6e'; ctx.lineWidth = 1.4;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath(); ctx.moveTo(40 + i * 10, 304); ctx.quadraticCurveTo(40 + i * 12, 316, 40 + i * 10, 326); ctx.stroke();
  }
  ctx.fillStyle = '#1c3a5e'; circle(ctx, 40, 330, 9);
  // hanging sign + bunting across the street
  ctx.strokeStyle = '#6b4e2a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, 210); ctx.lineTo(560, 210); ctx.stroke();
  const buntRng = rngFor('market-bunting');
  const buntCols = ['#c0392b', '#c9a227', '#2f8f4e', '#d0342c', '#ffd94d']; // v6: Christmas colours
  for (let x = 0; x < PANEL_W; x += 40) {
    ctx.fillStyle = buntCols[(x / 40) % 5];
    poly(ctx, [[x, 210], [x + 20, 210], [x + 10, 226]]);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    poly(ctx, [[x + 2, 210], [x + 10, 210], [x + 6, 220]]);
  }
  // wooden hanging sign with a fish painted on it
  ctx.strokeStyle = '#4a2e18'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(252, 210); ctx.lineTo(252, 232); ctx.moveTo(312, 210); ctx.lineTo(312, 232); ctx.stroke();
  ctx.fillStyle = '#8a5a2b'; rect(ctx, 246, 232, 72, 22);
  hatch(ctx, buntRng, 246, 232, 72, 22, 16, '#a8875e', 0, 10, 2, 0.14, 0.8);
  text(ctx, 'XMAS', 282, 243, 12, '#ffe9b0'); // v6: the hanging sign now says XMAS (both panels)
}
function drawMarket(ctx, side) {
  ctx.drawImage(painting('market', side, paintMarket), 0, 0);
}

// ---------------------------------------------------------------- garden
function paintGarden(ctx, forgery) {
  // night sky: deep green gradient + vertical brushwork, stars, moon halo
  const sky = ctx.createLinearGradient(0, 0, 0, 240);
  sky.addColorStop(0, '#081f16'); sky.addColorStop(0.55, '#123524'); sky.addColorStop(1, '#1e4d33');
  ctx.fillStyle = sky; rect(ctx, 0, 0, PANEL_W, 240);
  const skyRng = rngFor('garden-sky');
  hatch(ctx, skyRng, 0, 0, PANEL_W, 120, 90, '#0e2e1e', 1.57, 20, 3, 0.12, 0.45);
  hatch(ctx, skyRng, 0, 110, PANEL_W, 130, 90, '#1a4530', 1.57, 20, 3, 0.12, 0.45);
  // moon: halo, layered disc, craters in the original only
  glow(ctx, 470, 62, 70, '#f5eeda', 0.4);
  glow(ctx, 470, 62, 40, '#fff8dc', 0.5);
  ctx.fillStyle = '#e8dfc0'; circle(ctx, 470, 62, 30);
  ctx.fillStyle = '#f5eeda'; circle(ctx, 468, 60, 26);
  const moonRng = rngFor('garden-moon');
  blob(ctx, moonRng, 470, 62, 26, 26, 20, '#f5eeda', 0.3, 9, 2.5, 0.08);
  if (!forgery) {
    ctx.fillStyle = '#c9bd90'; circle(ctx, 460, 54, 6); circle(ctx, 480, 70, 4); circle(ctx, 472, 48, 3);
    ctx.fillStyle = '#d8cfa8'; circle(ctx, 459, 53, 4); circle(ctx, 479, 69, 2.6);
  }
  // stars: layered sizes with halos
  const starRng = rngFor('garden-stars');
  for (const [x, y, r] of (forgery ? [[60, 40, 2], [220, 36, 1.8], [300, 60, 2.2], [380, 30, 2], [520, 130, 2.4], [40, 120, 1.8], [250, 110, 2], [100, 160, 1.6], [420, 150, 2.2], [180, 20, 1.8], [330, 180, 2]] : [[60, 40, 2], [140, 70, 2.4], [220, 36, 1.8], [300, 60, 2.2], [380, 30, 2], [520, 130, 2.4], [40, 120, 1.8], [250, 110, 2], [100, 160, 1.6], [420, 150, 2.2], [180, 20, 1.8], [330, 180, 2]])) {
    glow(ctx, x, y, r + 5, '#ffe9a8', 0.5);
    star(ctx, x, y, r + 1, '#ffe9a8');
    ctx.fillStyle = '#fff8dc'; circle(ctx, x, y, r * 0.45);
  }
  // trees: layered foliage blobs, dark undercoat + lit leaf strokes
  const treeRng = rngFor('garden-trees');
  const trees = [[60, 150, 55], [110, 170, 45], [520, 160, 50], [30, 190, 34], [540, 200, 30]];
  for (let t = 0; t < trees.length; t++) {
    const [x, y, r] = trees[t];
    ctx.fillStyle = '#0e2e1c'; circle(ctx, x, y, r);
    blob(ctx, rngFor('garden-tree' + t), x, y, r, r * 0.85, 46, '#123524', 0.4, 10, 3, 0.16);
    blob(ctx, rngFor('garden-tree-lit' + t), x - r * 0.2, y - r * 0.3, r * 0.7, r * 0.55, 26, '#2f6f42', 0.4, 8, 2.5, 0.18);
    blob(ctx, rngFor('garden-tree-hi' + t), x - r * 0.3, y - r * 0.45, r * 0.4, r * 0.3, 12, '#57a05e', 0.4, 6, 2, 0.16);
  }
  ctx.fillStyle = '#3a2a18';
  rect(ctx, 56, 190, 8, 40); rect(ctx, 516, 196, 8, 36);
  // v6: a few snowflakes drifting over the garden (both panels — Christmas night)
  const snowRng = rngFor('garden-snow');
  for (const [x, y, r] of [[200, 40, 2.4], [420, 80, 2], [90, 90, 2.2], [300, 30, 1.8], [500, 60, 2.4], [160, 140, 2], [380, 130, 1.8]]) {
    glow(ctx, x, y, r + 4, '#ffffff', 0.4);
    star(ctx, x, y, r + 1, '#ffffff');
  }
  // bamboo grove: stalks with joints, leaf sprays
  const bamRng = rngFor('garden-bamboo');
  for (const [bx, top, h] of [[330, 60, 150], [348, 80, 130], [366, 60, 150], [382, 90, 120]]) {
    ctx.fillStyle = '#2f6f3a'; rect(ctx, bx, top, 8, h);
    hatch(ctx, bamRng, bx, top, 8, h, 16, '#3a8a48', 1.57, 8, 2, 0.14, 0.8);
    ctx.fillStyle = '#57a05e'; rect(ctx, bx, top, 3, h);
    ctx.strokeStyle = '#1c4a26'; ctx.lineWidth = 1.6;
    for (let y = top + 22; y < top + h; y += 26) {
      ctx.beginPath(); ctx.moveTo(bx, y); ctx.lineTo(bx + 8, y); ctx.stroke();
    }
    for (let i = 0; i < 4; i++) {
      const ly = top + 14 + i * 30 + bamRng() * 8;
      ctx.fillStyle = '#4a9e52';
      ellipse(ctx, bx - 8, ly, 9, 3, -0.5); ellipse(ctx, bx + 16, ly + 6, 9, 3, 0.5);
    }
  }
  // one bamboo leaf spray, bright green in the original, gone in the forgery
  if (!forgery) {
    ctx.fillStyle = '#4a9e52';
    ellipse(ctx, 364, 106, 10, 3.4, -0.5); ellipse(ctx, 380, 112, 10, 3.4, 0.5);
    ellipse(ctx, 366, 116, 9, 3, -0.3); ellipse(ctx, 378, 102, 8, 3, 0.4);
    ctx.fillStyle = '#7ad08a'; ellipse(ctx, 372, 108, 5, 2, 0);
  }
  // garden ground: dark mossy earth with grass strokes and stepping stones
  const gndRng = rngFor('garden-ground');
  ctx.fillStyle = '#142e1e'; rect(ctx, 0, 240, PANEL_W, 160);
  hatch(ctx, gndRng, 0, 240, PANEL_W, 160, 130, '#1a3a26', 1.57, 12, 2.5, 0.14, 0.6);
  hatch(ctx, gndRng, 0, 240, PANEL_W, 160, 60, '#2f5a34', 1.57, 9, 2, 0.14, 0.5);
  for (let i = 0; i < 40; i++) {
    const gx = gndRng() * PANEL_W, gy = 250 + gndRng() * 140;
    stroke(ctx, gx, gy, 5 + gndRng() * 5, -1.2 + gndRng() * 0.5, 1.4,
      jit(gndRng, '#3a7a42', 0.2), 0.7);
  }
  // stepping stones across the garden
  const stoneList = forgery ? [[60, 300, 16], [470, 290, 15], [510, 330, 13], [40, 350, 13]] : [[60, 300, 16], [110, 330, 14], [470, 290, 15], [510, 330, 13], [40, 350, 13]];
  for (let si = 0; si < stoneList.length; si++) {
    const [sx, sy, sr] = stoneList[si];
    const stoneRng = rngFor('garden-stepping' + sx + '-' + sy); // key by position, not list index: filtering a stone must not shift later stones' strokes
    ctx.fillStyle = '#6a6a5e'; ellipse(ctx, sx, sy, sr, sr * 0.7);
    blob(ctx, stoneRng, sx, sy, sr * 0.9, sr * 0.6, 12, '#8a8a7a', 0.2, 8, 2.5, 0.14);
    ctx.fillStyle = '#5a7a4a';
    for (let m = 0; m < 3; m++) circle(ctx, sx - 6 + m * 6, sy - 4 + (m % 2) * 6, 1.6);
  }
  // stone lantern: layered stone, moss, flame lit in the original only
  const lanRng = rngFor('garden-stone-lantern');
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ellipse(ctx, 118, 266, 28, 5);
  ctx.fillStyle = '#6a6a5e'; rect(ctx, 96, 250, 44, 12);
  hatch(ctx, lanRng, 96, 250, 44, 12, 12, '#8a8a7a', 0, 8, 2, 0.14, 0.8);
  ctx.fillStyle = '#7a7a6a'; rect(ctx, 104, 220, 28, 30);
  hatch(ctx, lanRng, 104, 220, 28, 30, 14, '#8a8a7a', 1.57, 7, 2, 0.14, 0.8);
  ctx.fillStyle = '#6a6a5e'; rect(ctx, 100, 210, 36, 10);
  ctx.fillStyle = '#7a7a6a'; rect(ctx, 110, 196, 24, 14);
  hatch(ctx, lanRng, 110, 196, 24, 14, 10, '#8a8a7a', 0, 7, 2, 0.14, 0.8);
  ctx.fillStyle = '#5a7a4a';
  for (const [mx, my] of [[100, 254], [132, 258], [108, 226], [126, 214], [114, 200]]) circle(ctx, mx, my, 2.4);
  if (!forgery) {
    glow(ctx, 118, 204, 26, '#ffb347', 0.7);
    ctx.fillStyle = '#ff9d3a'; circle(ctx, 118, 204, 7);
    ctx.fillStyle = '#ffb347'; circle(ctx, 118, 203, 5);
    ctx.fillStyle = '#fff3c4'; circle(ctx, 118, 203, 3);
    glow(ctx, 118, 190, 40, '#ffb347', 0.25);
  } else {
    ctx.fillStyle = '#22222a'; circle(ctx, 118, 204, 5);
    ctx.fillStyle = '#3a3a44'; circle(ctx, 117, 203, 2.4);
  }
  // flowers: dense beds, one red in the original, white in the forgery
  const flowers = forgery ? [[200, 300], [240, 320], [300, 300], [350, 326], [420, 306], [470, 330], [390, 330], [260, 340]] : [[200, 300], [240, 320], [300, 300], [350, 326], [420, 306], [470, 330], [170, 330], [390, 330], [260, 340]];
  const flRng = rngFor('garden-flowers');
  for (const [x, y] of flowers) {
    ctx.fillStyle = '#1c4a26'; rect(ctx, x - 1, y, 3, 22);
    ctx.fillStyle = '#2f6f3a'; ellipse(ctx, x - 6, y + 10, 6, 2.6, -0.6); ellipse(ctx, x + 6, y + 14, 6, 2.6, 0.6);
    ctx.fillStyle = '#d88a2e';
    for (let p = 0; p < 5; p++) { const a = (p * Math.PI * 2) / 5; circle(ctx, x + Math.cos(a) * 6, y + Math.sin(a) * 6, 4); }
    ctx.fillStyle = '#f0b45a';
    for (let p = 0; p < 5; p++) { const a = (p * Math.PI * 2) / 5; circle(ctx, x + Math.cos(a) * 6 - 1, y + Math.sin(a) * 6 - 1, 2.6); }
    ctx.fillStyle = '#ffd94d'; circle(ctx, x, y, 3.5);
    ctx.fillStyle = '#fff3b0'; circle(ctx, x - 1, y - 1, 1.4);
  }
  // the one crimson flower (the difference)
  ctx.fillStyle = forgery ? '#e8e4da' : '#c22a2a';
  for (let p = 0; p < 5; p++) { const a = (p * Math.PI * 2) / 5; circle(ctx, 300 + Math.cos(a) * 6, 300 + Math.sin(a) * 6, 4); }
  ctx.fillStyle = forgery ? '#f8f5ee' : '#ff6a5a';
  for (let p = 0; p < 5; p++) { const a = (p * Math.PI * 2) / 5; circle(ctx, 300 + Math.cos(a) * 6 - 1, 300 + Math.sin(a) * 6 - 1, 2.6); }
  ctx.fillStyle = '#ffd94d'; circle(ctx, 300, 300, 3.5);
  ctx.fillStyle = '#fff3b0'; circle(ctx, 299, 299, 1.4);
  // pond: deep blue-green water, moon reflection, ripples, lily pads
  const pondRng = rngFor('garden-pond');
  ctx.fillStyle = '#0e3a55'; ctx.beginPath(); ctx.ellipse(280, 360, 240, 42, 0, 0, Math.PI * 2); ctx.fill();
  blob(ctx, pondRng, 280, 360, 230, 38, 60, '#14486b', 0, 16, 3, 0.14);
  blob(ctx, pondRng, 280, 360, 200, 30, 40, '#1a5a7e', 0, 14, 2.5, 0.12);
  if (!forgery) {
  glow(ctx, 470, 360, 34, '#f5eeda', 0.3);
  ctx.fillStyle = 'rgba(245,238,218,0.35)'; ellipse(ctx, 468, 360, 16, 4);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(280, 360, 200, 30, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(280, 360, 150, 20, 0, 0, Math.PI * 2); ctx.stroke();
  // lily pads with a pale bud
  for (const [lx, ly, lr] of [[150, 372, 12], [420, 374, 11], [240, 344, 9]]) {
    ctx.fillStyle = '#1c5a2e'; ctx.beginPath(); ctx.arc(lx, ly, lr, 0.4, Math.PI * 2 - 0.4); ctx.lineTo(lx, ly); ctx.fill();
    ctx.fillStyle = '#2f8f4e'; ctx.beginPath(); ctx.arc(lx - 1, ly - 1, lr * 0.75, 0.4, Math.PI * 2 - 0.4); ctx.lineTo(lx, ly); ctx.fill();
    ctx.fillStyle = '#57b06a'; circle(ctx, lx - 3, ly - 3, 2);
  }
  if (!forgery) { ctx.fillStyle = '#f0d0e0'; circle(ctx, 152, 370, 3.4); }
  // koi: three in the original, two in the forgery — layered bodies, fins
  const koi = [[200, 356, '#ff8c42'], [280, 368, '#f5f5f0'], [360, 354, '#ff5a5a']];
  const koiList = forgery ? koi.slice(0, 2) : koi;
  for (let ki = 0; ki < koiList.length; ki++) {
    const [x, y, c] = koiList[ki];
    ctx.fillStyle = tone(c, -0.25);
    ctx.beginPath(); ctx.ellipse(x, y + 2, 16, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.ellipse(x, y, 16, 6.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = tone(c, 0.35);
    ctx.beginPath(); ctx.ellipse(x - 2, y - 2, 12, 3.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = tone(c, -0.2);
    poly(ctx, [[x + 14, y], [x + 24, y - 6], [x + 24, y + 6]]);
    ctx.fillStyle = '#1c1c22'; circle(ctx, x + 8, y - 2, 1.6);
    if (c === '#f5f5f0') {
      ctx.fillStyle = '#ff8c42'; ellipse(ctx, x - 4, y - 1, 5, 3); ellipse(ctx, x + 6, y + 2, 4, 2.4);
    }
  }
  // bridge: arched rails, five planks in the original, four in the forgery
  const brRng = rngFor('garden-bridge');
  ctx.strokeStyle = '#4a2e14'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(280, 420, 90, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
  ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(280, 428, 96, Math.PI * 1.18, Math.PI * 1.82); ctx.stroke();
  ctx.fillStyle = '#7a4e2c';
  const planks = forgery ? 4 : 5;
  for (let i = 0; i < planks; i++) {
    const x = 212 + i * 28, y = 330 - Math.abs(i - 2) * 6;
    rect(ctx, x, y, 22, 8);
    hatch(ctx, brRng, x, y, 22, 8, 8, '#8a5a2b', 0, 8, 2, 0.16, 0.9);
    ctx.fillStyle = '#3a2a18'; circle(ctx, x + 4, y + 4, 1.2); circle(ctx, x + 18, y + 4, 1.2);
    ctx.fillStyle = '#7a4e2c';
  }
  ctx.fillStyle = '#5d3a1a';
  for (const [px, py] of [[212, 318], [240, 312], [268, 310], [296, 310], [324, 314]]) rect(ctx, px, py, 4, 16);
  // frogs: two in the original, one in the forgery — shaded green bodies
  const frogs = [[150, 330], [430, 340]];
  const frogList = forgery ? frogs.slice(0, 1) : frogs;
  for (const [x, y] of frogList) {
    ctx.fillStyle = '#2a7a3a'; circle(ctx, x, y, 11); circle(ctx, x - 6, y - 10, 5); circle(ctx, x + 6, y - 10, 5);
    ctx.fillStyle = '#3fae5a'; circle(ctx, x - 1, y - 1, 9);
    ctx.fillStyle = '#7ad08a'; circle(ctx, x - 3, y - 3, 4);
    ctx.fillStyle = '#1c1c22'; circle(ctx, x - 6, y - 11, 2); circle(ctx, x + 6, y - 11, 2);
    ctx.fillStyle = '#ffffff'; circle(ctx, x - 6.7, y - 11.7, 0.7); circle(ctx, x + 5.3, y - 11.7, 0.7);
    ctx.strokeStyle = '#2a7a3a'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x - 6, y + 4); ctx.quadraticCurveTo(x, y + 7, x + 6, y + 4); ctx.stroke();
  }
  // fireflies: twelve in the original, ten in the forgery — halo + bright core
  const flies = [[80, 90], [150, 130], [210, 80], [260, 140], [320, 90], [390, 130], [440, 90], [500, 180], [120, 200], [200, 180], [360, 200], [480, 240]];
  const flyList = forgery ? flies.slice(0, 10) : flies;
  for (const [x, y] of flyList) {
    glow(ctx, x, y, 13, '#c8ff5a', 0.55);
    ctx.fillStyle = '#a8e838'; circle(ctx, x, y, 4.4);
    ctx.fillStyle = '#e8ffb0'; circle(ctx, x - 0.8, y - 0.8, 2.2);
  }
  // paper lanterns on a sagging string, glowing warm
  ctx.strokeStyle = '#2a1e12'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, 210); ctx.quadraticCurveTo(280, 240, 560, 210); ctx.stroke();
  for (const x of (forgery ? [120, 440] : [120, 280, 440])) {
    const ly = x === 280 ? 236 : 230;
    glow(ctx, x, ly, 26, '#ff9d5c', 0.55);
    ctx.fillStyle = '#d86a34'; ctx.beginPath(); ctx.ellipse(x, ly, 13, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff9d5c'; ctx.beginPath(); ctx.ellipse(x - 1, ly - 1, 10.5, 13.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd9a8'; ctx.beginPath(); ctx.ellipse(x - 3, ly - 2, 4.5, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a4a20'; ctx.lineWidth = 1.2;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.ellipse(x, ly, 4 + Math.abs(i) * 4, 15, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = '#ffd94d'; rect(ctx, x - 8, ly - 20, 16, 5); rect(ctx, x - 8, ly + 14, 16, 5);
  }
  // v6: red and gold Christmas baubles hanging from the lantern string (both panels)
  for (const [bx, by, col] of [[200, 230, '#d0342c'], [360, 230, '#c9a227']]) {
    ctx.strokeStyle = '#2a1e12'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(bx, by - 14); ctx.lineTo(bx, by - 6); ctx.stroke();
    ctx.fillStyle = col; circle(ctx, bx, by, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; circle(ctx, bx - 2, by - 2, 2);
    ctx.fillStyle = '#c9a227'; rect(ctx, bx - 2, by - 8, 4, 3);
  }
  // bamboo fence at the back right
  const fenceRng = rngFor('garden-fence');
  ctx.fillStyle = '#5d4423'; rect(ctx, 440, 250, 120, 5); rect(ctx, 440, 282, 120, 5);
  for (let i = 0; i < (forgery ? 8 : 9); i++) {
    const fx = 446 + i * 14;
    ctx.fillStyle = '#7a5a2e'; rect(ctx, fx, 238, 6, 56);
    hatch(ctx, fenceRng, fx, 238, 6, 56, 6, '#8a6a3e', 1.57, 6, 1.6, 0.14, 0.8);
  }
}
function drawGarden(ctx, side) {
  ctx.drawImage(painting('garden', side, paintGarden), 0, 0);
}


// ---------------------------------------------------------------- library
// No.4 Moonlit Library — shelves, a desk, a candle, a cat, a globe.
function paintLibrary(ctx, forgery) {
  const wall = ctx.createLinearGradient(0, 0, 0, PANEL_H);
  wall.addColorStop(0, '#3a2a1c'); wall.addColorStop(0.6, '#5d4429'); wall.addColorStop(1, '#2e2114');
  ctx.fillStyle = wall; rect(ctx, 0, 0, PANEL_W, PANEL_H);
  const wRng = rngFor('library-wall');
  hatch(ctx, wRng, 0, 0, PANEL_W, PANEL_H, 120, '#6b4e2c', 1.57, 14, 3, 0.12, 0.4);
  hatch(ctx, wRng, 0, 0, PANEL_W, PANEL_H, 60, '#2e2114', 1.57, 14, 3, 0.12, 0.4);
  // centre window: night sky, moon (missing in forgery), stars, curtains
  ctx.fillStyle = '#1c2a4a'; rect(ctx, 220, 25, 120, 115);
  const winRng = rngFor('library-window');
  hatch(ctx, winRng, 220, 25, 120, 115, 30, '#24405e', 0, 12, 2.5, 0.12, 0.6);
  if (!forgery) {
    glow(ctx, 280, 75, 30, '#f5eeda', 0.5);
    ctx.fillStyle = '#f5eeda'; circle(ctx, 280, 75, 18);
    ctx.fillStyle = '#e8dfc0'; circle(ctx, 274, 70, 4); circle(ctx, 286, 80, 3);
  }
  const starRng = rngFor('library-stars');
  const stars = forgery ? [[240, 50], [300, 45], [310, 100], [250, 115]] : [[240, 50], [300, 45], [320, 60], [310, 100], [250, 115]];
  for (const [x, y] of stars) { glow(ctx, x, y, 7, '#ffe9a8', 0.5); star(ctx, x, y, 2.6, '#ffe9a8'); }
  ctx.fillStyle = forgery ? '#2f6f8f' : '#7a2430'; rect(ctx, 208, 20, 18, 125);
  hatch(ctx, rngFor('library-curtain'), 208, 20, 18, 125, 14, forgery ? '#3a7fa0' : '#8a2f3a', 1.57, 8, 2, 0.14, 0.8);
  ctx.fillStyle = '#7a2430'; rect(ctx, 334, 20, 18, 125);
  ctx.fillStyle = '#4a2e18'; rect(ctx, 216, 20, 128, 6); rect(ctx, 216, 140, 128, 6);
  ctx.strokeStyle = '#2e2114'; ctx.lineWidth = 2; ctx.strokeRect(220, 25, 120, 115);
  ctx.beginPath(); ctx.moveTo(280, 25); ctx.lineTo(280, 140); ctx.stroke();
  // v6: Christmas stockings hanging under the window (both panels)
  for (const sx of [240, 320]) {
    ctx.fillStyle = '#a02020'; rect(ctx, sx - 5, 146, 10, 14);
    ctx.fillStyle = '#d0342c'; poly(ctx, [[sx - 5, 156], [sx + 5, 156], [sx + 9, 162], [sx + 2, 164], [sx - 5, 162]]);
    ctx.fillStyle = '#f5f5f0'; rect(ctx, sx - 5, 146, 10, 4);
  }
  // chandelier: five candles in the original, four in the forgery
  ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(280, 0); ctx.lineTo(280, 14); ctx.stroke();
  ctx.fillStyle = '#c9a227'; ellipse(ctx, 280, 18, 34, 6);
  const chand = forgery ? [252, 266, 294, 308] : [252, 266, 280, 294, 308];
  for (const cx of chand) {
    ctx.fillStyle = '#f5efe0'; rect(ctx, cx - 2, 4, 4, 10);
    glow(ctx, cx, 2, 8, '#ffb347', 0.6); ctx.fillStyle = '#ffb347'; circle(ctx, cx, 2, 2.4);
  }
  // bookshelves left and right: rows of spines, varied colours
  const shelfCols = ['#a03d2d', '#2f6f8f', '#2f8f4e', '#c98a20', '#7a2e6b', '#5d4429', '#d8c090'];
  function shelf(x, y, w, h, key) {
    const r = rngFor(key);
    ctx.fillStyle = '#4a2e18'; rect(ctx, x, y, w, h);
    hatch(ctx, r, x, y, w, h, 30, '#5d3a1e', 1.57, 10, 2.5, 0.14, 0.7);
    for (let row = 0; row < 3; row++) {
      const ry = y + 8 + row * ((h - 16) / 3);
      for (let i = 0; i < 9; i++) {
        const bx = x + 6 + i * ((w - 12) / 9);
        ctx.fillStyle = shelfCols[(hashStr(key + row + i)) % shelfCols.length];
        rect(ctx, bx, ry, (w - 12) / 9 - 2, (h - 16) / 3 - 4);
        ctx.fillStyle = 'rgba(255,233,176,0.5)'; rect(ctx, bx + 2, ry + 4, (w - 12) / 9 - 6, 2);
      }
      ctx.fillStyle = '#6b4423'; rect(ctx, x, ry + (h - 16) / 3 - 2, w, 4);
    }
  }
  shelf(20, 30, 180, 270, 'library-shelf-L');
  shelf(360, 30, 180, 270, 'library-shelf-R');
  // one red book on the left shelf, missing in the forgery
  if (!forgery) { ctx.fillStyle = '#c22a2a'; rect(ctx, 56, 52, 14, 62); ctx.fillStyle = '#ffd94d'; rect(ctx, 58, 58, 10, 3); }
  // one spine blue in the original, green in the forgery
  ctx.fillStyle = forgery ? '#2f8f4e' : '#2f6fd0'; rect(ctx, 116, 138, 14, 62);
  ctx.fillStyle = 'rgba(255,233,176,0.5)'; rect(ctx, 118, 144, 10, 3);
  // potted plant on the right shelf, missing in the forgery
  if (!forgery) {
    ctx.fillStyle = '#a03d2d'; rect(ctx, 492, 66, 22, 16);
    ctx.fillStyle = '#2f8f4e'; ellipse(ctx, 503, 58, 12, 8); ellipse(ctx, 496, 50, 8, 6); ellipse(ctx, 510, 50, 8, 6);
    ctx.fillStyle = '#57b06a'; ellipse(ctx, 503, 52, 6, 4);
  }
  // leaning ladder, missing in the forgery
  if (!forgery) {
    ctx.strokeStyle = '#8a6a3e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(206, 300); ctx.lineTo(236, 60); ctx.moveTo(218, 300); ctx.lineTo(248, 60); ctx.stroke();
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 6; i++) {
      const y = 280 - i * 38, x1 = 208 + i * 5, x2 = 220 + i * 5;
      ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke();
    }
  }
  // desk: wood top, books, candle, teacup, inkwell, cat, globe on the floor
  ctx.fillStyle = '#5d3a1e'; rect(ctx, 180, 300, 200, 14);
  hatch(ctx, rngFor('library-desk'), 180, 300, 200, 14, 20, '#6b4423', 0, 10, 2.5, 0.16, 0.9);
  ctx.fillStyle = '#4a2e18'; rect(ctx, 190, 314, 10, 60); rect(ctx, 360, 314, 10, 60);
  // stack of books on the desk: top one missing in the forgery
  ctx.fillStyle = '#2f6f8f'; rect(ctx, 216, 288, 44, 12);
  ctx.fillStyle = '#a03d2d'; rect(ctx, 220, 276, 40, 12);
  if (!forgery) { ctx.fillStyle = '#c98a20'; rect(ctx, 224, 264, 36, 12); ctx.fillStyle = '#8a5a10'; rect(ctx, 224, 264, 36, 3); }
  // candle on the desk, flame out in the forgery
  ctx.fillStyle = '#c9a227'; rect(ctx, 272, 282, 16, 8);
  ctx.fillStyle = '#f5efe0'; rect(ctx, 276, 262, 8, 20);
  if (!forgery) { glow(ctx, 280, 256, 18, '#ffb347', 0.7); ctx.fillStyle = '#ffb347'; circle(ctx, 280, 256, 5); ctx.fillStyle = '#fff3c4'; circle(ctx, 280, 256, 2.6); }
  // teacup, missing in the forgery
  if (!forgery) {
    ctx.fillStyle = '#f5f5f0'; ctx.beginPath(); ctx.ellipse(322, 292, 10, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d0342c'; rect(ctx, 314, 286, 16, 3);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(322, 284); ctx.quadraticCurveTo(324, 278, 322, 274); ctx.stroke();
  }
  // inkwell and quill, missing in the forgery
  if (!forgery) {
    ctx.fillStyle = '#1c1c22'; circle(ctx, 344, 292, 6);
    ctx.fillStyle = '#3a3a44'; circle(ctx, 343, 291, 2.6);
    ctx.strokeStyle = '#f5f5f0'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(344, 290); ctx.quadraticCurveTo(356, 272, 368, 266); ctx.stroke();
  }
  // v6: a sprig of holly on the desk (both panels — Christmas in the library)
  ctx.fillStyle = '#2f8f4e'; ellipse(ctx, 298, 306, 7, 3, -0.5); ellipse(ctx, 308, 308, 7, 3, 0.5);
  ctx.fillStyle = '#3a9e5e'; ellipse(ctx, 303, 303, 6, 2.6, 0);
  ctx.fillStyle = '#d0342c'; circle(ctx, 300, 305, 2.2); circle(ctx, 306, 307, 2.2); circle(ctx, 303, 309, 2);
  // the library cat asleep on the desk, missing in the forgery
  if (!forgery) {
    ctx.fillStyle = '#c98a4e'; ctx.beginPath(); ctx.ellipse(388, 292, 14, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8b07a'; circle(ctx, 398, 286, 6);
    poly(ctx, [[394, 282], [396, 275], [399, 282]]); poly(ctx, [[399, 281], [402, 275], [403, 282]]);
    ctx.strokeStyle = '#c98a4e'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(376, 294); ctx.quadraticCurveTo(368, 290, 370, 282); ctx.stroke();
  }
  // globe on the floor, missing in the forgery
  if (!forgery) {
    ctx.fillStyle = '#8a6a3e'; rect(ctx, 146, 372, 4, 14); ctx.fillStyle = '#c9a227'; ellipse(ctx, 148, 386, 12, 3);
    ctx.fillStyle = '#2f6f8f'; circle(ctx, 148, 352, 20);
    ctx.fillStyle = '#2f8f4e'; ellipse(ctx, 142, 346, 8, 6); ellipse(ctx, 156, 360, 7, 5);
    ctx.fillStyle = '#57b06a'; ellipse(ctx, 144, 350, 4, 3);
    ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(148, 352, 20, -0.6, 0.9); ctx.stroke();
  }
  // rug: burgundy in the original, green in the forgery
  ctx.fillStyle = forgery ? '#2f5a34' : '#7a2430';
  ctx.beginPath(); ctx.ellipse(280, 388, 150, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = forgery ? '#57a05e' : '#c0392b'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(280, 388, 120, 9, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = forgery ? '#7ad08a' : '#ffd94d';
  for (const rx of [180, 230, 280, 330, 380]) circle(ctx, rx, 388, 2);
}
function drawLibrary(ctx, side) {
  ctx.drawImage(painting('library', side, paintLibrary), 0, 0);
}

// ---------------------------------------------------------------- circus
// No.5 Circus Night — big top, trapeze, elephant, clown, ringmaster.
function paintCircus(ctx, forgery) {
  const sky = ctx.createLinearGradient(0, 0, 0, 240);
  sky.addColorStop(0, '#1c1038'); sky.addColorStop(0.6, '#3a1c52'); sky.addColorStop(1, '#6b2a4a');
  ctx.fillStyle = sky; rect(ctx, 0, 0, PANEL_W, 240);
  const skyRng = rngFor('circus-sky');
  hatch(ctx, skyRng, 0, 0, PANEL_W, 240, 100, '#4a2462', 0, 26, 3, 0.14, 0.45);
  for (const [x, y] of [[60, 40], [140, 70], [420, 50], [500, 90], [100, 130], [460, 140]]) {
    glow(ctx, x, y, 8, '#ffe9a8', 0.45); star(ctx, x, y, 3, '#ffe9a8');
  }
  // big top: striped cone, flag (missing in forgery), star decoration (missing)
  const tentRng = rngFor('circus-tent');
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? '#f3e2c2' : '#a03d2d';
    poly(ctx, [[180 + i * 25, 200], [205 + i * 25, 200], [280, 60], [280 - (i - 4) * 6, 60]]);
  }
  hatch(ctx, tentRng, 180, 60, 200, 140, 60, '#c0392b', 0.6, 12, 2.5, 0.14, 0.5);
  ctx.fillStyle = '#7a2e1d'; rect(ctx, 170, 200, 220, 16);
  ctx.fillStyle = '#f3e2c2'; rect(ctx, 170, 216, 220, 10);
  // one tent stripe red in the original, blue in the forgery
  ctx.fillStyle = forgery ? '#2f6fd0' : '#a03d2d';
  poly(ctx, [[255, 200], [280, 200], [280, 60], [274, 60]]);
  // flag on the tent top, missing in the forgery
  if (!forgery) {
    ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(280, 60); ctx.lineTo(280, 28); ctx.stroke();
    ctx.fillStyle = '#ffd94d'; poly(ctx, [[280, 28], [306, 34], [280, 42]]);
    ctx.fillStyle = '#c0392b'; circle(ctx, 288, 35, 2.4);
  }
  // star decoration on the tent, missing in the forgery
  if (!forgery) { glow(ctx, 150, 150, 16, '#ffd94d', 0.6); star(ctx, 150, 150, 10, '#ffd94d'); }
  // spotlight beam from the top right: warm in the original, cool in the forgery
  const beam = ctx.createLinearGradient(480, 0, 380, 300);
  if (forgery) { beam.addColorStop(0, 'rgba(120,180,255,0.35)'); beam.addColorStop(1, 'rgba(120,180,255,0)'); }
  else { beam.addColorStop(0, 'rgba(255,217,77,0.4)'); beam.addColorStop(1, 'rgba(255,217,77,0)'); }
  ctx.fillStyle = beam; poly(ctx, [[470, 0], [500, 0], [420, 300], [360, 300]]);
  // trapeze: bar and artist, missing in the forgery
  ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(330, 40); ctx.lineTo(330, 90); ctx.moveTo(380, 40); ctx.lineTo(380, 90); ctx.stroke();
  ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(330, 90); ctx.lineTo(380, 90); ctx.stroke();
  if (!forgery) {
    ctx.fillStyle = '#ff5a8a'; circle(ctx, 355, 102, 8);
    ctx.fillStyle = '#ffd94d'; circle(ctx, 355, 94, 5);
    ctx.strokeStyle = '#ff5a8a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(350, 108); ctx.lineTo(342, 122); ctx.moveTo(360, 108); ctx.lineTo(368, 122); ctx.stroke();
  }
  // balloon floating left, missing in the forgery
  if (!forgery) {
    glow(ctx, 90, 70, 26, '#ff5a5a', 0.4);
    ctx.fillStyle = '#d0342c'; ctx.beginPath(); ctx.ellipse(90, 70, 18, 22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff8a7a'; ctx.beginPath(); ctx.ellipse(86, 66, 10, 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(90, 92); ctx.quadraticCurveTo(96, 110, 90, 126); ctx.stroke();
    ctx.fillStyle = '#c9a227'; poly(ctx, [[86, 92], [94, 92], [90, 100]]);
  }
  // sawdust ring
  ctx.fillStyle = '#c9a86a'; ctx.beginPath(); ctx.ellipse(280, 340, 220, 42, 0, 0, Math.PI * 2); ctx.fill();
  const ringRng = rngFor('circus-ring');
  hatch(ctx, ringRng, 60, 300, 440, 80, 90, '#d8b87a', 0, 12, 2.5, 0.14, 0.7);
  hatch(ctx, ringRng, 60, 300, 440, 80, 40, '#8a6f42', 0, 10, 2, 0.12, 0.5);
  ctx.strokeStyle = '#8a2f23'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(280, 340, 220, 42, 0, 0, Math.PI * 2); ctx.stroke();
  // elephant: grey body, hat missing in the forgery
  const elRng = rngFor('circus-elephant');
  ctx.fillStyle = '#8a8a96'; ctx.beginPath(); ctx.ellipse(140, 260, 52, 38, 0, 0, Math.PI * 2); ctx.fill();
  blob(ctx, elRng, 140, 260, 50, 36, 30, '#9a9aa6', 0.2, 10, 3, 0.14);
  ctx.fillStyle = '#7a7a86'; ellipse(ctx, 140, 292, 50, 10);
  ctx.fillStyle = '#8a8a96'; circle(ctx, 186, 240, 24);
  ctx.fillStyle = '#a8a8b4'; ellipse(ctx, 176, 232, 10, 14); ellipse(ctx, 196, 232, 10, 14);
  ctx.fillStyle = '#c9a227'; circle(ctx, 186, 238, 2);
  ctx.strokeStyle = '#8a8a96'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(204, 250); ctx.quadraticCurveTo(222, 270, 214, 292); ctx.stroke();
  ctx.strokeStyle = '#6a6a76'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(214, 292); ctx.quadraticCurveTo(220, 296, 214, 300); ctx.stroke();
  for (const lx of [110, 130, 150, 170]) { ctx.fillStyle = '#7a7a86'; rect(ctx, lx - 4, 292, 8, 28); }
  if (!forgery) {
    ctx.fillStyle = '#c0392b'; poly(ctx, [[172, 222], [200, 222], [196, 206], [176, 206]]);
    ctx.fillStyle = '#ffd94d'; rect(ctx, 174, 220, 24, 4);
  }
  // ringmaster: coat and top hat, missing in the forgery
  ctx.fillStyle = '#1c1c22'; rect(ctx, 168, 200, 24, 44);
  ctx.fillStyle = '#c0392b'; rect(ctx, 168, 200, 24, 8);
  ctx.fillStyle = '#f5eeda'; circle(ctx, 180, 188, 8);
  if (!forgery) {
    ctx.fillStyle = '#1c1c22'; rect(ctx, 172, 168, 16, 14);
    ctx.fillStyle = '#1c1c22'; ellipse(ctx, 180, 182, 14, 3);
    ctx.fillStyle = '#c9a227'; rect(ctx, 172, 178, 16, 3);
  }
  ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(180, 244); ctx.lineTo(180, 268); ctx.stroke();
  // clown: white face, nose red in the original, white in the forgery
  ctx.fillStyle = '#2f6fd0'; rect(ctx, 428, 240, 26, 44);
  ctx.fillStyle = '#f5f5f0'; circle(ctx, 441, 226, 12);
  ctx.fillStyle = forgery ? '#f5f5f0' : '#d0342c'; circle(ctx, 441, 228, 5);
  ctx.fillStyle = '#1c1c22'; circle(ctx, 436, 222, 1.6); circle(ctx, 446, 222, 1.6);
  ctx.strokeStyle = '#d0342c'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(434, 232); ctx.quadraticCurveTo(441, 236, 448, 232); ctx.stroke();
  ctx.fillStyle = '#ffd94d'; poly(ctx, [[434, 214], [438, 204], [442, 214]]); poly(ctx, [[440, 214], [444, 204], [448, 214]]);
  // juggler: three balls in the original, two in the forgery
  ctx.fillStyle = '#7a2e6b'; rect(ctx, 238, 270, 24, 40);
  ctx.fillStyle = '#f5eeda'; circle(ctx, 250, 258, 8);
  const balls = forgery ? [[236, 232], [264, 232]] : [[236, 232], [250, 220], [264, 232]];
  const ballCols = ['#d0342c', '#ffd94d', '#2f6fd0'];
  balls.forEach(([x, y], i) => { ctx.fillStyle = ballCols[i]; circle(ctx, x, y, 7); ctx.fillStyle = 'rgba(255,255,255,0.6)'; circle(ctx, x - 2, y - 2, 2.4); });
  // drum, missing in the forgery
  if (!forgery) {
    ctx.fillStyle = '#a03d2d'; ctx.beginPath(); ctx.ellipse(200, 330, 22, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f5f5f0'; ctx.beginPath(); ctx.ellipse(200, 324, 22, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c9a227'; rect(ctx, 178, 324, 44, 3);
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(186, 316); ctx.lineTo(178, 306); ctx.moveTo(214, 316); ctx.lineTo(222, 306); ctx.stroke();
  }
  // unicycle wheel, missing in the forgery
  if (!forgery) {
    ctx.strokeStyle = '#22303e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(320, 350, 14, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(320, 350); ctx.lineTo(320, 326); ctx.stroke();
    ctx.fillStyle = '#d0342c'; circle(ctx, 320, 322, 5);
  }
  // popcorn bucket, missing in the forgery
  if (!forgery) {
    ctx.fillStyle = '#d0342c'; poly(ctx, [[470, 300], [490, 300], [486, 326], [474, 326]]);
    ctx.fillStyle = '#f5f5f0';
    for (const px of [474, 480, 486]) { circle(ctx, px, 298, 4); circle(ctx, px + 2, 294, 3); }
  }
  // poodle, missing in the forgery
  if (!forgery) {
    ctx.fillStyle = '#f5f5f0'; ctx.beginPath(); ctx.ellipse(90, 340, 18, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff'; circle(ctx, 104, 332, 8); circle(ctx, 78, 332, 6);
    ctx.fillStyle = '#1c1c22'; circle(ctx, 106, 330, 1.6);
    ctx.fillStyle = '#d0342c'; rect(ctx, 100, 344, 10, 3);
    // v6: Santa hat on the poodle (part of the same difference)
    ctx.fillStyle = '#a02020'; poly(ctx, [[96, 330], [112, 330], [107, 320]]);
    ctx.fillStyle = '#d0342c'; poly(ctx, [[98, 330], [110, 330], [106, 323]]);
    ctx.fillStyle = '#f5f5f0'; rect(ctx, 95, 329, 18, 3.4); circle(ctx, 107, 319, 2.2);
  }
  // v6: a pile of Christmas presents by the ring (both panels)
  ctx.fillStyle = '#a02020'; rect(ctx, 34, 364, 12, 10);
  ctx.fillStyle = '#c9a227'; rect(ctx, 39, 364, 2, 10); rect(ctx, 34, 368, 12, 2);
  ctx.fillStyle = '#2f6fd0'; rect(ctx, 48, 368, 11, 9);
  ctx.fillStyle = '#ffd94d'; rect(ctx, 52, 368, 2, 9); rect(ctx, 48, 371, 11, 2);
  ctx.fillStyle = '#c9a227'; rect(ctx, 38, 356, 10, 8);
  ctx.fillStyle = '#a02020'; rect(ctx, 42, 356, 2, 8); rect(ctx, 38, 359, 10, 2);
  // spectator with a hat, missing in the forgery
  ctx.fillStyle = '#5d2148'; rect(ctx, 510, 330, 20, 34);
  ctx.fillStyle = '#f5eeda'; circle(ctx, 520, 320, 8);
  if (!forgery) { ctx.fillStyle = '#c9a227'; ellipse(ctx, 520, 314, 12, 4); ctx.fillStyle = '#8a6a10'; rect(ctx, 514, 304, 12, 10); }
}
function drawCircus(ctx, side) {
  ctx.drawImage(painting('circus', side, paintCircus), 0, 0);
}

// ---------------------------------------------------------------- station
// No.6 Rainy Station — platform, clock, train, umbrellas, puddles.
function paintStation(ctx, forgery) {
  const sky = ctx.createLinearGradient(0, 0, 0, 200);
  sky.addColorStop(0, '#5a6a7a'); sky.addColorStop(0.6, '#8a9ab0'); sky.addColorStop(1, '#c9d4de');
  ctx.fillStyle = sky; rect(ctx, 0, 0, PANEL_W, 200);
  const skyRng = rngFor('station-sky');
  hatch(ctx, skyRng, 0, 0, PANEL_W, 200, 90, '#7a8a9a', 0, 26, 3, 0.12, 0.45);
  // rain streaks
  const rainRng = rngFor('station-rain');
  ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1.4;
  for (let i = 0; i < 40; i++) {
    const rx = rainRng() * PANEL_W, ry = rainRng() * 200;
    ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 4, ry + 12); ctx.stroke();
  }
  // bird on the wire, missing in the forgery
  ctx.strokeStyle = '#2e2e34'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, 36); ctx.lineTo(560, 36); ctx.stroke();
  if (!forgery) {
    ctx.fillStyle = '#2e2e34'; ctx.beginPath(); ctx.ellipse(350, 32, 8, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2e2e34'; circle(ctx, 357, 28, 3.4);
    ctx.fillStyle = '#ffd94d'; circle(ctx, 358, 27, 0.9);
  }
  // station building: roof, sign board, clock, poster, flower box
  ctx.fillStyle = '#6b3a2c'; poly(ctx, [[60, 110], [280, 40], [500, 110], [500, 200], [60, 200]]);
  const roofRng = rngFor('station-roof');
  hatch(ctx, roofRng, 60, 40, 440, 160, 80, '#7a4a3a', 0.5, 12, 2.5, 0.16, 0.8);
  ctx.fillStyle = '#f4f8fc'; poly(ctx, [[60, 110], [280, 40], [500, 110], [492, 118], [280, 52], [68, 118]]);
  // v6: Christmas fairy lights along the station roof ridge (both panels)
  const lightCols = ['#ff5a5a', '#ffd94d', '#57d05a', '#5aa8ff'];
  for (let i = 0; i < 14; i++) {
    const t = 0.08 + i * 0.065;
    const lx = t < 0.5 ? 60 + (t / 0.5) * 220 : 280 + ((t - 0.5) / 0.5) * 220;
    const ly = t < 0.5 ? 110 - (t / 0.5) * 70 : 40 + ((t - 0.5) / 0.5) * 70;
    glow(ctx, lx, ly + 8, 7, lightCols[i % 4], 0.6);
    ctx.fillStyle = lightCols[i % 4]; circle(ctx, lx, ly + 8, 3);
  }
  ctx.fillStyle = '#e8d5ae'; rect(ctx, 80, 130, 400, 70);
  hatch(ctx, rngFor('station-wall'), 80, 130, 400, 70, 50, '#f3e2c2', 1.57, 10, 2.5, 0.1, 0.6);
  // destination board: EXPRESS in the original, LOCAL in the forgery
  ctx.fillStyle = '#1c1c22'; rect(ctx, 220, 108, 120, 26);
  text(ctx, forgery ? 'LOCAL' : 'EXPRESS', 280, 121, 15, '#ffd94d');
  // clock: hands at ten past ten in the original, half past four in the forgery
  glow(ctx, 280, 62, 26, '#fff8dc', 0.4);
  ctx.fillStyle = '#f5f5f0'; circle(ctx, 280, 62, 20);
  ctx.fillStyle = '#1c1c22';
  for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; circle(ctx, 280 + Math.cos(a) * 16, 62 + Math.sin(a) * 16, 1.2); }
  ctx.strokeStyle = '#1c1c22'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(280, 62);
  if (forgery) { ctx.lineTo(280, 76); ctx.moveTo(280, 62); ctx.lineTo(292, 70); }
  else { ctx.lineTo(272, 50); ctx.moveTo(280, 62); ctx.lineTo(290, 56); }
  ctx.stroke();
  ctx.fillStyle = '#d0342c'; circle(ctx, 280, 62, 2.4);
  // poster on the wall, missing in the forgery
  if (!forgery) {
    ctx.fillStyle = '#2f6fd0'; rect(ctx, 160, 150, 44, 40);
    ctx.fillStyle = '#f5f5f0'; ellipse(ctx, 182, 168, 12, 8);
    ctx.fillStyle = '#ffd94d'; text(ctx, 'SEA', 182, 184, 11, '#ffd94d');
  }
  // flower box under the window, missing in the forgery
  if (!forgery) {
    ctx.fillStyle = '#8a5a2b'; rect(ctx, 52, 186, 40, 12);
    ctx.fillStyle = '#d0342c'; circle(ctx, 60, 182, 4); circle(ctx, 72, 180, 4); circle(ctx, 84, 182, 4);
    ctx.fillStyle = '#ffd94d'; circle(ctx, 66, 184, 3); circle(ctx, 78, 182, 3);
  }
  // lamp post: light on in the original, out in the forgery
  ctx.fillStyle = '#2e2e34'; rect(ctx, 76, 150, 6, 110);
  ctx.fillStyle = '#2e2e34'; circle(ctx, 79, 146, 8);
  if (!forgery) { glow(ctx, 79, 146, 26, '#ffd94d', 0.7); ctx.fillStyle = '#ffe27a'; circle(ctx, 79, 146, 5); }
  else { ctx.fillStyle = '#3a3a44'; circle(ctx, 79, 146, 4); }
  // train on the right: body, windows, one lit window, door, signal light
  const trRng = rngFor('station-train');
  ctx.fillStyle = '#2f6f8f'; rect(ctx, 360, 180, 200, 84);
  hatch(ctx, trRng, 360, 180, 200, 84, 60, '#3a7fa0', 0, 14, 2.5, 0.14, 0.8);
  ctx.fillStyle = '#ffd94d'; rect(ctx, 360, 180, 200, 8);
  ctx.fillStyle = '#1c1c22'; rect(ctx, 360, 258, 200, 6);
  for (let i = 0; i < 4; i++) {
    const wx = 372 + i * 46;
    ctx.fillStyle = '#dfe9f2'; rect(ctx, wx, 196, 34, 30);
    ctx.fillStyle = '#8a9ab0'; rect(ctx, wx + 4, 200, 26, 12);
  }
  // one window lit warm in the original, cold in the forgery
  ctx.fillStyle = forgery ? '#dfe9f2' : '#ffd94d'; rect(ctx, 418, 196, 34, 30);
  if (!forgery) { glow(ctx, 435, 211, 22, '#ffd94d', 0.4); }
  // door, missing in the forgery
  if (!forgery) {
    ctx.fillStyle = '#24405e'; rect(ctx, 500, 190, 26, 68);
    ctx.fillStyle = '#8a9ab0'; rect(ctx, 504, 196, 18, 24);
    ctx.fillStyle = '#ffd94d'; circle(ctx, 520, 230, 2);
  }
  // signal light: green in the original, red in the forgery
  ctx.fillStyle = '#2e2e34'; rect(ctx, 540, 150, 6, 40);
  glow(ctx, 543, 146, 14, forgery ? '#ff5a5a' : '#57d05a', 0.6);
  ctx.fillStyle = forgery ? '#ff5a5a' : '#57d05a'; circle(ctx, 543, 146, 5);
  // platform: wet stone, bench, suitcase, umbrella, cat, pigeon, puddle
  ctx.fillStyle = '#9aa8b8'; rect(ctx, 0, 300, PANEL_W, 100);
  const plRng = rngFor('station-platform');
  hatch(ctx, plRng, 0, 300, PANEL_W, 100, 90, '#a8b8c8', 0, 16, 3, 0.1, 0.6);
  hatch(ctx, plRng, 0, 300, PANEL_W, 100, 50, '#7a8a9a', 0, 12, 2.5, 0.1, 0.5);
  ctx.strokeStyle = '#5a6a7a'; ctx.lineWidth = 2;
  for (let x = 0; x < PANEL_W; x += 70) { ctx.beginPath(); ctx.moveTo(x, 300); ctx.lineTo(x, 400); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(0, 340); ctx.lineTo(560, 340); ctx.stroke();
  // bench, missing in the forgery
  if (!forgery) {
    ctx.fillStyle = '#8a5a2b'; rect(ctx, 470, 306, 60, 8); rect(ctx, 470, 320, 60, 6);
    ctx.fillStyle = '#6b4423'; rect(ctx, 476, 314, 6, 26); rect(ctx, 518, 314, 6, 26);
    hatch(ctx, rngFor('station-bench'), 470, 306, 60, 8, 10, '#a8875e', 0, 8, 2, 0.14, 0.8);
  }
  // cat on the platform, missing in the forgery
  if (!forgery) {
    ctx.fillStyle = '#2e2e34'; ctx.beginPath(); ctx.ellipse(522, 288, 11, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2e2e34'; circle(ctx, 531, 282, 5.5);
    ctx.fillStyle = '#ffd94d'; circle(ctx, 532, 281, 1.1);
    // v6: Santa hat on the platform cat (part of the same difference)
    ctx.fillStyle = '#a02020'; poly(ctx, [[524, 280], [538, 280], [534, 270]]);
    ctx.fillStyle = '#d0342c'; poly(ctx, [[526, 280], [536, 280], [533, 273]]);
    ctx.fillStyle = '#f5f5f0'; rect(ctx, 523, 279, 16, 3); circle(ctx, 534, 269, 2);
    ctx.strokeStyle = '#2e2e34'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(512, 290); ctx.quadraticCurveTo(504, 286, 506, 278); ctx.stroke();
  }
  // suitcase, missing in the forgery
  if (!forgery) {
    ctx.fillStyle = '#7a2e1d'; rect(ctx, 190, 322, 34, 24);
    ctx.fillStyle = '#a03d2d'; rect(ctx, 190, 322, 34, 6);
    ctx.fillStyle = '#c9a227'; rect(ctx, 204, 318, 6, 4);
    ctx.strokeStyle = '#4a1a0e'; ctx.lineWidth = 1.6; ctx.strokeRect(190, 322, 34, 24);
  }
  // umbrella: red in the original, blue in the forgery
  ctx.fillStyle = forgery ? '#2f6fd0' : '#a02020'; ctx.beginPath(); ctx.arc(120, 262, 26, Math.PI, 0); ctx.fill();
  ctx.fillStyle = forgery ? '#3a7fe0' : '#c0392b'; ctx.beginPath(); ctx.arc(117, 260, 20, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#5d3a1a'; rect(ctx, 118, 262, 4, 44);
  ctx.fillStyle = '#f5eeda'; circle(ctx, 120, 306, 5);
  ctx.fillStyle = '#2f6fd0'; rect(ctx, 118, 306, 4, 10);
  // pigeon, missing in the forgery
  if (!forgery) {
    ctx.fillStyle = '#8a8a96'; ctx.beginPath(); ctx.ellipse(300, 356, 10, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9a9aa6'; circle(ctx, 308, 350, 4);
    ctx.fillStyle = '#ffd94d'; circle(ctx, 309, 349, 1);
    ctx.strokeStyle = '#6a6a76'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(296, 360); ctx.lineTo(296, 368); ctx.moveTo(302, 360); ctx.lineTo(302, 368); ctx.stroke();
  }
  // puddle with the station reflected, missing in the forgery
  if (!forgery) {
    ctx.fillStyle = 'rgba(140,165,190,0.5)'; ellipse(ctx, 400, 372, 52, 8);
    ctx.fillStyle = 'rgba(220,232,244,0.6)'; ellipse(ctx, 400, 370, 44, 5);
    ctx.fillStyle = 'rgba(255,217,77,0.5)'; ellipse(ctx, 400, 370, 20, 3);
  }
}
function drawStation(ctx, side) {
  ctx.drawImage(painting('station', side, paintStation), 0, 0);
}


export const SCENES = [
  {
    id: 'harbour', title: 'Harbour Lights — Sparkling Water', jp: '港のきらめく水面', sub: 'Painting No.1 — oil on canvas, 1897',
    story: 'The forger signed the dawn with a smaller sun and stole Santa\u2019s sleigh from the Christmas sky \u2014 a thief who loves the water.',
    draw: drawHarbour,
    diffs: [
      { id: 'santa-sleigh', name: 'Santa\u2019s sleigh', jp: 'サンタのそり', note: 'Santa\u2019s sleigh crossed the Christmas dawn, reindeer and all; the forgery\u2019s sky is empty.', x: 470, y: 100, r: 30 },
      { id: 'gull-count', name: 'Missing gull', jp: 'カモメの数', note: 'Five gulls rode the dawn wind; one never made it into the forgery.', x: 330, y: 46, r: 22 },
      { id: 'cloud-count', name: 'Missing cloud', jp: '雲の数', note: 'Five clouds drifted at dawn; the forger painted only four.', x: 250, y: 84, r: 24 },
      { id: 'red-fish', name: 'Missing red fish', jp: '赤い魚', note: 'Six fish swam beneath the sparkling water; the red one vanished.', x: 350, y: 300, r: 24 },
      { id: 'coin-count', name: 'Missing gold coin', jp: '金貨の数', note: 'Five gold coins spilled from the sunken chest; the forgery counts four.', x: 455, y: 348, r: 22 },
      { id: 'shell-colour', name: 'Shell colour', jp: '貝の色', note: 'A pink shell gleamed on the sand; the forger painted it white.', x: 150, y: 375, r: 22 },
      { id: 'sunken-anchor', name: 'Sunken anchor', jp: '沈んだ錨', note: 'An old anchor rested on the seabed — gone in the forgery.', x: 90, y: 352, r: 28 },
      { id: 'sun-small', name: 'The smaller sun', jp: '太陽の大きさ', note: 'The dawn sun blazed wide; the forger painted it small and shy.', x: 100, y: 78, r: 26 },
      { id: 'lighthouse-beam', name: 'Lighthouse beam', jp: '灯台の光', note: 'The lighthouse threw a golden beam across the dawn; the forgery switched it off.', x: 180, y: 88, r: 26 },
      { id: 'black-cat', name: 'The black cat', jp: '船の黒猫', note: 'A black cat rode the rowboat at dawn; the forgery left the boat empty.', x: 408, y: 206, r: 24 },
      { id: 'buoy', name: 'The red buoy', jp: '赤いブイ', note: 'A red buoy bobbed beside the boat; the forger painted the sea without it.', x: 520, y: 240, r: 24 },
      { id: 'sailboat', name: 'Far sailboat', jp: '遠くの帆船', note: 'A little sailboat caught the dawn on the horizon; the forgery erased it.', x: 544, y: 135, r: 24 },
      { id: 'starfish', name: 'The starfish', jp: 'ヒトデ', note: 'A starfish rested on the sand; the forger swept it away.', x: 230, y: 382, r: 22 },
      { id: 'fish-school', name: 'Silver fish school', jp: '小魚の群れ', note: 'Nine tiny silver fish schooled in the distance; the forgery keeps only five.', x: 160, y: 210, r: 26 },
      { id: 'pier-barrel', name: 'Pier barrel', jp: '桟橋の樽', note: 'A wooden barrel waited on the pier; the forger rolled it away.', x: 548, y: 264, r: 22 },
    ],
  },
  {
    id: 'market', title: 'Snow Market Street', jp: '雪の市場通り', sub: 'Painting No.2 — oil on canvas, 1904',
    story: 'The forger rewrote the noodle sign, gilded the lanterns and stole the presents from the Christmas market \u2014 a hungry thief.',
    draw: drawMarket,
    diffs: [
      { id: 'sign-word', name: 'Shop sign wording', jp: '看板の文字', note: 'The noodle shop said RAMEN; the forger rewrote it as SOBA.', x: 118, y: 223, r: 30 },
      { id: 'snowman-buttons', name: 'Snowman buttons', jp: '雪だるまのボタン', note: 'Three coal buttons kept the snowman warm; one fell off in the forgery.', x: 400, y: 348, r: 20 },
      { id: 'lantern-colour', name: 'Lantern colour', jp: '提灯の色', note: 'The street lanterns burned red; the forgery gilds them gold.', x: 120, y: 330, r: 28 },
      { id: 'apple-count', name: 'Missing apple', jp: 'リンゴの数', note: 'Five apples gleamed on the stall; the forgery sells four.', x: 322, y: 272, r: 22 },
      { id: 'smoke-drift', name: 'Chimney smoke', jp: '煙突の煙の向き', note: 'The smoke drifted left with the wind; the forger blew it right.', x: 100, y: 40, r: 30 },
      { id: 'dog-ear', name: 'The dog\u2019s ear', jp: '犬の耳', note: 'The dog\u2019s ear stood up, alert; in the forgery it flops down.', x: 194, y: 352, r: 24 },
      { id: 'window-light', name: 'Dark window', jp: '窓の明かり', note: 'A tea-house window glowed warm; the forgery left it dark.', x: 380, y: 279, r: 30 },
      { id: 'noren-colour', name: 'Noren colour', jp: '暖簾の色', note: 'The tea-house noren hung deep blue; the forger dyed it red.', x: 536, y: 279, r: 24 },
      { id: 'tree-star', name: 'Christmas tree star', jp: 'ツリーの星', note: 'A golden star crowned the Christmas tree; the forgery left the tree bare.', x: 280, y: 62, r: 20 },
      { id: 'basket-bread', name: 'Basket bread', jp: 'カゴのパン', note: 'Fresh bread waited in the bicycle basket; the forgery left the basket empty.', x: 70, y: 340, r: 20 },
      { id: 'snowman-carrot', name: 'Snowman carrot', jp: '雪だるまのニンジン', note: 'The snowman wore a bright carrot nose; the forger stole it.', x: 410, y: 315, r: 22 },
      { id: 'umbrella-colour', name: 'Umbrella colour', jp: '傘の色', note: 'The shopper\u2019s umbrella burned red; the forgery paints it blue.', x: 520, y: 326, r: 26 },
      { id: 'presents', name: 'Christmas presents', jp: 'プレゼント', note: 'Three presents waited in the crate for Christmas morning; the forgery emptied it.', x: 352, y: 314, r: 22 },
      { id: 'window-dark-right', name: 'Dark window, right', jp: '右の窓の明かり', note: 'The second tea-house window glowed warm too; the forgery left it dark.', x: 480, y: 279, r: 28 },
      { id: 'puddle', name: 'Street puddle', jp: '水たまり', note: 'A puddle mirrored the winter sky; the forger dried the street.', x: 300, y: 384, r: 26 },
    ],
  },
  {
    id: 'garden', title: 'Firefly Garden', jp: 'ホタルの庭', sub: 'Painting No.3 — oil on canvas, 1911',
    story: 'The forger let the lantern die, stole a frog and polished the moon — a thief who works by night.',
    draw: drawGarden,
    diffs: [
      { id: 'firefly-count', name: 'Missing fireflies', jp: 'ホタルの数', note: 'Twelve fireflies danced; two blinked out of the forgery.', x: 360, y: 200, r: 24 },
      { id: 'frog-count', name: 'Missing frog', jp: 'カエルの数', note: 'Two frogs sang by the pond; the forgery keeps only one.', x: 430, y: 340, r: 24 },
      { id: 'lantern-flame', name: 'Stone lantern flame', jp: '石灯籠の火', note: 'The stone lantern burned bright; the forger let its flame die.', x: 118, y: 204, r: 24 },
      { id: 'bridge-planks', name: 'Bridge planks', jp: '橋の板の数', note: 'Five planks crossed the bridge; the forgery nailed down four.', x: 296, y: 322, r: 28 },
      { id: 'flower-colour', name: 'Flower colour', jp: '花の色', note: 'One garden flower bloomed crimson; the forgery paints it white.', x: 300, y: 300, r: 24 },
      { id: 'moon-crater', name: 'Moon craters', jp: '月のクレーター', note: 'The moon wore three craters; the forgery polished them away.', x: 470, y: 62, r: 30 },
      { id: 'koi-count', name: 'Missing koi', jp: '鯉の数', note: 'Three koi swam the pond; the red one vanished from the forgery.', x: 360, y: 354, r: 26 },
      { id: 'bamboo-leaf', name: 'Bamboo leaf spray', jp: '竹の葉', note: 'A bright spray of bamboo leaves caught the moon; the forger cut it away.', x: 372, y: 110, r: 22 },
      { id: 'paper-lantern-middle', name: 'Middle paper lantern', jp: '真ん中の提灯', note: 'Three paper lanterns swayed on the string; the forgery hangs only two.', x: 280, y: 236, r: 24 },
      { id: 'lily-bud', name: 'Lily bud', jp: '睡蓮のつぼみ', note: 'A pale bud opened on the lily pad; the forger picked it.', x: 152, y: 370, r: 18 },
      { id: 'stepping-stone', name: 'Stepping stone', jp: '飛び石', note: 'Five stepping stones crossed the garden; the forgery laid only four.', x: 110, y: 330, r: 22 },
      { id: 'moon-reflection', name: 'Moon reflection', jp: '月の映り込み', note: 'The moon shimmered on the pond; the forgery stilled the water.', x: 468, y: 360, r: 24 },
      { id: 'fence-slat', name: 'Fence slat', jp: '垣根の板', note: 'Nine slats fenced the garden; the forger pulled one out.', x: 547, y: 266, r: 20 },
      { id: 'flower-missing', name: 'Missing flower', jp: '花の数', note: 'Nine flowers bloomed by the pond; the forgery counts eight.', x: 170, y: 330, r: 22 },
      { id: 'star-missing', name: 'Missing star', jp: '星の数', note: 'Twelve stars pricked the night; one never made it into the forgery.', x: 140, y: 70, r: 20 },
    ],
  },
  {
    id: 'library', title: 'Moonlit Library', jp: '月夜の図書館', sub: 'Painting No.4 — oil on canvas, 1921',
    story: 'The forger blew out the candle, stole the library cat and shrank the moon — a thief who reads by stolen light.',
    draw: drawLibrary,
    diffs: [
      { id: 'lib-moon', name: 'Library moon', jp: '窓の月', note: 'The moon hung in the library window; the forgery left the night empty.', x: 280, y: 75, r: 24 },
      { id: 'lib-candle', name: 'Candle flame', jp: 'ろうそくの火', note: 'The desk candle burned bright; the forger blew it out.', x: 280, y: 256, r: 22 },
      { id: 'lib-cat', name: 'Library cat', jp: '図書館の猫', note: 'A ginger cat slept on the desk; the forgery woke the room without it.', x: 388, y: 290, r: 24 },
      { id: 'lib-globe', name: 'The globe', jp: '地球儀', note: 'A little globe stood by the desk; the forger rolled it away.', x: 148, y: 352, r: 24 },
      { id: 'lib-red-book', name: 'Red book', jp: '赤い本', note: 'One red book stood out on the shelf; the forgery shelved it away.', x: 63, y: 83, r: 22 },
      { id: 'lib-blue-book', name: 'Blue book', jp: '青い本', note: 'A spine glowed blue on the shelf; the forger painted it green.', x: 123, y: 169, r: 22 },
      { id: 'lib-ladder', name: 'The ladder', jp: 'はしご', note: 'A ladder leaned on the tall shelf; the forgery took it down.', x: 226, y: 180, r: 26 },
      { id: 'lib-top-book', name: 'Top desk book', jp: '机の上の本', note: 'Three books were stacked on the desk; the forgery stacked two.', x: 242, y: 270, r: 22 },
      { id: 'lib-teacup', name: 'Teacup', jp: 'ティーカップ', note: 'A steaming teacup waited on the desk; the forgery cleared it away.', x: 322, y: 290, r: 20 },
      { id: 'lib-chandelier', name: 'Chandelier candles', jp: 'シャンデリア', note: 'Five candles hung from the chandelier; the forgery lit only four.', x: 280, y: 8, r: 22 },
      { id: 'lib-plant', name: 'Shelf plant', jp: '棚の植木鉢', note: 'A little plant grew on the high shelf; the forger let it wither away.', x: 503, y: 58, r: 22 },
      { id: 'lib-inkwell', name: 'Inkwell and quill', jp: 'インク壺', note: 'An inkwell and quill waited for a letter; the forgery left the desk bare.', x: 352, y: 282, r: 22 },
      { id: 'lib-rug', name: 'Rug colour', jp: 'じゅうたんの色', note: 'The rug burned burgundy under the desk; the forgery wove it green.', x: 280, y: 388, r: 24 },
      { id: 'lib-curtain', name: 'Curtain colour', jp: 'カーテンの色', note: 'The window curtain hung deep burgundy; the forger dyed it blue.', x: 217, y: 82, r: 22 },
      { id: 'lib-star', name: 'Window star', jp: '窓の星', note: 'Five stars pricked the window sky; the forgery counts four.', x: 320, y: 60, r: 18 },
    ],
  },
  {
    id: 'circus', title: 'Circus Night', jp: 'サーカスの夜', sub: 'Painting No.5 — oil on canvas, 1928',
    story: 'The forger stole the trapeze artist, the poodle and the flag — a thief who loves the big top.',
    draw: drawCircus,
    diffs: [
      { id: 'cir-flag', name: 'Tent flag', jp: 'テントの旗', note: 'A golden flag flew from the big top; the forgery lowered it.', x: 293, y: 35, r: 20 },
      { id: 'cir-balloon', name: 'Red balloon', jp: '赤い風船', note: 'A red balloon floated over the ring; the forgery let it go.', x: 90, y: 70, r: 24 },
      { id: 'cir-trapeze', name: 'Trapeze artist', jp: '空中ブランコ', note: 'An artist swung from the trapeze; the forgery left the bar empty.', x: 355, y: 100, r: 24 },
      { id: 'cir-elephant-hat', name: 'Elephant hat', jp: 'ゾウの帽子', note: 'The elephant wore a red party hat; the forger took it off.', x: 186, y: 214, r: 22 },
      { id: 'cir-clown-nose', name: 'Clown nose', jp: 'ピエロの鼻', note: 'The clown\u2019s nose glowed red; the forgery painted it white.', x: 441, y: 228, r: 20 },
      { id: 'cir-ringmaster-hat', name: 'Ringmaster hat', jp: '団長の帽子', note: 'The ringmaster wore a tall top hat; the forgery took it.', x: 180, y: 175, r: 22 },
      { id: 'cir-juggler', name: 'Juggler balls', jp: 'ジャグリング', note: 'Three balls danced in the air; the forgery juggles two.', x: 250, y: 226, r: 22 },
      { id: 'cir-popcorn', name: 'Popcorn bucket', jp: 'ポップコーン', note: 'A bucket of popcorn waited by the ring; the forgery ate it all.', x: 480, y: 306, r: 22 },
      { id: 'cir-drum', name: 'The drum', jp: '太鼓', note: 'A big drum stood by the ring; the forgery silenced it.', x: 200, y: 326, r: 24 },
      { id: 'cir-spotlight', name: 'Spotlight colour', jp: 'スポットライト', note: 'A warm spotlight washed the ring; the forgery turned it cold blue.', x: 420, y: 150, r: 26 },
      { id: 'cir-audience-hat', name: 'Audience hat', jp: '観客の帽子', note: 'A spectator wore a golden hat; the forgery left the seat bare-headed.', x: 520, y: 312, r: 20 },
      { id: 'cir-stripe', name: 'Tent stripe', jp: 'テントの縞', note: 'One tent stripe burned red; the forger painted it blue.', x: 278, y: 140, r: 22 },
      { id: 'cir-unicycle', name: 'Unicycle wheel', jp: '一輪車', note: 'A unicycle waited by the ring; the forgery took its wheel.', x: 320, y: 348, r: 22 },
      { id: 'cir-star', name: 'Tent star', jp: 'テントの星', note: 'A golden star shone on the tent; the forgery rubbed it out.', x: 150, y: 150, r: 20 },
      { id: 'cir-poodle', name: 'The poodle', jp: 'プードル', note: 'A white poodle waited for its cue; the forgery sent it home.', x: 90, y: 338, r: 22 },
    ],
  },
  {
    id: 'station', title: 'Rainy Station', jp: '雨の駅前', sub: 'Painting No.6 — oil on canvas, 1934',
    story: 'The forger stopped the clock, dried the puddle and stole the suitcase — a thief who missed the train.',
    draw: drawStation,
    diffs: [
      { id: 'st-clock', name: 'Station clock', jp: '駅の時計', note: 'The clock read ten past ten; the forgery set it to half past four.', x: 280, y: 62, r: 24 },
      { id: 'st-board', name: 'Destination board', jp: '行き先表示', note: 'The board said EXPRESS; the forger changed it to LOCAL.', x: 280, y: 121, r: 24 },
      { id: 'st-window', name: 'Train window', jp: '列車の窓', note: 'One train window glowed warm; the forgery left it cold.', x: 435, y: 211, r: 24 },
      { id: 'st-umbrella', name: 'Umbrella colour', jp: '傘の色', note: 'A red umbrella waited on the platform; the forger painted it blue.', x: 120, y: 262, r: 24 },
      { id: 'st-suitcase', name: 'The suitcase', jp: 'スーツケース', note: 'A brown suitcase stood on the platform; the forgery carried it off.', x: 207, y: 334, r: 22 },
      { id: 'st-puddle', name: 'Platform puddle', jp: 'ホームの水たまり', note: 'A puddle mirrored the station lights; the forger dried the platform.', x: 400, y: 370, r: 24 },
      { id: 'st-bench', name: 'The bench', jp: 'ベンチ', note: 'A wooden bench waited for travellers; the forgery took it away.', x: 500, y: 315, r: 24 },
      { id: 'st-lamp', name: 'Lamp light', jp: '街灯の明かり', note: 'The lamp post burned warm in the rain; the forger switched it off.', x: 79, y: 146, r: 22 },
      { id: 'st-bird', name: 'Bird on the wire', jp: '電線の鳥', note: 'A little bird perched on the wire; the forgery scared it off.', x: 352, y: 30, r: 20 },
      { id: 'st-poster', name: 'Sea poster', jp: '海のポスター', note: 'A blue poster promised the sea; the forgery tore it down.', x: 182, y: 170, r: 24 },
      { id: 'st-cat', name: 'Platform cat', jp: 'ホームの猫', note: 'A black cat sheltered by the bench; the forgery sent it home.', x: 522, y: 286, r: 20 },
      { id: 'st-flowers', name: 'Flower box', jp: '花のプランター', note: 'Red flowers bloomed under the window; the forger picked them all.', x: 72, y: 184, r: 22 },
      { id: 'st-signal', name: 'Signal light', jp: '信号の色', note: 'The signal burned green; the forgery turned it red.', x: 543, y: 146, r: 20 },
      { id: 'st-door', name: 'Train door', jp: '列車のドア', note: 'A door waited on the side of the train; the forger painted it shut.', x: 513, y: 224, r: 24 },
      { id: 'st-pigeon', name: 'The pigeon', jp: 'ハト', note: 'A grey pigeon pecked on the platform; the forgery shooed it away.', x: 301, y: 356, r: 20 },
    ],
  },
];
