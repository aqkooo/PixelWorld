import type { Game, Town } from "../sim/game";
import { hash } from "../sim/math/rng";
import { labour, type Ruin, solid, strength } from "../sim/walls";
import { architecture } from "./architecture";
import type { Camera } from "./camera";
import { bitmap, stamp, type Context } from "./pixel";

type Piece = { y: number; draw: () => void };
// Body, light edge, shadow and the dark joints of the three kinds of wall.
const stone = [
  ["#7d5530", "#a97a45", "#4b301d", "#5e3f25"],
  ["#8c8a80", "#bdbaa9", "#55544f", "#6c6a62"],
  ["#74787f", "#b5bcc4", "#3f434a", "#595d65"],
];
const tall = [0.95, 1.3, 1.7];

export function ramparts(ctx: Context, g: Game, c: Camera, t: Town, color: string, alarm: boolean, out: Piece[]) {
  const a = t.wall;
  if (!a) return;
  const { z } = c,
    kind = Math.max(0, a.level - 1),
    [body, light, shade, joint] = stone[kind];
  const u = Math.max(1, Math.ceil(z)),
    px = Math.max(1, Math.round(z / 6));
  const whole = a.level > 0 && a.hp > 0,
    ratio = a.level ? a.hp / strength(a.level) : 0,
    built = a.level ? 1 : a.work / labour(1);
  const rect = (x: number, y: number, w: number, h: number, tone: string) => {
    ctx.fillStyle = tone;
    ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
  };
  const cell = (x: number, y: number) => {
    const q = c.worldToScreen(x, y);
    if (q.x < -3 * z || q.x > c.w + 2 * z || q.y < -2 * z || q.y > c.h + 4 * z) return;
    if (!solid(g, t, x, y)) return;
    const h0 = hash(x, y, 77) % 100;
    // Foundations are laid cell by cell, damage shows as missing masonry.
    const laid = h0 < built * 100;
    let h = tall[kind] * z;
    if (!a.level) h = laid ? z * 0.45 : z * 0.12;
    else if (!whole) h = z * (h0 % 3 ? 0.18 : 0.42);
    else if (h0 > 35 + ratio * 65) h *= 0.55;
    const left = Math.round(q.x),
      base = Math.round(q.y + z),
      high = Math.max(2, Math.round(h)),
      top = whole && z >= 3 ? 3 * px + 1 : 0,
      odd = (x + y) & 1;
    // A stretch of wall repeats a few pictures, painted once for every zoom.
    const art = bitmap(["wall", kind, u, px, high, top, odd, h0 & 3].join("/"), u + 2, high + top + 1, (p) => {
      const rect = (x: number, y: number, w: number, h: number, tone: string) =>
        p.box(x + 1, y + high + top + 1, Math.max(1, Math.round(w)), Math.max(1, Math.round(h)), tone);
      if (z < 3) {
        rect(0, -high, u, high, body);
        rect(0, -high, u, 1, light);
        return;
      }
      rect(-1, -high - 1, u + 2, high + 1, "#1c1a1a");
      rect(0, -high, u, high, body);
      rect(0, -px, u, px, shade);
      if (kind === 0) {
        // Stakes of uneven height.
        const w = Math.ceil(u / 2);
        for (let k = 0; k < 2; k++) {
          if (whole) rect(k * w, -high - px * (1 + ((h0 >> k) & 1)), w - px, px * 2, light);
          rect((k + 1) * w - px, -high, px, high, joint);
        }
        return;
      }
      rect(0, -high, u, px, light);
      for (let row = 1; row * px * 3 < high; row++) {
        rect(0, -row * px * 3, u, px >> 1, joint);
        rect((row + odd) % 2 ? u * 0.3 : u * 0.7, -row * px * 3, px >> 1, px * 3, joint);
      }
      // Battlements stand on every second cell.
      if (whole && !odd) {
        rect(-1, -high - px * 3 - 1, u + 2, px * 3 + 1, "#1c1a1a");
        rect(0, -high - px * 3, u, px * 3, body);
        rect(0, -high - px * 3, u, px, light);
      }
    });
    out.push({ y: base, draw: () => ctx.drawImage(art, left - 1, base - high - top - 1) });
  };
  for (let k = -a.r; k <= a.r; k++) {
    cell(t.x + k, t.y - a.r);
    cell(t.x + k, t.y + a.r);
    if (Math.abs(k) === a.r) continue;
    cell(t.x - a.r, t.y + k);
    cell(t.x + a.r, t.y + k);
  }
  if (!whole) return;
  // Gate posts and corner towers carry the colour of the realm.
  const tower = (x: number, y: number, flag: boolean) => {
    if (!g.walk(x, y)) return;
    const q = c.worldToScreen(x, y);
    if (q.x < -3 * z || q.x > c.w + 2 * z || q.y < -2 * z || q.y > c.h + 5 * z) return;
    const w = Math.max(3, Math.round(z * 1.5)),
      h = Math.max(4, tall[kind] * z * 1.45),
      left = Math.round(q.x + z / 2 - w / 2),
      base = Math.round(q.y + z);
    out.push({
      y: base + 1,
      draw: () => {
        rect(left - 1, base - h - 1, w + 2, h + 1, "#1c1a1a");
        rect(left, base - h, w, h, body);
        rect(left, base - h, px, h, light);
        rect(left + w - px, base - h, px, h, shade);
        rect(left - px, base - h - px * 2, w + px * 2, px * 2, light);
        if (z >= 4) rect(left + w / 2 - px / 2, base - h * 0.6, px, px * 2, "#1c1a1a");
        if (flag && z >= 3) {
          rect(left + w / 2, base - h - px * 8, px, px * 6, "#1c1a1a");
          rect(left + w / 2 + px, base - h - px * 8, px * 4, px * 3, color);
        }
      },
    });
  };
  for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) tower(t.x + i * a.r, t.y + j * a.r, false);
  for (const s of [-1, 1]) {
    for (const k of [-2, 2]) {
      tower(t.x + k, t.y + s * a.r, k > 0);
      tower(t.x + s * a.r, t.y + k, k > 0);
    }
    // The doors close while an enemy is near.
    if (!alarm || z < 3) continue;
    const q = c.worldToScreen(t.x - 1, t.y + s * a.r);
    if (g.walk(t.x, t.y + s * a.r))
      out.push({
        y: Math.round(q.y + z),
        draw: () => {
          const h = tall[kind] * z;
          rect(q.x, q.y + z - h, z * 3, h, "#5a3a20");
          for (let k = 1; k < 6; k++) rect(q.x + (k * z) / 2, q.y + z - h, px, h, "#38230f");
          rect(q.x, q.y + z - h * 0.7, z * 3, px, "#99a7ae");
        },
      });
  }
}

