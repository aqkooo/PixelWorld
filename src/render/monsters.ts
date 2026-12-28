import type { Game } from "../sim/game";
import { dragonLife } from "../sim/monsters";
import type { Camera } from "./camera";
import { bitmap, stamp, type Context, type Pen } from "./pixel";

const ink = "#1b1420";
export function corpse(race: number, step: number) {
  return bitmap("undead/" + race + "/" + step, 15, 18, (p) => {
    const skin = ["#8fae7a", "#a5bfa0", "#94a083", "#5f7d56"][race],
      shade = "#5d7355",
      cloth = ["#5b5560", "#4d6357", "#5e5248", "#59433a"][race];
    p.box(3, 8, 7, 7, ink);
    p.box(4, 9, 5, 5, cloth);
    p.box(5, 11, 2, 1, shade);
    p.dot(7, 13, shade);
    // Dragging one leg behind.
    p.box(3, 14 + step, 3, 3, ink);
    p.box(7 + step, 15 - step, 3, 3, ink);
    p.box(3, 2, 7, 7, ink);
    p.box(4, 3, 5, 5, skin);
    p.box(4, 3, 3, 1, race === 3 ? "#2c2620" : "#6f6552");
    p.dot(5, 5, "#e8452e");
    p.dot(8, 5, "#e8452e");
    p.box(6, 7, 3, 1, ink);
    p.dot(7, 7, "#efe9cf");
    // Outstretched arms.
    p.box(8, 9 + step, 6, 3, ink);
    p.box(8, 10 + step, 5, 1, skin);
    p.dot(13, 10 + step, shade);
  });
}
type Tone = [number, number, number, number, string];
// Shapes are listed once, laid down as an outline first and in colour second.
function outlined(p: Pen, shapes: Tone[]) {
  for (const [x, y, w, h] of shapes) p.box(x - 1, y - 1, w + 2, h + 2, ink);
  for (const [x, y, w, h, c] of shapes) p.box(x, y, w, h, c);
}
const red = "#b8322b",
  dark = "#7c1f2a",
  light = "#e8603c",
  belly = "#f1b45c",
  web = "#8f2a3f",
  rib = "#d9573d";
