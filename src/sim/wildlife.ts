import type { Beast } from "./nature";
import type { Game } from "./game";
import { materials, water } from "./registry/materials";
import { hash } from "./math/rng";
import { index, key, samplePixel } from "./world/world";

export function habitat(g: Game, kind: string, x: number, y: number) {
  if (!g.w.inside(x, y)) return false;
  const m = g.w.read(x, y);
  return (
    kind === "Птица" ||
    kind === "Пчёлы" ||
    (kind === "Стая рыб"
      ? water(m)
      : materials[m].walk || (kind === "Утка" && water(m)))
  );
}
const grazer = (a: Beast) =>
  a.kind === "Олень" || a.kind === "Заяц" || a.kind === "Овца";
const hunter = (a: Beast) => a.kind === "Волк" || a.kind === "Медведь";
const cell = (x: number, y: number) => (y >> 5) * 512 + (x >> 5);
export function roam(g: Game) {
  const { animals, w, r, tick } = g;
  if (!animals.length || tick % 4) return;
  const groups = new Map<number, Beast[]>();
  for (const a of animals) {
    const key = cell(a.x, a.y);
    let list = groups.get(key);
    if (!list) groups.set(key, (list = []));
    list.push(a);
  }
  const births: Beast[] = [];
  for (const a of animals) {
    if (a.food <= 0) continue;
    if (a.kind === "Медведь" && g.laws.seasons && tick % 160 >= 120) continue;
    let dx = Math.floor(r.next() * 3) - 1,
      dy = Math.floor(r.next() * 3) - 1;
    const m = w.read(a.x, a.y),
      predator = hunter(a),
      prey = grazer(a);
    if ((m === 9 || m === 11) && !["Птица", "Пчёлы"].includes(a.kind)) {
      a.food -= 75;
      if (a.food <= 0) continue;
    }
    if (g.laws.foodChain && (prey || predator)) {
      let target: Beast | undefined,
        range = predator ? 18 * 18 : 7 * 7;
      for (let y = (a.y - 18) >> 5; y <= (a.y + 18) >> 5; y++)
        for (let x = (a.x - 18) >> 5; x <= (a.x + 18) >> 5; x++) {
          const list = groups.get(y * 512 + x);
          if (!list) continue;
          for (const b of list) {
            if (b.food <= 0 || !(predator ? grazer(b) : hunter(b))) continue;
            const d = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
            if (d < range) {
              target = b;
              range = d;
            }
          }
        }
      if (target) {
        dx = Math.sign(target.x - a.x) * (predator ? 1 : -1);
        dy = Math.sign(target.y - a.y) * (predator ? 1 : -1);
        if (range <= 2 && predator && a.food < 220) {
          target.food = 0;
          a.food = Math.min(320, a.food + 115);
        }
      }
      if (predator) a.food--;
      if (prey && (m === 4 || m === 25 || m === 14)) {
        a.food = Math.min(250, a.food + 3);
        if (g.laws.regrowth && r.next() < 0.008)
          w.write(a.x, a.y, 8, undefined, undefined, false);
        if (
          a.food > 180 &&
          g.laws.births &&
          r.next() < (a.kind === "Заяц" ? 0.006 : 0.0016) &&
          animals.length + births.length < 400
        ) {
          births.push({ ...a, food: 120 });
          a.food -= 60;
        }
      } else if (prey) a.food--;
      if (a.kind === "Медведь" && m === 14) {
        a.food = Math.min(320, a.food + 60);
        w.write(a.x, a.y, 15, undefined, undefined, false);
      }
    }
    if (
      a.kind === "Пчёлы" &&
      m === 4 &&
      g.laws.regrowth &&
      hash(a.x, a.y, tick) % 8 === 0
    )
      w.write(a.x, a.y, 25, undefined, 184, false);
    // Fish follow the water. A receding tide can leave them stranded.
    if (a.kind === "Стая рыб" && !water(m)) a.food -= 20;
    const u = a.x + dx,
      v = a.y + dy;
    if (habitat(g, a.kind, u, v)) {
      a.x = u;
      a.y = v;
    } else if (habitat(g, a.kind, a.x, v)) a.y = v;
    else if (habitat(g, a.kind, u, a.y)) a.x = u;
  }
  g.animals = animals.filter((a) => a.food > 0).concat(births);
}
export function fieldBonus(g: Game, x: number, y: number) {
  const a = g.w.chunks.get(key(x, y)),
    wet = a?.humidity[index(x, y)] ?? samplePixel(g.w.c, x, y).h;
  let value = 0;
  if (wet > 150) value++;
  if (g.laws.foodChain)
    for (const b of g.animals) {
      if (Math.abs(b.x - x) > 7 || Math.abs(b.y - y) > 7) continue;
      if (b.kind === "Пчёлы" || b.kind === "Овца") value += 2;
      if (value >= 4) break;
    }
  return value;
}
