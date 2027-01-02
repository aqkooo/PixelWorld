import type { Game, Trip } from "./game";
import { climate, raining } from "./climate";
import { hash } from "./math/rng";
import { water } from "./registry/materials";
import { index, samplePixel, type Chunk, type ChunkStore } from "./world/world";
import { ground } from "./land";

// Snow and frost are kept by blocks of 16 × 16 cells in the lived-in parts of
// the world. Snow is only a depth. Ice is real ground: shallow water turns to
// ice from the bank outwards once the frost has lasted, and back in a thaw.
export const maxSnow = 100,
  maxSnowy = 40000,
  maxIce = 600,
  maxFrozen = 320;
export const blockAt = (x: number, y: number) => (y >> 4) * 1024 + (x >> 4);
export const snowAt = (g: Game, x: number, y: number) => g.land.snow[blockAt(x, y)] ?? 0;
// Degree days until the bank, the strip behind it and the rest are frozen. A
// thaw has to undo more than that, so a day around zero changes nothing.
const freezes = [120, 260, 450],
  thaws = [50, 130, 250];
// Ice made by the weather remembers in its moisture what lies under it.
const overRiver = 236,
  overSea = 232;
export const natural = (m: number, h: number) => m === 23 && (h === overRiver || h === overSea);

// Distance to the bank: 1 beside it, 2 behind that, 3 open water.
function offshore(w: ChunkStore, x: number, y: number) {
  const land = (u: number, v: number) => {
    const m = w.read(u, v);
    return w.inside(u, v) && !water(m) && m !== 23;
  };
  if (land(x + 1, y) || land(x - 1, y) || land(x, y + 1) || land(x, y - 1)) return 1;
  return land(x + 2, y) || land(x - 2, y) || land(x, y + 2) || land(x, y - 2) ||
    land(x + 1, y + 1) || land(x - 1, y - 1) || land(x + 1, y - 1) || land(x - 1, y + 1) ? 2 : 3;
}
const shallow = (m: number) => m === 2 || m === 21;
const need = (w: ChunkStore, x: number, y: number) => {
  const d = offshore(w, x, y);
  // A ragged edge: some cells lag one stage behind.
  return d < 3 && hash(x, y, 53) % 5 === 0 ? d + 1 : d;
};
function busy(g: Game, x0: number, y0: number) {
  const taken = new Set<number>();
  for (const a of g.trips) if (a.x >> 4 === x0 >> 4 && a.y >> 4 === y0 >> 4) taken.add(a.y * 10000 + a.x);
  for (const a of g.animals) if (a.x >> 4 === x0 >> 4 && a.y >> 4 === y0 >> 4) taken.add(a.y * 10000 + a.x);
  return taken;
}
// Frozen cells of the block according to the stage. Says whether it has water.
function freeze(g: Game, a: Chunk, x0: number, y0: number, stage: number) {
  const { w } = g,
    todo: number[] = [];
  let wet = false;
  for (let y = y0; y < y0 + 16; y++)
    for (let x = x0; x < x0 + 16; x++) {
      const m = a.material[index(x, y)];
      if (x - a.x >= a.width || y - a.y >= a.height) continue;
      if (m === 23 && natural(m, a.humidity[index(x, y)])) wet = true;
      if (!shallow(m)) continue;
      wet = true;
      if (need(w, x, y) <= stage) todo.push(x, y);
    }
  if (!todo.length) return wet;
  const taken = busy(g, x0, y0);
  for (let i = 0; i < todo.length; i += 2) {
    const x = todo[i],
      y = todo[i + 1],
      n = index(x, y);
    if (taken.has(y * 10000 + x)) continue;
    w.write(x, y, 23, a.elevation[n], a.material[n] === 21 ? overRiver : overSea, false);
  }
  g.fx(todo[0], todo[1], 14);
  for (const t of g.towns)
    if (t.pop && t.port && t.port.x >> 4 === x0 >> 4 && t.port.y >> 4 === y0 >> 4 && w.read(t.port.x, t.port.y) === 23) {
      const k = ground(t);
      if (k.ice === undefined) g.log(t.port, 18, "Гавань замёрзла · " + t.name);
      k.ice = g.tick;
    }
  return true;
}
// Gives a cell its water back. A cell that is again just what the world was
// made with needs no record, so winters do not fill the save file.
function melt(w: ChunkStore, a: Chunk, x: number, y: number) {
  const n = index(x, y),
    m = a.humidity[n] === overRiver ? 21 : 2,
    e = a.elevation[n],
    p = samplePixel(w.c, x, y),
    same = p.m === m && p.e === e;
  w.write(x, y, m, e, same ? p.h : 245, false);
  if (same) w.changes.delete(y * 10000 + x);
}
function thaw(g: Game, a: Chunk, x0: number, y0: number, stage: number) {
  const { w, p } = g;
  let first = true,
    left = false;
  // Whoever still stands out there turns for home while the ice holds.
  p.near(x0 + 8, y0 + 8, 13, (i) => {
    const t = g.towns[p.town[i]];
    if (w.read(p.x[i], p.y[i]) !== 23 || i === g.avatar?.slot) return;
    p.targetX[i] = t.x;
    p.targetY[i] = t.y;
  });
  let taken: Set<number> | undefined;
  for (let y = y0; y < y0 + 16; y++)
    for (let x = x0; x < x0 + 16; x++) {
      const n = index(x, y);
      if (!natural(a.material[n], a.humidity[n])) continue;
      if (need(w, x, y) <= stage) {
        left = true;
        continue;
      }
      if (!taken) {
        taken = busy(g, x0, y0);
        p.near(x0 + 8, y0 + 8, 13, (i) => taken!.add(p.y[i] * 10000 + p.x[i]));
      }
      if (taken.has(y * 10000 + x)) {
        left = true;
        continue;
      }
      melt(w, a, x, y);
      if (first) g.fx(x, y, 14);
      first = false;
    }
  return left;
}
// A chunk nobody lives near has no winter of its own. The ice thins out
// towards it instead of ending in a straight line.
function reach(w: ChunkStore, x0: number, y0: number) {
  let far = 9;
  for (const [u, v] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    const x = (x0 >> 8) + u,
      y = (y0 >> 8) + v;
    if (x < 0 || y < 0 || x * 256 >= w.c.width || y * 256 >= w.c.height || w.active.has(y * 40 + x)) continue;
    far = Math.min(far, u < 0 || v < 0 ? ((u ? x0 : y0) & 255) >> 4 : 15 - (((u ? x0 : y0) & 255) >> 4));
  }
  return far > 3 ? maxIce : [100, 200, 300, 440][far];
}
const level = (marks: number[], f: number) => marks.reduce((n, a) => n + +(f >= a), 0);
type Count = { snow: number; frost: number };
// How many records there are. Counted once after loading, then kept up to date.
const counts = new WeakMap<object, Count>();
function tally(g: Game) {
  let c = counts.get(g.land);
  if (!c) counts.set(g.land, (c = { snow: Object.keys(g.land.snow).length, frost: Object.keys(g.land.frost).length }));
  return c;
}
function put(g: Game, kind: "snow" | "frost", k: number, old: number, next: number, max: number) {
  const book = g.land[kind],
    c = tally(g);
  if (next <= 0) {
    if (old > 0) {
      delete book[k];
      c[kind]--;
    }
  } else if (old > 0) book[k] = next;
  else if (c[kind] < max) {
    book[k] = next;
    c[kind]++;
  } else return false;
  return true;
}
function visit(g: Game, a: Chunk, x0: number, y0: number, dt: number, trodden: Set<number>) {
  const m = a.material,
    n = index(x0, y0);
  const x1 = Math.min(x0 + 8, a.x + a.width - 1),
    y1 = Math.min(y0 + 8, a.y + a.height - 1);
  const k = blockAt(x0, y0);
  // Nothing happens far out at sea.
  let open = true;
  for (let j = 2; j < 16 && open; j += 4)
    for (let i = 2; i < 16; i += 4) if (m[n + j * 256 + i] > 1 && m[n + j * 256 + i] !== 18) open = false;
  const snow = g.land.snow[k] ?? 0,
    frost = g.land.frost[k] ?? 0;
  if (open && !snow && !frost) return;
  const { sky, degrees } = climate(g.w, g.tick, g.laws, g.fronts, x1, y1);
  let s = snow;
  if (sky === 3) s += dt * 1.8;
  // Hard frost leaves a thin white rime even without a cloud.
  else if (degrees < -3 && s < 16) s = Math.min(16, s + dt * 0.25);
  if (degrees >= 2) s -= dt * (0.5 + degrees * 0.2 + (raining(sky) ? 1.5 : 0));
  s = Math.max(0, Math.min(trodden.has(k) ? 52 : maxSnow, s));
  if (s !== snow) put(g, "snow", k, snow, open ? 0 : Math.round(s * 10) / 10, maxSnowy);
  if (degrees <= -1) {
    const f = Math.round(Math.min(maxIce, Math.max(frost, reach(g.w, x0, y0)), frost - degrees * dt));
    if (f === frost || !put(g, "frost", k, frost, f, maxFrozen)) return;
    const now = level(freezes, f);
    // Most blocks have no shallows at all. They forget the frost again.
    if (now > level(freezes, frost) && !freeze(g, a, x0, y0, now)) put(g, "frost", k, f, 0, maxFrozen);
  } else if (degrees >= 2 && frost) {
    let f = Math.max(0, Math.round(frost - degrees * dt * 1.6));
    const now = level(thaws, f);
    if ((now < level(thaws, frost) || f < thaws[0]) && thaw(g, a, x0, y0, now) && !f) f = 1;
    put(g, "frost", k, frost, f, maxFrozen);
  }
}
// One row of blocks of every chunk per step, so a full round takes 16 steps.
// More chunks than the budget take turns and catch up with longer strides.
export function winter(g: Game) {
  const { w, tick } = g,
    turns = Math.ceil(w.active.size / 12);
  if (!turns) return;
  const row = Math.floor(tick / turns) % 16;
  const trodden = new Set<number>();
  for (const t of g.towns)
    if (t.pop) for (const [u, v] of [[0, 0], [-7, 0], [7, 0], [0, -7], [0, 7]]) trodden.add(blockAt(t.x + u, t.y + v));
  for (const id of w.active) {
    if (id % turns !== tick % turns) continue;
    const a = w.chunks.get(id);
    if (!a || row * 16 >= a.height) continue;
    for (let x = 0; x < a.width; x += 16) visit(g, a, a.x + x, a.y + row * 16, 16 * turns, trodden);
  }
}
// A vessel caught in the ice waits for the thaw. After a long winter the crew
// leaves it and walks home.
export const patience = 110;
export function moored(a: Trip) {
  a.stuck = (a.stuck ?? 0) + 1;
  return a.stuck <= patience;
}