export function beast(beat: number, fire: boolean) {
  return bitmap("dragon/" + beat + "/" + +fire, 60, 44, (p) => {
    const up = [10, 3, -6, 0][beat];
    const wing = (x: number, far: boolean) => {
      const shapes: Tone[] = [];
      for (let i = 0; i < 17; i++) {
        const bend = i < 9 ? i : 9 + (i - 9) * 0.4,
          y = 21 - Math.round((bend * up) / 9),
          len = Math.round((17 - i) * 0.75) + 2 + (i % 5 === 4 ? 4 : 0);
        shapes.push([x - i, y, 1, len, far ? dark : i % 5 === 4 ? rib : web]);
        shapes.push([x - i, y, 1, 2, far ? web : light]);
      }
      outlined(p, shapes);
    };
    wing(36, true);
    // Tail, body, neck and head as one silhouette.
    const s: Tone[] = [];
    for (let i = 0; i < 18; i++)
      s.push([2 + i, 27 - Math.round(Math.sin(i / 5 + beat) * 1.6), 1, 1 + (i >> 2), i % 4 ? red : light]);
    for (let i = 0; i < 22; i++) {
      const h = Math.round(Math.sin(((i + 3) / 27) * Math.PI) * 7) + 3;
      s.push([19 + i, 27 - (h >> 1), 1, h, red], [19 + i, 27 - (h >> 1), 1, 2, i % 4 ? light : "#ffcf62"], [19 + i, 27 + (h >> 1) - 2, 1, 2, belly]);
    }
    for (let i = 0; i < 9; i++) s.push([40 + i, 24 - i, 3, 5, red], [40 + i, 24 - i, 1, 1, "#ffcf62"], [42 + i, 27 - i, 1, 2, belly]);
    s.push([47, 11, 7, 6, red], [47, 11, 7, 2, light], [53, 13, 5, 3, red], [53, 16, 4, 1, belly]);
    s.push([46, 7, 1, 4, "#f3e3bd"], [48, 8, 1, 3, "#f3e3bd"]);
    s.push([24, 32, 2, 4, dark], [35, 32, 2, 4, dark], [26, 35, 2, 1, "#f3e3bd"], [37, 35, 2, 1, "#f3e3bd"]);
    outlined(p, s);
    p.box(51, 13, 2, 1, "#ffe76a");
    p.dot(57, 13, ink);
    wing(33, false);
    if (fire) for (let i = 0; i < 3; i++) p.box(57 + i, 15 + i, 2, 2, i ? "#ff8a2b" : "#ffe76a");
  });
}
export function coiled() {
  return bitmap("dragon/asleep", 44, 26, (p) => {
    p.oval(21, 18, 20, 7, "#00000055");
    // A nest of gold.
    p.oval(21, 18, 17, 5, ink);
    p.oval(21, 18, 16, 4, "#a86b1e");
    for (let i = 0; i < 26; i++) p.box(6 + ((i * 13) % 31), 15 + ((i * 5) % 6), 2, 1, i % 3 ? "#ffc93c" : "#fff2a0");
    p.oval(21, 12, 13, 7, ink);
    p.oval(21, 12, 12, 6, red);
    p.oval(20, 10, 10, 4, light);
    p.oval(22, 13, 7, 3, ink);
    p.oval(22, 13, 6, 2, dark);
    for (let i = 0; i < 6; i++) p.box(12 + i * 4, 5 + Math.abs(i - 2), 1, 2, "#ffcf62");
    p.box(27, 12, 10, 6, ink);
    p.box(28, 13, 8, 4, red);
    p.box(28, 13, 8, 1, light);
    p.box(32, 15, 2, 1, ink);
    p.box(28, 10, 1, 3, "#f3e3bd");
  });
}
const was = new WeakMap<object, { x: number; y: number; px: number; py: number; tick: number }>();
// Where a creature is between two steps of the simulation.
function glide(g: Game, a: { x: number; y: number }, time: number, pace: number, motion: boolean) {
  let m = was.get(a);
  if (!m) was.set(a, (m = { x: a.x, y: a.y, px: a.x, py: a.y, tick: g.tick }));
  if (m.x !== a.x || m.y !== a.y) {
    const jump = Math.abs(m.x - a.x) + Math.abs(m.y - a.y) > 9;
    m.px = jump ? a.x : m.x;
    m.py = jump ? a.y : m.y;
    m.x = a.x;
    m.y = a.y;
    m.tick = g.tick;
  }
  const f = motion ? Math.min(1, (time - m.tick + 0.4) / pace) : 1;
  return { x: m.px + (m.x - m.px) * f, y: m.py + (m.y - m.py) * f, left: m.x < m.px, moving: f < 1 };
}
export function drawUndead(ctx: Context, g: Game, c: Camera, time: number, motion: boolean) {
  const size = Math.min(3.3, Math.max(0.3, c.z / 9));
  for (const [k, z] of g.undead.entries()) {
    const at = glide(g, z, time, 5, motion),
      q = c.worldToScreen(at.x + 0.5, at.y + 0.5);
    if (q.x < -40 || q.y < -40 || q.x > c.w + 40 || q.y > c.h + 60) continue;
    if (c.z < 3.6) {
      ctx.fillStyle = "#c7f06a";
      ctx.fillRect(Math.round(q.x) - 1, Math.round(q.y) - 1, 3, 3);
      continue;
    }
    ctx.fillStyle = "#17243866";
    ctx.fillRect(Math.round(q.x - 4 * size), Math.round(q.y + size), Math.ceil(10 * size), Math.ceil(2 * size));
    const picture = corpse(z.race, motion && at.moving ? (Math.floor(time / 2) + k) % 2 : 0);
    ctx.save();
    if (at.left) {
      ctx.translate(Math.round(q.x) * 2, 0);
      ctx.scale(-1, 1);
    }
    stamp(ctx, picture, q.x, q.y + 2 * size, size);
    ctx.restore();
  }
}
export function drawDragons(ctx: Context, g: Game, c: Camera, time: number, motion: boolean) {
  const s = Math.max(1, Math.min(4, Math.round(c.z * 0.32)));
  for (const d of g.dragons) {
    const nest = c.worldToScreen(d.nest.x + 0.5, d.nest.y + 0.5);
    if (d.mood === 0) {
      if (nest.x < -90 || nest.y < -60 || nest.x > c.w + 90 || nest.y > c.h + 90) continue;
      stamp(ctx, coiled(), nest.x, nest.y + 6 * s, s);
      if (motion) {
        ctx.fillStyle = "#e9e2d2aa";
        for (let i = 0; i < 3; i++) {
          const f = ((time * 0.6 + i * 9) % 27) / 27;
          ctx.fillRect(Math.round(nest.x + (14 + f * 7) * s), Math.round(nest.y - (8 + f * 15) * s), Math.ceil(s * (1 + f * 2)), Math.ceil(s * (1 + f * 2)));
        }
      }
      continue;
    }
    const at = glide(g, d, time, 2, motion),
      q = c.worldToScreen(at.x + 0.5, at.y + 0.5);
    if (q.x < -160 || q.y < -120 || q.x > c.w + 160 || q.y > c.h + 200) continue;
    const high = 26 * s,
      goal = g.towns[d.goal],
      left = d.mood === 2 && goal ? goal.x < d.x : at.left;
    ctx.fillStyle = "#1a17263d";
    ctx.fillRect(Math.round(q.x - 13 * s), Math.round(q.y), 26 * s, 3 * s);
    ctx.fillRect(Math.round(q.x - 8 * s), Math.round(q.y - s), 16 * s, 5 * s);
    ctx.save();
    if (left) {
      ctx.translate(Math.round(q.x) * 2, 0);
      ctx.scale(-1, 1);
    }
    const burning = d.mood === 2;
    if (burning && motion)
      for (let i = 0; i < 34; i++) {
        const f = ((time * 1.5 + i * 7.13) % 24) / 24,
          side = Math.sin(i * 12.9) * f * 9,
          w = Math.ceil(s * (1.2 + f * 3.2));
        ctx.fillStyle = f < 0.25 ? "#fff4b8" : f < 0.5 ? "#ffc93c" : f < 0.75 ? "#ff8a2b" : "#c8342c";
        ctx.globalAlpha = f > 0.8 ? (1 - f) * 5 : 1;
        ctx.fillRect(
          Math.round(q.x + (27 + f * 20 + side * 0.5) * s),
          Math.round(q.y - high - (6 - f * 27 - side * 0.6) * s),
          w,
          w,
        );
      }
    ctx.globalAlpha = 1;
    stamp(ctx, beast(motion ? Math.floor(time / 1.6) % 4 : 1, burning), q.x, q.y - high + 22 * s, s);
    ctx.restore();
    const top = Math.round(q.y - high - 26 * s);
    ctx.fillStyle = "#1c1822";
    ctx.fillRect(Math.round(q.x - 12 * s) - 1, top - 1, 24 * s + 2, 5);
    ctx.fillStyle = "#ff5841";
    ctx.fillRect(Math.round(q.x - 12 * s), top, Math.ceil((24 * s * d.hp) / dragonLife), 3);
  }
}
