import type { Game, Trip } from "./game";
import { gene } from "./registry/genes";
import { hash } from "./math/rng";
import { index, key, type Chunk } from "./world/world";

// Two places with a life of their own: the bog, where low ground stays soaked
// beside a river, and the jungle, which closes its gaps and always bears fruit.
const bog = 22;
export const swamp = (h: number, e: number) => h >= 215 && e <= 126;
// Open fresh water has to be three steps away at most. However long it rains,
// the bog stays a fringe of the river and never walks across the map.
function seeping(g: Game, x: number, y: number) {
  for (let d = 1; d <= 3; d++)
    if (g.w.read(x + d, y) === 21 || g.w.read(x - d, y) === 21 || g.w.read(x, y + d) === 21 || g.w.read(x, y - d) === 21) return true;
  return false;
}
const claimed = (g: Game, x: number, y: number) => g.borders.has((y >> 3) * 2048 + (x >> 3));
function tend(g: Game, a: Chunk, x: number, y: number, r: number) {
  const { w } = g,
    i = index(x, y),
    m = a.material[i],
    h = a.humidity[i],
    e = a.elevation[i];
  if (m === bog) {
    if (h < 88 && !seeping(g, x, y)) w.write(x, y, 4, e, h, false);
    return;
  }
  // People drain and clear the land they have settled.
  if (claimed(g, x, y)) return;
  if (m === 4 || m === 25 || m === 8) {
    if (swamp(h, e) && r % 4 === 0 && seeping(g, x, y)) {
      w.write(x, y, bog, e, h, false);
      return;
    }
  }
  if (a.biome[i] !== 7) return;
  if (m === 4 || m === 25) {
    // A gap in the canopy closes from its edges.
    for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
      if (w.read(x + u, y + v) === 5) {
        if (r % 3 === 0) w.write(x, y, 15, e, h, false);
        return;
      }
  } else if (m === 5 && r % 6 === 0) {
    for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) if (w.read(x + u, y + v) === 14) return;
    w.write(x, y, 14, e, h, false);
  }
}
export function groves(g: Game) {
  const { w, tick } = g;
  if (tick % 2 || !g.laws.regrowth) return;
  let n = 0;
  const batch: Chunk[] = [];
  for (const id of w.active) {
    if (++n > 6) break;
    const a = w.chunks.get(id);
    if (a) batch.push(a);
  }
  for (const a of batch)
    for (let q = 0; q < 32; q++) {
      const r = hash(tick, q, a.x + a.y * 7 + w.c.seed);
      tend(g, a, a.x + (r % a.width), a.y + ((r >>> 9) % a.height), r >>> 18);
    }
}
// Feet sink in: whoever walks through a bog makes every other step.
export const mired = (g: Game, i: number, m: number) =>
  m === bog && !(g.p.gene[i] & (gene.gills | gene.swift)) && (((g.tick >> 2) + i) & 1) === 0;
export const stuckCart = (g: Game, a: Trip) =>
  !a.mode && !a.seaLeg && a.route.length > 0 && Math.floor(g.tick / 3) % 2 === 0 && g.w.read(a.x, a.y) === bog && !a.kind.includes("Флот");
// Fruit hangs low in the jungle, so fields and gatherers there bring more.
export const lush = (g: Game, x: number, y: number) => {
  const a = g.w.chunks.get(key(x, y));
  return a?.biome[index(x, y)] === 7 ? 2 : 0;
};
