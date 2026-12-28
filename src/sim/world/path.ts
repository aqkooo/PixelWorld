import { ChunkStore } from "./world";
import { materials, water } from "../registry/materials";
import type { Point } from "../nature";
import { line } from "../registry/tools";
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
  const queue = [origin],
    parents = new Map([[origin, -1]]);
  for (let i = 0; i < queue.length && i < budget; i++) {
    const pos = queue[i],
      x = pos % 10000,
      y = Math.floor(pos / 10000);
    for (const [u, v] of [
      [x + 1, y],
      [x, y + 1],
      [x - 1, y],
      [x, y - 1],
    ]) {
      const k = v * 10000 + u;
      if (parents.has(k) || !pass(u, v)) continue;
      parents.set(k, pos);
      queue.push(k);
      if (k === goal) {
        const path: Point[] = [];
        for (let j = k; j !== origin; j = parents.get(j)!)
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
