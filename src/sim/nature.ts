import type { Game } from "./game";
import { climate } from "./climate";
import { index } from "./world/world";
import { materials, water } from "./registry/materials";
import { roam } from "./wildlife";
export type Point = { x: number; y: number };
export type Beast = Point & { kind: string; food: number };
export function nature(g: Game) {
  const { w, r, tick, fx: effect, laws } = g;
  if (g.fronts.length) g.fronts = g.fronts.filter((f) => f.end > tick);
  let budget = Math.min(300, w.fires.size);
  for (const id of w.fires) {
    if (!budget--) break;
    const x = id % 10000,
      y = Math.floor(id / 10000),
      { sky, wind } = climate(w, tick, laws, g.fronts, x, y),
      rain = sky === 1 || sky === 3 || sky === 4,
      m = w.read(x, y),
      u = x + (r.next() < 0.55 ? wind : Math.floor(r.next() * 3) - 1),
      v = y + Math.floor(r.next() * 3) - 1,
      b = w.read(u, v);
    w.fires.delete(id);
    w.fires.add(id);
    if (m === 9) {
      const wet = w.chunks.get((y >> 8) * 40 + (x >> 8))!.humidity[index(x, y)];
      if (rain || r.next() < 0.15)
        w.write(x, y, 10, undefined, undefined, false);
      else if (laws.wildfire && materials[b].burn && r.next() > wet / 310)
        w.write(u, v, 9, undefined, undefined, false);
    } else if (water(b) || r.next() < 0.05) {
      w.write(x, y, 19, undefined, undefined, false);
      effect(x, y, 1);
    } else if (materials[b].walk && b !== 19 && r.next() < 0.12)
      w.write(u, v, 11, undefined, undefined, false);
  }
  roam(g);
  if (!laws.regrowth) return;
  budget = Math.min(12, w.active.size);
  for (const id of w.active) {
    if (!budget--) break;
    w.active.delete(id);
    w.active.add(id);
    const a = w.chunks.get(id);
    if (!a) continue;
    for (let q = 0; q < 14; q++) {
      const x = a.x + Math.floor(r.next() * a.width),
        y = a.y + Math.floor(r.next() * a.height),
        m = w.read(x, y),
        n = w.read(x + 1, y),
        sky = climate(w, tick, laws, g.fronts, x, y).sky,
        rain = sky === 1 || sky === 3 || sky === 4,
        h = a.humidity[index(x, y)];
      const next =
        m === 10
          ? 8
          : m === 8 && (rain || water(n) || h > 128)
            ? 4
            : m === 15
              ? 5
              : m === 4 && n === 5 && h > 90
                ? 15
                : m === 4 && (h < 60 || (sky === 2 && h < 105))
                  ? 20
                  : m === 20 && rain
                    ? 4
                    : m;
      if (next !== m)
        w.write(x, y, next, a.elevation[index(x, y)], rain ? 200 : h, false);
    }
  }
}
