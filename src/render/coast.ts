import type { ChunkStore } from "../sim/world/world";
import type { Camera } from "./camera";
import { bitmap, type Context, type Pen } from "./pixel";

// The sea meets soft ground with a beach: foam, a wet line, dry sand. Rocks,
// roads and masonry keep their own hard edge.
const D = 8;
export const sea = (m: number) => m < 3 || m === 18;
const soft = [3, 4, 5, 8, 10, 14, 15, 20, 22, 25, 26, 29, 31];
export const beach = (m: number) => soft.includes(m);
// Bit 1 is the cell above, then clockwise with the corners in between.
const around = [
  [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1],
];
function mask(w: ChunkStore, x: number, y: number, test: (m: number) => boolean) {
  let bits = 0;
  for (let k = 0; k < 8; k++) {
    const u = x + around[k][0],
      v = y + around[k][1];
    if (w.inside(u, v) && test(w.read(u, v))) bits |= 1 << k;
  }
  return bits;
}
export const seaside = (w: ChunkStore, x: number, y: number) => mask(w, x, y, sea);
// Distance in small pixels from (i, j) to the nearest marked neighbour. With
// both sides of a corner marked the edge is cut, so a stair reads as a curve.
function reach(bits: number, i: number, j: number) {
  const up = j + 1,
    down = D - j,
    left = i + 1,
    right = D - i;
  let d = 99;
  if (bits & 1) d = up;
  if (bits & 4) d = Math.min(d, right);
  if (bits & 16) d = Math.min(d, down);
  if (bits & 64) d = Math.min(d, left);
  const corner = (a: number, b: number, one: number, two: number, tip: number) => {
    if (bits & one && bits & two) d = Math.min(d, a + b - 5);
    else if (bits & tip) d = Math.min(d, Math.round(Math.hypot(a, b)));
  };
  corner(up, right, 1, 4, 2);
  corner(down, right, 16, 4, 8);
  corner(down, left, 16, 64, 32);
  corner(up, left, 1, 64, 128);
  return d;
}
// Equal pixels of a row go down as one box.
function rows(p: Pen, u: number, v: number, tone: (i: number, j: number) => string) {
  for (let j = 0; j < D; j++)
    for (let i = 0; i < D; ) {
      const c = tone(i, j);
      let n = 1;
      while (i + n < D && tone(i + n, j) === c) n++;
      if (c) p.box(u + i, v + j, n, 1, c);
      i += n;
    }
}
const wave = (x: number, y: number, i: number, j: number) =>
  Math.round(Math.sin((x * D + i) * 0.33 + (y * D + j) * 0.21) * 0.9);
export function beachCell(p: Pen, x: number, y: number, u: number, v: number, m: number, bits: number, r: number) {
  const sand = m === 3 || m === 26;
  rows(p, u, v, (i, j) => {
    const d = reach(bits, i, j) + wave(x, y, i, j);
    if (d < 1) return "#9fe5d2";
    if (d < 2) return "#f4fff2";
    if (d < 4) return "#c9975f";
    if (d < 5) return "#deb277";
    if (sand) return "";
    // Turf thins out towards the beach in uneven tufts.
    const tuft = (r >>> ((i >> 1) + (j & 3) * 4)) & 1;
    return d + tuft * 2 < 8 ? "#edcd8d" : d + tuft < 9 ? "#a9b45f" : "";
  });
}
export function shallows(p: Pen, w: ChunkStore, x: number, y: number, u: number, v: number) {
  const bits = mask(w, x, y, beach);
  if (!bits) return 0;
  rows(p, u, v, (i, j) => {
    const d = reach(bits, i, j) - wave(x, y, i, j);
    return d < 1 ? "#d3a468" : d < 2 ? "#f4fff2" : d < 4 ? "#a5ecd6c0" : d < 6 ? "#7fdccb70" : "";
  });
  return bits;
}
// Dry ground a step or two away from the water, where the tide drops things.
export const tideline = (w: ChunkStore, x: number, y: number) =>
  !(seaside(w, x, y) & 85) &&
  (!!seaside(w, x, y) || [[0, -2], [2, 0], [0, 2], [-2, 0]].some(([a, b]) => w.inside(x + a, y + b) && sea(w.read(x + a, y + b))));
