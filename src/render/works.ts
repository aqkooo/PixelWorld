import { architecture, sizeOf } from "./architecture";
import { bitmap, stamp, type Context, type Pen } from "./pixel";
import { stageOf, type Work } from "../sim/works";
import type { Town } from "../sim/game";
import { hash } from "../sim/math/rng";

const ink = "#2b222b",
  log = "#8a5732",
  lit = "#d39a58",
  dark = "#5a3623",
  soil = "#8d6540",
  clay = "#6e4b31",
  rock = "#a8a39a",
  pale = "#d8d2c2";

function ground(p: Pen, w: number, h: number) {
  p.oval(w >> 1, h - 5, (w >> 1) - 2, 4, clay);
  p.oval(w >> 1, h - 5, (w >> 1) - 3, 3, soil);
  for (let k = 0; k < 9; k++) p.dot(5 + (hash(k, w, 3) % (w - 10)), h - 7 + (hash(k, 5, w) % 5), k % 2 ? "#b28a5c" : clay);
}
function timber(p: Pen, x: number, y: number) {
  // A small stack of beams with pale ends.
  p.box(x - 1, y - 1, 10, 6, ink);
  for (let k = 0; k < 2; k++) {
    p.box(x, y + k * 2, 8, 2, k ? log : lit);
    p.box(x + 6, y + k * 2, 2, 1, pale);
  }
}
function plan(p: Pen, w: number, h: number) {
  ground(p, w, h);
  // Pegs with a cord mark the corners of the house.
  const l = 4, r = w - 6, t = h - 13, b = h - 4;
  p.line(l + 1, t + 1, r, t + 1, pale);
  p.line(l + 1, b - 2, r, b - 2, pale);
  p.line(l, t + 1, l, b - 2, pale);
  p.line(r + 1, t + 1, r + 1, b - 2, pale);
  for (const x of [l, r])
    for (const y of [t, b - 3]) {
      p.box(x - 1, y - 2, 4, 6, ink);
      p.box(x, y - 1, 2, 4, lit);
    }
  timber(p, (w >> 1) - 4, h - 9);
}
function base(p: Pen, w: number, h: number, full: number) {
  ground(p, w, h);
  const l = 4, span = w - 9, t = h - 10;
  p.box(l - 1, t - 1, span + 2, 8, ink);
  p.box(l, t, span, 6, clay);
  const laid = Math.round(span * full);
  for (let x = 0; x < laid; x += 4)
    for (const [y, k] of [[t, 0], [t + 3, 2]] as const) {
      const a = l + ((x + k) % span), n = Math.min(3, l + span - a);
      p.box(a, y, n, 3, rock);
      p.box(a, y, n, 1, pale);
      p.dot(a + n - 1, y + 2, "#7d7870");
    }
}
function frame(p: Pen, w: number, h: number, full: number) {
  base(p, w, h, 1);
  const l = 4, r = w - 7, tall = Math.round((h - 14) * (0.35 + 0.35 * full)), top = h - 10 - tall;
  const post = (x: number, y: number, n: number) => {
    p.box(x - 1, y - 1, 4, n + 2, ink);
    p.box(x, y, 2, n, log);
    p.box(x, y, 1, n, lit);
  };
  for (const x of [l, l + Math.round((r - l) / 3), l + Math.round(((r - l) * 2) / 3), r]) post(x, top, tall + 4);
  if (full > 0.4) {
    p.box(l - 2, top - 1, r - l + 6, 4, ink);
    p.box(l - 1, top, r - l + 4, 2, log);
    p.box(l - 1, top, r - l + 4, 1, lit);
    p.line(l + 2, h - 8, l + Math.round((r - l) / 3), top + 3, dark);
    p.line(r - 1, h - 8, l + Math.round(((r - l) * 2) / 3) + 1, top + 3, dark);
  }
  // Ladder.
  p.line(w - 5, h - 3, w - 9, top, lit);
  p.line(w - 2, h - 3, w - 6, top, lit);
  for (let y = h - 5; y > top + 1; y -= 3) p.line(w - 5 - ((h - y) >> 2), y, w - 3 - ((h - y) >> 2), y, log);
}
function rafters(p: Pen, source: OffscreenCanvas, full: number) {
  const { width: w, height: h } = source,
    cut = Math.round(h * (0.56 - 0.3 * full));
  // The finished walls show below, bare rafters stand above them.
  p.c.drawImage(source, 0, cut, w, h - cut, 0, cut, w, h - cut);
  const mid = w >> 1, peak = Math.max(1, cut - 9);
  for (const k of [-1, 1]) {
    p.line(mid, peak - 1, mid + k * (mid - 3), cut, ink);
    p.line(mid, peak, mid + k * (mid - 3), cut + 1, lit);
    p.line(mid, peak + 1, mid + k * (mid - 4), cut + 1, log);
  }
  for (let x = 5; x < w - 4; x += 5) {
    const y = peak + Math.round((Math.abs(x - mid) * (cut - peak)) / (mid - 3));
    p.box(x, y + 2, 1, Math.max(0, cut - y - 1), log);
  }
  p.box(2, cut, w - 4, 2, ink);
  p.box(3, cut, w - 6, 1, lit);
  // Poles of the scaffold.
  for (const x of [1, w - 3]) {
    p.box(x, cut - 4, 2, h - cut + 2, ink);
    p.box(x, cut - 4, 1, h - cut + 1, log);
  }
}
export function stagePicture(b: Work, theme: number, age: number, season: number, race = 0) {
  const stage = stageOf(b),
    variant = hash(b.x, b.y, 5) % 3,
    full = stage === 0 ? 0 : (b.work / b.need - [0, 0, 0.34, 0.67][stage]) / 0.34,
    step = Math.min(3, Math.round(full * 3));
  const source = architecture(b.kind, theme, variant, age, false, season, race),
    { width: w, height: h } = source;
  return bitmap(["works", b.kind, theme, variant, age, season, race, stage, step].join("/"), w, h, (p) => {
    if (stage === 0) plan(p, w, h);
    else if (b.kind === 2) {
      // A field is ploughed row by row, there is nothing to frame.
      const edge = Math.round((w * ((stage - 1) * 4 + step + 1)) / 13);
      p.box(1, 9, 28, 20, clay);
      p.box(2, 10, 26, 18, soil);
      for (let x = 4; x < 27; x += 4) p.box(x, 10, 1, 18, clay);
      p.c.drawImage(source, 0, 0, edge, h, 0, 0, edge, h);
    }
    else if (stage === 1) base(p, w, h, (step + 1) / 4);
    else if (stage === 2) frame(p, w, h, (step + 1) / 4);
    else rafters(p, source, step / 3);
  });
}
export function drawWork(ctx: Context, t: Town, b: Work, age: number, x: number, y: number, z: number, time: number, season: number) {
  const s = Math.min(4, z / 8),
    scale = s * sizeOf(b.kind, age),
    low = y + 4 * scale,
    picture = stagePicture(b, t.culture, age, season, t.race);
  stamp(ctx, picture, x, low, scale);
  if (z < 7) return;
  const box = (dx: number, dy: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x + dx * scale), Math.round(low + dy * scale), Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale)));
  };
  if (b.crew) {
    // A mallet goes up and down and splinters fly.
    const beat = Math.floor(time / 3 + b.x) % 4,
      side = (b.x + b.y) % 2 ? 1 : -1,
      a = side * 9,
      up = beat === 0 ? 5 : beat === 1 ? 3 : 0;
    box(a - 1, -13 - up, 5, 4, ink);
    box(a, -12 - up, 3, 2, "#c9c4b6");
    box(a + 1, -10 - up, 1, 4, lit);
    if (beat === 2 && time > 0) for (const k of [-2, 0, 3]) box(a + 1 + k, -11 - Math.abs(k), 1, 1, "#ffe0a0");
  }
  // How far the house is, as a small row of blocks.
  const n = 4,
    done = Math.floor((b.work * n) / b.need),
    u = Math.max(1, Math.round(scale * 0.8)),
    left = Math.round(x - (n * 4 * u) / 2),
    top = Math.round(low - (b.kind === 2 ? 27 : [17, 17, picture.height - 4, picture.height + 4][stageOf(b)]) * scale);
  ctx.fillStyle = ink;
  ctx.fillRect(left - u, top - u, n * 4 * u + u, 5 * u);
  for (let k = 0; k < n; k++) {
    ctx.fillStyle = k < done ? "#ffcf66" : "#5d5148";
    ctx.fillRect(left + k * 4 * u, top, 3 * u, 3 * u);
  }
}
