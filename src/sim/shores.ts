import type { Game } from "./game";
import { hash } from "./math/rng";
import { materials } from "./registry/materials";
import { index, key, type ChunkStore } from "./world/world";

// Where the player brings soft ground and the sea together, the last step of
// land turns into a real beach. Rivers keep their green banks.
const soft = [4, 5, 8, 14, 15, 20, 25, 29, 31];
const salty = (m: number) => m < 3;
const ground = ["Луг", "Лес", "Земля", "Ягоды", "Саженец", "Сухостой", "Разнотравье", "Грибница", "Саванна"];
const sculpt = ["Выше", "Ниже", "Сгладить", "Глубина", "Море", "Лагуна", "Озеленить", "Плодородие"];
export const makesShore = (tool: string) => ground.includes(tool) || sculpt.includes(tool);
// Cells laid here carry this pair of numbers. The next stamp of the same stroke
// can tell them from sand that was there before and give the turf back.
const mark = { e: 103, h: 97 };
function wet(w: ChunkStore, x: number, y: number) {
  // All eight neighbours count, so a diagonal stair leaves no gap.
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++)
      if ((i || j) && w.inside(x + i, y + j) && salty(w.read(x + i, y + j))) return true;
  return false;
}
const close = (w: ChunkStore, x: number, y: number) =>
  [[0, 2], [2, 0], [0, -2], [-2, 0]].some(([a, b]) => w.inside(x + a, y + b) && salty(w.read(x + a, y + b)));
export function shore(g: Game, tool: string, x: number, y: number, r: number, square = false) {
  // A single pixel stays exactly what the player asked for.
  if (r < 2 || !makesShore(tool)) return 0;
  const w = g.w,
    homes = new Set<number>();
  for (const t of g.towns)
    if (t.pop && Math.abs(t.x - x) < r + 60 && Math.abs(t.y - y) < r + 60) {
      homes.add(t.y * 10000 + t.x);
      for (const b of t.houses) homes.add(b.y * 10000 + b.x);
    }
  const turf = materials.findIndex((m) => m.name === tool),
    rim = ground.includes(tool) || turf >= 0;
  const sand: number[] = [],
    inland: number[] = [];
  for (let v = Math.max(0, y - r - 2); v <= Math.min(w.c.height - 1, y + r + 2); v++)
    for (let u = Math.max(0, x - r - 2); u <= Math.min(w.c.width - 1, x + r + 2); u++) {
      const d = square ? Math.max(Math.abs(u - x), Math.abs(v - y)) : Math.hypot(u - x, v - y);
      // Inside a freshly painted patch everything is the same material.
      if (d > r + 2.5 || (rim && d < r - 2.5)) continue;
      const m = w.read(u, v);
      if (m === 3) {
        const a = w.chunks.get(key(u, v)),
          i = index(u, v);
        if (a && a.elevation[i] === mark.e && a.humidity[i] === mark.h && !wet(w, u, v)) inland.push(u, v);
      } else if (soft.includes(m) && !homes.has(v * 10000 + u)) {
        if (wet(w, u, v)) sand.push(u, v);
        else if (hash(u, v, w.c.seed + 61) % 5 < 2 && close(w, u, v)) sand.push(u, v);
      }
    }
  for (let i = 0; i < inland.length; i += 2) {
    const u = inland[i],
      v = inland[i + 1];
    // The ragged second row may still lean on the first one.
    if (!close(w, u, v)) w.write(u, v, soft.includes(turf) ? turf : 4, undefined, 130);
  }
  for (let i = 0; i < sand.length; i += 2) w.write(sand[i], sand[i + 1], 3, mark.e, mark.h);
  return sand.length / 2;
}
