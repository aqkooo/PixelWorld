import { ChunkStore } from "./world";
import { materials, water } from "../registry/materials";
import type { Point } from "../nature";
import { line } from "../registry/tools";
// Reusable open-addressed table for the short searches below. A new search only
// raises the stamp, so nothing has to be cleared or collected.
const slots = 65536,
  keys = new Int32Array(slots),
  from = new Int32Array(slots),
  stamps = new Int32Array(slots),
  frontier = new Int32Array(slots);
let stamp = 0;
function slot(k: number) {
  let i = Math.imul(k, 0x9e3779b1) >>> 16;
  while (stamps[i] === stamp && keys[i] !== k) i = (i + 1) & (slots - 1);
  return i;
}
// Use a straight path when possible, then bounded local breadth-first search.
export function route(
  w: ChunkStore,
  start: Point,
  end: Point,
  sea: boolean,
  budget = 5000,
) {
  const pass = (x: number, y: number) => {
    const m = w.read(x, y);
    return w.inside(x, y) && (materials[m].walk || (sea && water(m)));
  };
  const direct: Point[] = [];
  if (!pass(start.x, start.y) || !pass(end.x, end.y)) return direct;
  let ok = true;
  line(start.x, start.y, end.x, end.y, (x, y) => {
    if (ok && pass(x, y)) direct.push({ x, y });
    else ok = false;
  });
  if (ok) return direct.reverse();
  const origin = start.y * 10000 + start.x,
    goal = end.y * 10000 + end.x;
  stamp++;
  const put = (k: number, parent: number, i: number) => {
    stamps[i] = stamp;
    keys[i] = k;
    from[i] = parent;
  };
  put(origin, -1, slot(origin));
  frontier[0] = origin;
  const limit = Math.min(budget, 15000);
  for (let i = 0, end = 1; i < end && i < limit; i++) {
    const pos = frontier[i],
      x = pos % 10000,
      y = Math.floor(pos / 10000);
    for (let d = 0; d < 4; d++) {
      const u = d === 0 ? x + 1 : d === 2 ? x - 1 : x,
        v = d === 1 ? y + 1 : d === 3 ? y - 1 : y,
        k = v * 10000 + u;
      if (!pass(u, v)) continue;
      const at = slot(k);
      if (stamps[at] === stamp) continue;
      put(k, pos, at);
      frontier[end++] = k;
      if (k === goal) {
        const path: Point[] = [];
        for (let j = k; j !== origin; j = from[slot(j)])
          path.push({ x: j % 10000, y: Math.floor(j / 10000) });
        return path;
      }
    }
  }
  return [];
}

// One compact return field per settlement, invalidated when the terrain changes.
export class HomeField {
  directions = new Int8Array(41 * 41);
  revision: number;
  constructor(
    public center: Point,
    w: ChunkStore,
  ) {
    this.revision = w.movementRevision;
    const queue = new Uint16Array(41 * 41);
    const mid = 20 * 41 + 20;
    queue[0] = mid;
    this.directions[mid] = 127;
    for (let i = 0, end = 1; i < end; i++) {
      const k = queue[i],
        dx = (k % 41) - 20,
        dy = Math.floor(k / 41) - 20;
      for (const delta of [1, -1, 41, -41]) {
        const j = k + delta;
        if (
          j < 0 ||
          j >= queue.length ||
          this.directions[j] ||
          Math.abs((j % 41) - (k % 41)) > 1
        )
          continue;
        const x = center.x + dx + (delta === 1 ? 1 : delta === -1 ? -1 : 0);
        const y = center.y + dy + (delta === 41 ? 1 : delta === -41 ? -1 : 0);
        if (!materials[w.read(x, y)].walk) continue;
        this.directions[j] = -delta;
        queue[end++] = j;
      }
    }
  }
  next(x: number, y: number) {
    const dx = x - this.center.x,
      dy = y - this.center.y;
    if (Math.abs(dx) > 20 || Math.abs(dy) > 20) return;
    const delta = this.directions[(dy + 20) * 41 + dx + 20];
    if (!delta || delta === 127) return;
    return {
      x: x + (Math.abs(delta) === 1 ? delta : 0),
      y: y + (Math.abs(delta) === 41 ? delta / 41 : 0),
    };
  }
}