export function flotsam(kind: number) {
  return bitmap("flotsam" + kind, 12, 8, (p) => {
    if (kind === 0) {
      p.box(0, 5, 11, 2, "#6c4a37");
      p.box(0, 4, 11, 1, "#c79b6c");
      p.box(3, 5, 5, 1, "#94694a");
      p.line(7, 4, 9, 1, "#8a6146");
      p.dot(0, 5, "#e5c08d");
    } else if (kind === 1) {
      p.box(3, 3, 6, 3, "#a55b5f");
      p.box(4, 2, 4, 3, "#ffc4ae");
      p.box(4, 2, 1, 3, "#fff3e0");
      p.box(6, 2, 1, 3, "#e98f83");
      p.box(5, 6, 2, 1, "#a55b5f");
    } else if (kind === 2) {
      p.box(5, 1, 2, 6, "#d9694d");
      p.box(2, 3, 8, 2, "#d9694d");
      p.box(3, 5, 2, 2, "#b04d3f");
      p.box(7, 5, 2, 2, "#b04d3f");
      p.box(5, 3, 2, 1, "#ffb38a");
      p.dot(5, 1, "#ffb38a");
    } else if (kind === 3) {
      p.box(1, 5, 9, 1, "#3d6b4a");
      p.box(2, 4, 3, 1, "#6a9a52");
      p.box(6, 6, 4, 1, "#578246");
      p.dot(9, 4, "#6a9a52");
    } else if (kind === 4) {
      for (const [a, b, n] of [[1, 4, 3], [5, 5, 3], [8, 3, 3]]) {
        p.box(a, b, n, 2, "#7d7873");
        p.box(a, b, n - 1, 1, "#d8d0bd");
      }
    } else {
      // A crab on its way home.
      p.box(3, 3, 6, 3, "#a93a31");
      p.box(4, 3, 4, 1, "#f2785a");
      p.dot(1, 2, "#e0573f");
      p.dot(10, 2, "#e0573f");
      p.box(1, 3, 2, 1, "#a93a31");
      p.box(9, 3, 2, 1, "#a93a31");
      p.dot(2, 6, "#7c2a28");
      p.dot(9, 6, "#7c2a28");
      p.dot(4, 2, "#2a1f26");
      p.dot(7, 2, "#2a1f26");
    }
  });
}
// The last wave runs up the sand and slides back. Neighbouring cells follow one
// another, so a long shore rolls instead of blinking.
export function swash(ctx: Context, c: Camera, list: number[], tick: number, left: number, top: number) {
  const k = c.z / D;
  for (let i = 0; i < list.length; i += 3) {
    const u = list[i],
      v = list[i + 1],
      bits = list[i + 2],
      t = (tick + u * 0.34 + v * 0.27 + left * 3 + top * 2) % 64;
    if (t >= 30) continue;
    const out = Math.round(5 - Math.sin((t / 30) * Math.PI) * 8);
    ctx.fillStyle = t < 15 ? "#f6fff3d9" : "#e9fff27a";
    const draw = (a: number, b: number, w: number, h: number) => {
      const q = c.worldToScreen(left + (u + a) / D, top + (v + b) / D);
      ctx.fillRect(Math.round(q.x), Math.round(q.y), Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)));
    };
    if (bits & 1) draw(0, out, D, 1);
    if (bits & 16) draw(0, D - 1 - out, D, 1);
    if (bits & 64) draw(out, 0, 1, D);
    if (bits & 4) draw(D - 1 - out, 0, 1, D);
  }
}
