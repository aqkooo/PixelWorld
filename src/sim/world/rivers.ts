import { springWidth } from "../registry/brushes";
import { hash } from "../math/rng";
import { water } from "../registry/materials";
import { ChunkStore, index, key, samplePixel } from "./world";

export function heightAt(w: ChunkStore, x: number, y: number) {
  if (!w.inside(x, y)) return 0;
  return (
    w.chunks.get(key(x, y))?.elevation[index(x, y)] ?? samplePixel(w.c, x, y).e
  );
}
const directions = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
  [1, 1],
  [-1, -1],
  [-1, 1],
  [1, -1],
];
// A spring follows the steepest descent. It can cut through a small saddle,
// then pools in a closed basin. All reads are made before lowering the bed.
export function spring(w: ChunkStore, x: number, y: number, r: number) {
  if (!w.inside(x, y) || water(w.read(x, y))) return;
  const path: { x: number; y: number; e: number }[] = [],
    seen = new Set<number>();
  let basin = false,
    level = heightAt(w, x, y);
  for (let n = 0; n < 320; n++) {
    path.push({ x, y, e: level });
    seen.add(y * 10000 + x);
    let best = Infinity,
      bx = x,
      by = y;
    for (const [dx, dy] of directions) {
      const u = x + dx,
        v = y + dy;
      if (!w.inside(u, v) || seen.has(v * 10000 + u)) continue;
      const score =
        (water(w.read(u, v)) ? -500 : heightAt(w, u, v)) +
        (hash(u, v, w.c.seed) % 1024) / 2048 +
        (dx && dy ? 0.35 : 0);
      if (score < best) {
        best = score;
        bx = u;
        by = v;
      }
    }
    if (best < 0) break;
    if (best > level + 4) {
      basin = true;
      break;
    }
    x = bx;
    y = by;
    level = Math.min(level, Math.floor(best));
  }
  const width = springWidth(r);
  for (let i = 0; i < path.length; i++) {
    const q = path[i],
      span = basin && i === path.length - 1 ? width + 2 : width;
    for (let dy = -span - 1; dy <= span + 1; dy++)
      for (let dx = -span - 1; dx <= span + 1; dx++) {
        const u = q.x + dx,
          v = q.y + dy,
          m = w.read(u, v);
        if (water(m) || m === 24) continue;
        if (dx * dx + dy * dy <= span * span)
          w.write(u, v, 21, Math.max(86, q.e - 5), 255);
        else if ([3, 4, 8, 20, 26].includes(m))
          w.write(
            u,
            v,
            hash(u, v, w.c.seed) % 5 === 0 ? 22 : 4,
            heightAt(w, u, v),
            217,
          );
      }
  }
  return path.length;
}
