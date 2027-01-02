import type { Game } from "./game";
import type { Point } from "./nature";
import { water } from "./registry/materials";
import { index, key } from "./world/world";

// A small mound marks where somebody died. The land takes back what it gave:
// after a while flowers grow there and the mound is gone.
export type Trace = Point & { kind: 0 | 1; start: number }; // an animal or a person
export const maxTraces = 160,
  sprout = 70,
  bloom = 150;
export function bury(g: Game, x: number, y: number, kind: 0 | 1) {
  const m = g.w.read(x, y);
  if (!g.w.inside(x, y) || water(m) || m === 9 || m === 11 || m === 17 || m === 23 || m === 24) return;
  const { traces } = g.land;
  if (traces.length >= maxTraces) feed(g, traces.shift()!);
  traces.push({ x, y, kind, start: g.tick });
}
function feed(g: Game, { x, y }: Trace) {
  const m = g.w.read(x, y);
  if (!g.laws.regrowth || ![4, 8, 10, 20, 31].includes(m)) return;
  const a = g.w.chunks.get(key(x, y)) ?? g.w.getOrCreateChunk(x >> 8, y >> 8),
    n = index(x, y);
  g.w.write(x, y, 25, a.elevation[n], Math.max(180, a.humidity[n]), false);
}
export function decay(g: Game) {
  if (g.tick % 10) return;
  const { traces } = g.land;
  while (traces.length && g.tick - traces[0].start >= bloom) feed(g, traces.shift()!);
}
