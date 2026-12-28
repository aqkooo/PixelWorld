import type { Point } from "../nature";
import { water, materials } from "../registry/materials";
import type { ChunkStore } from "./world";
import { route } from "./path";

// Routes are consumed from the end. A ship must remain on navigable water
// from the embarkation index down to the disembarkation index, inclusive.
export type SeaLeg = [number, number];
export type Journey = { path: Point[]; seaLeg?: SeaLeg };
const cell = (x: number, y: number) => y * 10000 + x;
const point = (id: number) => ({ x: id % 10000, y: Math.floor(id / 10000) });
const sides = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
] as const;
// A bridge has both a road deck and a channel. A temporary flood is never
// a navigable shortcut and a levee ends a channel.
export const navigable = (m: number) => (water(m) && m !== 28) || m === 24;
export function openCorner(
  w: ChunkStore,
  x: number,
  y: number,
  u: number,
  v: number,
) {
  return (
    u === x || y === v || navigable(w.read(x, v)) || navigable(w.read(u, y))
  );
}

// A small best-first search follows coastlines. Never allocate a grid the
// size of the planet. The bound applies per departure, including dead ends.
type Node = { id: number; score: number; steps: number };
function push(heap: Node[], item: Node) {
  let i = heap.length;
  while (i) {
    const parent = (i - 1) >> 1;
    if (heap[parent].score <= item.score) break;
    heap[i] = heap[parent];
    i = parent;
  }
  heap[i] = item;
}
function pop(heap: Node[]) {
  const first = heap[0],
    last = heap.pop()!;
  if (heap.length) {
    let i = 0;
    while (2 * i + 1 < heap.length) {
      let k = 2 * i + 1;
      if (k + 1 < heap.length && heap[k + 1].score < heap[k].score) k++;
      if (heap[k].score >= last.score) break;
      heap[i] = heap[k];
      i = k;
    }
    heap[i] = last;
  }
  return first;
}
const directions = [...sides, [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
export function channel(w: ChunkStore, from: Point, to: Point, budget = 5400) {
  const pass = (x: number, y: number) =>
    w.inside(x, y) && navigable(w.read(x, y));
  return detour(from, to, pass, budget);
}
// A directed, bounded search for both sea lanes and emergency overland
// detours. Callers supply which terrain and predicted threats are passable.
export function detour(
  from: Point,
  to: Point,
  pass: (x: number, y: number) => boolean,
  budget: number,
) {
  const origin = cell(from.x, from.y),
    goal = cell(to.x, to.y);
  if (!pass(from.x, from.y) || !pass(to.x, to.y)) return [];
  const seen = new Map([[origin, -1]]);
  const heap: Node[] = [{ id: origin, score: 0, steps: 0 }];
  while (heap.length && budget-- > 0) {
    const { id, steps } = pop(heap);
    if (id === goal) {
      const path: Point[] = [];
      for (let k = id; k >= 0; k = seen.get(k)!) path.push(point(k));
      return path;
    }
    const x = id % 10000,
      y = Math.floor(id / 10000);
    for (const [dx, dy] of directions) {
      const u = x + dx,
        v = y + dy,
        k = cell(u, v);
      if (seen.has(k) || !pass(u, v)) continue;
      if (dx && dy && !pass(x, v) && !pass(u, y)) continue;
      seen.set(k, id);
      const a = Math.abs(to.x - u),
        b = Math.abs(to.y - v);
      const length = steps + (dx && dy ? 14 : 10);
      const score = length + Math.max(a, b) * 19 + Math.min(a, b) * 8;
      push(heap, { id: k, steps: length, score });
    }
  }
  return [];
}

// Walk from town/camp to its jetty. Aid and soldiers can land on a beach.
// Every dry step and the berth must be mutually reachable.
function approach(w: ChunkStore, town: Point, port?: Point) {
  if (!w.inside(town.x, town.y) || !materials[w.read(town.x, town.y)].walk)
    return;
  if (port && (!w.inside(port.x, port.y) || !navigable(w.read(port.x, port.y))))
    return;
  const origin = cell(town.x, town.y);
  const queue = [origin],
    parents = new Map([[origin, -1]]);
  for (let j = 0; j < queue.length && j < 2300; j++) {
    const id = queue[j],
      x = id % 10000,
      y = Math.floor(id / 10000);
    for (const [dx, dy] of sides) {
      const u = x + dx,
        v = y + dy,
        k = cell(u, v);
      if (parents.has(k) || !w.inside(u, v)) continue;
      const m = w.read(u, v);
      if (port ? u === port.x && v === port.y : water(m) && navigable(m)) {
        const path: Point[] = [];
        for (let key = id; key >= 0; key = parents.get(key)!)
          path.push(point(key));
        return { port: { x: u, y: v }, path };
      }
      if (!materials[m].walk) continue;
      parents.set(k, id);
      queue.push(k);
    }
  }
}
export function journey(
  w: ChunkStore,
  from: Point & { port?: Point },
  to: Point & { port?: Point },
  beach = false,
  budget = 5000,
): Journey {
  const possible = !!from.port && (!!to.port || beach);
  const path = route(
    w,
    from,
    to,
    false,
    possible ? Math.min(1800, budget) : budget,
  );
  if (path.length || !possible) return { path };
  const start = approach(w, from, from.port);
  if (!start) return { path };
  const end = approach(w, to, to.port);
  if (!end) return { path };
  const sea = channel(
    w,
    start.port,
    end.port,
    Math.min(
      11000,
      Math.max(
        5400,
        Math.abs(start.port.x - end.port.x),
        Math.abs(start.port.y - end.port.y),
      ) + 300,
    ),
  );
  if (!sea.length || sea.length + start.path.length + end.path.length > 10000)
    return { path };
  const low = end.path.length;
  return {
    path: [...end.path.reverse(), ...sea, ...start.path],
    seaLeg: [low, low + sea.length - 1],
  };
}
