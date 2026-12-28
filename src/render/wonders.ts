import type { Game } from "../sim/game";
import { hash } from "../sim/math/rng";
import type { Camera } from "./camera";
import { bitmap, stamp, type Context } from "./pixel";

const tones = [
  ["#1f5b3a", "#62b340", "#c8f27a", "#fbffe0"],
  ["#1d4f8f", "#3fa8e0", "#a8ecff", "#ffffff"],
  ["#4a4650", "#8f8a98", "#d3cfd8", "#ffd76a"],
];
function spirit(kind: number, beat: number) {
  return bitmap("spirit/" + kind + "/" + beat, 17, 20, (p) => {
    const [d, m, l, w] = tones[kind];
    // A tapering, swaying body with a mask of light.
    for (let i = 0; i < 12; i++) {
      const r = [2, 4, 5, 5, 5, 5, 4, 4, 3, 2, 1, 1][i],
        x = 8 + (i > 6 ? Math.round(Math.sin(i * 0.8 + beat * 1.57)) : 0);
      p.box(x - r - 1, 5 + i, 2 * r + 3, 1, d);
      p.box(x - r, 5 + i, 2 * r + 1, 1, i < 3 ? l : m);
    }
    p.box(5, 8, 7, 4, w);
    p.box(6, 9, 1, 2, d);
    p.box(10, 9, 1, 2, d);
    if (kind === 0) {
      p.line(8, 4, 5, 0, d);
      p.line(8, 4, 12, 1, d);
      p.box(3, 0, 3, 2, l);
      p.box(11, 0, 3, 2, m);
    } else if (kind === 1) {
      p.dot(8, 2, l);
      p.box(7, 3, 3, 2, l);
      p.dot(3, 3 + beat % 2, l);
      p.dot(13, 4 - (beat % 2), l);
    } else {
      p.box(6, 1, 2, 4, d);
      p.box(9, 2, 2, 3, d);
      p.box(6, 1, 1, 3, w);
      p.box(9, 2, 1, 2, w);
    }
  });
}
export function drawSpirits(ctx: Context, g: Game, c: Camera, time: number, motion: boolean) {
  const size = Math.max(0.6, Math.min(3.2, c.z / 8));
  for (const [k, s] of g.spirits.entries()) {
    const q = c.worldToScreen(s.x + 0.5, s.y + 0.5);
    if (q.x < -40 || q.y < -40 || q.x > c.w + 40 || q.y > c.h + 60) continue;
    if (c.z < 1.9) {
      ctx.fillStyle = tones[s.kind][2];
      ctx.fillRect(Math.round(q.x) - 1, Math.round(q.y) - 1, 3, 3);
      continue;
    }
    const t = motion ? time : 0;
    stamp(ctx, spirit(s.kind, Math.floor(t / 4 + k) % 4), q.x, q.y + Math.sin(t * 0.15 + k) * 2 * size, size);
    ctx.fillStyle = tones[s.kind][2];
    for (let i = 0; i < 4; i++) {
      const f = (t * 0.5 + i * 5) % 20;
      ctx.fillRect(Math.round(q.x + ((hash(i, k, 3) % 13) - 6) * size), Math.round(q.y - f * size), Math.ceil(size), Math.ceil(size));
    }
  }
}
const rune = [
  ["x.x", ".x.", "x.x"],
  ["xx.", ".xx", "xx."],
  [".x.", "xxx", "x.x"],
  ["x..", "xxx", "..x"],
];
const hues = [
  ["#b5df58", "#f08cb0"],
  ["#a8ecff", "#c48ff0"],
  ["#fff2a0", "#cdd7d6"],
];
export function drawAnomalies(ctx: Context, g: Game, c: Camera, time: number, motion: boolean) {
  for (const a of g.anomalies) {
    const q = c.worldToScreen(a.x + 0.5, a.y + 0.5),
      r = a.r * c.z;
    if (q.x < -r - 20 || q.y < -r - 20 || q.x > c.w + r + 20 || q.y > c.h + r + 20) continue;
    const t = motion ? time : a.start + 60,
      age = time - a.start,
      open = Math.min(1, age / 24) * Math.min(1, Math.max(0.05, (a.until - time) / 30)),
      s = Math.max(1, Math.min(4, Math.round(c.z / 3)));
    const n = Math.max(8, Math.min(40, Math.round((r * 6.28) / (9 * s))));
    for (let i = 0; i < n; i++) {
      const f = (i / n) * 6.283 + t * 0.012,
        x = Math.round(q.x + Math.cos(f) * r * open),
        y = Math.round(q.y + Math.sin(f) * r * open),
        art = rune[(i + a.kind) % 4];
      ctx.fillStyle = "#1b1424";
      ctx.fillRect(x - 2 * s, y - 2 * s, 5 * s, 5 * s);
      ctx.fillStyle = hues[a.kind][i % 2];
      art.forEach((row, v) => {
        for (let u = 0; u < 3; u++) if (row[u] === "x") ctx.fillRect(x + (u - 1) * s, y + (v - 1) * s, s, s);
      });
    }
    // Slow waves of dots run towards the centre.
    for (let k = 0; k < 3; k++) {
      const f = 1 - ((t * 0.01 + k / 3) % 1),
        m = Math.round(n * f);
      ctx.fillStyle = hues[a.kind][k % 2];
      for (let i = 0; i < m; i++) {
        const w = (i / m) * 6.283 - t * 0.008;
        ctx.fillRect(Math.round(q.x + Math.cos(w) * r * f * open), Math.round(q.y + Math.sin(w) * r * f * open), s, s);
      }
    }
  }
}
// Low banks of mist: flat rows of pixels, denser at dawn. Chosen things stay in sight.
export function drawMist(ctx: Context, c: Camera, time: number, thick: number) {
  const s = Math.max(2, Math.min(5, Math.round(c.z / 3)));
  const w = c.w + 400;
  ctx.fillStyle = "#e4ece8";
  for (let i = 0; i < 46 * thick; i++) {
    const r = hash(i, 77, 5),
      len = (40 + (r % 90)) * s * 0.7,
      y = ((r >>> 8) % (c.h + 60)) - c.y * c.z * 0.3,
      x = ((r >>> 4) % w) + time * (0.5 + (r % 5) * 0.12) - c.x * c.z * 0.5;
    const u = ((x % w) + w) % w - 200,
      v = ((y % (c.h + 60)) + c.h + 60) % (c.h + 60) - 30;
    ctx.globalAlpha = 0.1 + (r % 4) * 0.025;
    for (let k = 0; k < 4; k++)
      ctx.fillRect(Math.round(u + k * k * 3 * s), Math.round(v + k * 2 * s), Math.round(len - k * k * 7 * s), 2 * s);
  }
  ctx.globalAlpha = 1;
}
