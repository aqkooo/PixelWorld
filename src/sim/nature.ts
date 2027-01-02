import type { Game } from "./game";
import { climate } from "./climate";
import { index } from "./world/world";
import { materials, water } from "./registry/materials";
import { roam } from "./wildlife";
import { groves } from "./groves";
export type Point = { x: number; y: number };
export type Beast = Point & {
  kind: string;
  food: number;
  rest?: number; // a bird sits here until this tick
  to?: Point; // where a flying bird is going to land
};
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
  groves(g);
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
              : m === 29
                ? h < 88 ? 4 : m
              : m === 31
                ? h > 205 ? 4 : m
              : (m === 4 || m === 8 || m === 20) && n === 29 && h > 150 && r.next() < 0.2
                ? 29
              : m === 4 && n === 31 && h < 96 && r.next() < 0.2
                ? 31
              : m === 4 && n === 5 && h > 90
                ? 15
                : m === 4 && (h < 60 || (sky === 2 && h < 105))
                  ? 20
                  : m === 20 && rain
                    ? 4
                    : m;
      const e = a.elevation[index(x, y)];
      // Heavy rain carries bare soil down a steep slope. Rock stays.
      if ((sky === 4 || sky === 1) && (m === 4 || m === 8 || m === 3) && r.next() < 0.35) {
        const u = x + (r.next() < 0.5 ? 1 : -1),
          v = y + (r.next() < 0.5 ? 1 : -1),
          low = w.inside(u, v) ? w.chunks.get((v >> 8) * 40 + (u >> 8)) : undefined;
        if (low && e - low.elevation[index(u, v)] > 9 && e > 112) {
          w.write(x, y, m === 4 && r.next() < 0.3 ? 8 : m, e - 2, h, false);
          continue;
        }
      }
      // In an age of ice shallow water freezes, and it thaws once that is over.
      if (w.age === 2 && (m === 2 || m === 21) && climate(w, tick, laws, g.fronts, x, y).degrees < 0) {
        w.write(x, y, 23, e, h, false);
        continue;
      }
      if (m === 23 && w.age !== 2 && climate(w, tick, laws, g.fronts, x, y).degrees > 3) {
        w.write(x, y, e >= 100 ? 21 : 2, e, 240, false);
        continue;
      }
      if (next !== m)
        w.write(x, y, next, a.elevation[index(x, y)], rain ? 200 : h, false);
    }
  }
}
