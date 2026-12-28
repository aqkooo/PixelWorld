import type { Game } from "./game";
import { threats, threatened } from "./forecast";

// Build a shared reverse path from dry land to exposed homes. A resident
// can take just one step per tick, even if many flows overlap. The search
// cannot expand beyond the union of the bounded flood queues.
export function escapePlan(g: Game) {
  const risks = threats(g);
  const cells = new Set<number>();
  for (const a of risks)
    if (a.flood) for (const id of a.flood.keys()) cells.add(id);
  const next = new Map<number, number>(),
    queue: number[] = [];
  const offsets = [-10000, -1, 1, 10000];
  for (const id of cells) {
    const x = id % 10000;
    for (const delta of offsets) {
      const to = id + delta,
        u = to % 10000,
        v = Math.floor(to / 10000);
      if (
        Math.abs(x - u) > 1 ||
        !g.w.inside(u, v) ||
        cells.has(to) ||
        !g.walk(u, v) ||
        threatened(risks, { x: u, y: v })
      )
        continue;
      next.set(id, to);
      queue.push(id);
      break;
    }
  }
  for (let head = 0; head < queue.length; head++) {
    const to = queue[head],
      x = to % 10000;
    if (!g.walk(x, Math.floor(to / 10000))) continue;
    for (const delta of offsets) {
      const id = to + delta;
      if (!cells.has(id) || next.has(id) || Math.abs((id % 10000) - x) > 1)
        continue;
      next.set(id, to);
      queue.push(id);
    }
  }
  return next;
}