// How much of the wall is left, shown while somebody attacks it.
export function siegeBar(ctx: Context, c: Camera, t: Town) {
  const a = t.wall;
  if (!a?.level || a.hp <= 0) return;
  const q = c.worldToScreen(t.x + 0.5, t.y - a.r);
  const w = Math.max(30, Math.min(90, 5 * c.z)),
    x = Math.round(q.x - w / 2),
    y = Math.round(q.y - 2.6 * c.z - 8);
  ctx.fillStyle = "#15171a";
  ctx.fillRect(x - 2, y - 2, w + 4, 9);
  ctx.fillStyle = "#4b4e41";
  ctx.fillRect(x, y, w, 5);
  ctx.fillStyle = "#cdd7d6";
  ctx.fillRect(x, y, Math.max(1, Math.round((w * a.hp) / strength(a.level))), 5);
}

// The lower part of the old house with a broken edge, darkened by weather.
function wreck(q: Ruin) {
  const variant = hash(q.x, q.y, 5) % 3;
  const source = architecture(q.kind, q.theme, variant, q.age, false, 1, q.race);
  return bitmap(["ruin", q.kind, q.theme, variant, q.age, q.race].join("/"), source.width, source.height, (p) => {
    const { width, height } = source;
    p.c.drawImage(source, 0, 0);
    let edge = Math.round(height * 0.56);
    for (let x = 0; x < width; x += 2) {
      const step = hash(x, variant, q.kind);
      if (step % 3 === 0) edge = Math.round(height * (0.5 + (step % 29) / 100));
      p.c.clearRect(x, 0, 2, edge + (step % 2));
    }
    p.c.globalCompositeOperation = "source-atop";
    p.box(0, 0, width, height, "#2a282c66");
    for (let k = 0; k < 9; k++) p.box(hash(k, variant, 1) % width, height * 0.6 + (hash(k, variant, 2) % 12), 2, 1, k % 2 ? "#5c8a4a" : "#9a958a");
    p.c.globalCompositeOperation = "source-over";
    for (let k = 0; k < 6; k++) p.box(width * 0.15 + ((hash(k, variant, 3) % 100) / 100) * width * 0.65, height - 3 - (k % 2), 2 + (k % 2), 2, k % 3 ? "#6d6a66" : "#4a474a");
  });
}
export function ruins(ctx: Context, g: Game, c: Camera, out: Piece[]) {
  const s = Math.min(4, c.z / 8);
  for (const q of g.ruins) {
    const { x, y } = c.worldToScreen(q.x + 0.5, q.y + 0.5);
    if (x < -60 || x > c.w + 60 || y < -20 || y > c.h + 120) continue;
    out.push({ y, draw: () => stamp(ctx, wreck(q), x, y + 4 * s, s) });
  }
}
