import { shake } from "./works";
import { surgeRadius, cycloneRadius } from "./registry/brushes";
import type { Game } from "./game";
import { hash } from "./math/rng";
import { water } from "./registry/materials";
import { heightAt } from "./world/rivers";
import { index, key, samplePixel, type ChunkStore } from "./world/world";

// Water moves through connected cells, one front per step. Each wave is
// bounded, even if it starts in a 100-million-cell ocean. A queue stores
// linear ids rather than object references so it can be resumed from a save.
export const bank = 27,
  floodwater = 28;
export const maxSurges = 6,
  maxWet = 4800,
  maxCyclones = 8;
export type Surge = {
  x: number;
  y: number;
  start: number;
  r: number;
  tsunami: boolean;
  depth: number;
  level: number;
  queue: number[];
  head: number;
  wet: [number, number, number][]; // cell, old material/elevation/humidity, drain time
};
export type Cyclone = {
  x: number;
  y: number;
  r: number;
  start: number;
  end: number;
  dx: number;
  dy: number;
};
const cell = (x: number, y: number) => y * 10000 + x;
const directions = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const realWater = (m: number) => water(m) && m !== floodwater;

export function nearestWater(w: ChunkStore, x: number, y: number, range = 8) {
  let best: number | undefined,
    d = range * range + 1;
  for (
    let v = Math.max(0, y - range);
    v <= Math.min(w.c.height - 1, y + range);
    v++
  )
    for (
      let u = Math.max(0, x - range);
      u <= Math.min(w.c.width - 1, x + range);
      u++
    ) {
      const q = (u - x) ** 2 + (v - y) ** 2;
      if (q < d && realWater(w.read(u, v))) {
        best = cell(u, v);
        d = q;
        if (!d) return best;
      }
    }
  return best;
}
export function surge(
  g: Game,
  x: number,
  y: number,
  radius: number,
  tsunami = false,
) {
  if (g.surges.length >= maxSurges) return false;
  const id = nearestWater(g.w, x, y);
  if (id === undefined) return false;
  x = id % 10000;
  y = Math.floor(id / 10000);
  const r = surgeRadius(radius, tsunami);
  const level = tsunami
    ? 149
    : Math.max(125, Math.min(157, heightAt(g.w, x, y) + 20));
  g.surges.push({
    x,
    y,
    r,
    level,
    tsunami,
    start: g.tick,
    queue: [id],
    head: 0,
    depth: 0,
    wet: [],
  });
  g.log({ x, y }, 3, tsunami ? "Цунами" : "Наводнение");
  return true;
}
// The live simulation and the predictive overlay use the very same front.
// Only the owner of the queue can advance it. Visiting a dry cell does not
// itself alter the terrain, which keeps the preview independent of the RNG.
function advance(
  w: ChunkStore,
  f: Surge,
  seen: Set<number>,
  inundate: (x: number, y: number, id: number, m: number, e: number) => void,
) {
  // Record only dry cells. Natural rivers, docks and bridges stay connected.
  if (f.head < f.queue.length && f.depth <= f.r) {
    const height = f.level - Math.floor((f.depth / f.r) * (f.tsunami ? 28 : 5));
    const tail = f.queue.length;
    for (; f.head < tail; f.head++) {
      const id = f.queue[f.head],
        x = id % 10000,
        y = Math.floor(id / 10000),
        m = w.read(x, y);
      if (m === bank || m === 6 || m === 7 || m === 19 || m === 23) continue;
      if (!water(m) && m !== 24) {
        const e = heightAt(w, x, y);
        if (e > height) continue;
        inundate(x, y, id, m, e);
      }
      if (f.depth === f.r) continue;
      for (const [dx, dy] of directions) {
        if (f.queue.length >= maxWet) break;
        const u = x + dx,
          v = y + dy,
          j = cell(u, v);
        if (w.inside(u, v) && !seen.has(j)) {
          seen.add(j);
          f.queue.push(j);
        }
      }
    }
    f.depth++;
  }
}
export function floodForecast(w: ChunkStore, source: Surge) {
  const f = { ...source, queue: source.queue.slice() },
    seen = new Set(f.queue),
    arrival = new Map<number, number>();
  for (const [id] of source.wet)
    if (w.read(id % 10000, Math.floor(id / 10000)) === floodwater)
      arrival.set(id, 0);
  for (let dt = 1; f.head < f.queue.length && f.depth <= f.r; dt++)
    advance(w, f, seen, (_x, _y, id) => arrival.set(id, dt));
  return arrival;
}
function flood(g: Game, f: Surge) {
  const { w, tick } = g;
  if (f.head < f.queue.length)
    advance(w, f, new Set(f.queue), (x, y, id, m, e) => {
      const a = w.chunks.get(key(x, y));
      const h = a ? a.humidity[index(x, y)] : samplePixel(w.c, x, y).h;
      const ground = m === 9 ? 10 : m === 11 ? 19 : m;
      f.wet.push([
        id,
        ground + 256 * e + 65536 * h,
        tick + (f.tsunami ? 29 : 41),
      ]);
      w.write(x, y, floodwater, e, 255, false);
    });
  let n = 0;
  for (const [id, packed, end] of f.wet) {
    if (end > tick) break;
    n++;
    const x = id % 10000,
      y = Math.floor(id / 10000);
    // A road, dam or new terrain painted by the player wins over recession.
    if (w.read(x, y) !== floodwater) continue;
    const old = packed & 255,
      e = (packed >> 8) & 255;
    const m = [8, 10, 20].includes(old) && g.laws.regrowth ? 4 : old;
    w.write(x, y, m, e, Math.max(187, packed >>> 16), false);
  }
  if (n) f.wet.splice(0, n);
  return f.head < f.queue.length || f.wet.length > 0;
}
export function cyclone(g: Game, x: number, y: number, r: number) {
  if (g.cyclones.length >= maxCyclones) return false;
  const seed = hash(x, y, g.tick + g.w.c.seed);
  const dx = seed & 1 ? 1 : -1,
    dy = ((seed >>> 4) % 3) - 1;
  g.cyclones.push({
    x,
    y,
    dx,
    dy,
    r: cycloneRadius(r),
    start: g.tick,
    end: g.tick + 66,
  });
  g.log({ x, y }, 3, "Вихрь");
  return true;
}
function steer(w: ChunkStore, c: Cyclone, tick: number) {
  if ((tick - c.start) % 2 === 0) {
    const bend = hash(c.x, c.y, tick) % 7;
    if (bend === 0) c.dy = Math.min(1, c.dy + 1);
    if (bend === 1) c.dy = Math.max(-1, c.dy - 1);
    if (!w.inside(c.x + c.dx, c.y)) c.dx *= -1;
    if (!w.inside(c.x, c.y + c.dy)) c.dy *= -1;
    c.x += c.dx;
    c.y += c.dy;
  }
}
export function windForecast(w: ChunkStore, source: Cyclone, tick: number) {
  const c = { ...source };
  const track = [];
  for (let t = tick + 1; t < c.end; t++) {
    const { x, y } = c;
    steer(w, c, t);
    if (t === tick + 1 || c.x !== x || c.y !== y)
      track.push({ x: c.x, y: c.y, dt: t - tick });
  }
  return track;
}
function spin(g: Game, c: Cyclone) {
  const { tick, w, p } = g;
  if (tick >= c.end) return false;
  steer(w, c, tick);
  const { x, y, r } = c;
  p.near(x, y, r, (i) => {
    if ((i + tick) % 3) return;
    const u = p.x[i] + Math.sign(y - p.y[i]),
      v = p.y[i] + Math.sign(p.x[i] - x);
    if (g.walk(u, v)) p.move(i, u, v);
    p.hp[i] = Math.max(1, p.hp[i] - 7);
  });
  if (tick % 3 === 0) {
    for (const t of g.towns) {
      if (Math.abs(x - t.x) > r + 25 || Math.abs(y - t.y) > r + 25) continue;
      for (const b of t.houses)
        if ((x - b.x) ** 2 + (y - b.y) ** 2 < r * r)
          b.hp = Math.max(0, b.hp - 16);
      if (tick % 12 === 0) shake(t, x, y, r, 1);
    }
    for (let j = 0; j < r * 4; j++) {
      const seed = hash(j, x + y, tick),
        u = x + (seed % (2 * r + 1)) - r,
        v = y + ((seed >>> 8) % (2 * r + 1)) - r;
      if ((u - x) ** 2 + (v - y) ** 2 > r * r) continue;
      const m = w.read(u, v);
      if (m === 5 || m === 15 || m === 20 || m === 25)
        w.write(u, v, 8, heightAt(w, u, v), undefined, false);
    }
  }
  return true;
}
export function weatherEvents(g: Game) {
  if (g.surges.length) g.surges = g.surges.filter((f) => flood(g, f));
  if (g.cyclones.length) g.cyclones = g.cyclones.filter((c) => spin(g, c));
}
