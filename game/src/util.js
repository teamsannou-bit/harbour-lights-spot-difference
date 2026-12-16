// Tiny helpers shared by the picture painters: a seeded random stream and
// a small wrapper around a 2d context so scene code stays short and readable.
// Nothing here touches the DOM, so the state tests can import it in Node.

export function mulberry32(seed) {
  let a = seed | 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

// A painter is a thin wrapper: every method draws in panel-local coords
// (the caller has already translated to the panel's top-left corner).
export function painter(ctx) {
  return {
    ctx,
    fill(colour) {
      ctx.fillStyle = colour;
    },
    stroke(colour, width) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = width;
    },
    rect(x, y, w, h) {
      ctx.fillRect(x, y, w, h);
    },
    circle(x, y, r) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    },
    ring(x, y, r, width) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.lineWidth = width;
      ctx.stroke();
    },
    ellipse(x, y, rx, ry) {
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    },
    poly(points) {
      ctx.beginPath();
      ctx.moveTo(points[0][0], points[0][1]);
      for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
      ctx.closePath();
      ctx.fill();
    },
    line(x1, y1, x2, y2) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    },
    text(str, x, y, size, colour, align) {
      ctx.font = `bold ${size}px system-ui, sans-serif`;
      ctx.fillStyle = colour;
      ctx.textAlign = align || 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(str, x, y);
    },
    sky(x, y, w, h, top, bottom) {
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, top);
      g.addColorStop(1, bottom);
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);
    },
    dashedRing(x, y, r, colour) {
      ctx.save();
      ctx.setLineDash([7, 5]);
      ctx.strokeStyle = colour;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    },
    // A four-point sparkle, used for fireflies, stars and snow glints.
    sparkle(x, y, r, colour) {
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.moveTo(x, y - r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.quadraticCurveTo(x, y, x, y + r);
      ctx.quadraticCurveTo(x, y, x - r, y);
      ctx.quadraticCurveTo(x, y, x, y - r);
      ctx.fill();
    },
  };
}
