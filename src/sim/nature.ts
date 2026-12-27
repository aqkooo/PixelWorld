import { weather } from "./registry/fleet";
import { ChunkStore, index } from "./world/world";
import { materials, water } from "./registry/materials";
import { Random } from "./math/rng";
export type Point = { x: number; y: number };
export type Beast = Point & { kind: string; food: number };
export function nature(
  w: ChunkStore,
  r: Random,
  tick: number,
  animals: Beast[],
  effect: (x: number, y: number, id: number) => void,
) {
  const season = weather[tick % 800 < 65 ? 0 : tick % 800 > 730 ? 2 : 1],
    rain = season === "Дождь",
    wind = Math.floor(tick / 400) % 2 ? 1 : -1;
  let budget = Math.min(300, w.fires.size);
  for (const id of w.fires) {
    if (!budget--) break;
    const x = id % 10000,
      y = Math.floor(id / 10000),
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
      else if (materials[b].burn && r.next() > wet / 310)
        w.write(u, v, 9, undefined, undefined, false);
    } else if (water(b) || r.next() < 0.05) {
      w.write(x, y, 19, undefined, undefined, false);
      effect(x, y, 1);
    } else if (materials[b].walk && b !== 19 && r.next() < 0.12)
      w.write(u, v, 11, undefined, undefined, false);
  }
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
                : m === 4 && (h < 60 || (season === "Засуха" && h < 105))
                  ? 20
                  : m === 20 && rain
                    ? 4
                    : m;
      if (next !== m) w.write(x, y, next, undefined, rain ? 200 : h, false);
    }
  }
  if (tick % 4) return;
  for (const a of animals) {
    let dx = Math.floor(r.next() * 3) - 1,
      dy = Math.floor(r.next() * 3) - 1;
    if (a.kind === "Волк") {
      a.food--;
      const prey = animals.find(
        (b) =>
          b.kind === "Олень" &&
          b.food > 0 &&
          Math.hypot(a.x - b.x, a.y - b.y) < 18,
      );
      if (prey) {
        dx = Math.sign(prey.x - a.x);
        dy = Math.sign(prey.y - a.y);
        if (Math.hypot(prey.x - a.x, prey.y - a.y) < 2) {
          prey.food = 0;
          a.food += 100;
        }
      }
    }
    const x = a.x + dx,
      y = a.y + dy,
      m = w.read(x, y);
    if (
      w.inside(x, y) &&
      (a.kind === "Птица" ||
        (a.kind === "Стая рыб" ? water(m) : materials[m].walk))
    ) {
      a.x = x;
      a.y = y;
    }
    if (
      a.kind === "Олень" &&
      m === 4 &&
      r.next() < 0.002 &&
      animals.length < 400
    )
      animals.push({ ...a });
  }
  for (let i = animals.length - 1; i >= 0; i--)
    if (animals[i].food <= 0) animals.splice(i, 1);
}
