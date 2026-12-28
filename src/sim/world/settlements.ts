import type { Game, Town } from "../game";
import type { Point } from "../nature";
import { line } from "../registry/tools";
import { water } from "../registry/materials";
import { hash } from "../math/rng";
import { heightAt } from "./rivers";
import { projectStart } from "../registry/projects";
const reserved = (t: Town, x: number, y: number) =>
  (t.project && (t.project.x - x) ** 2 + (t.project.y - y) ** 2 < 18) ||
  (t.camp && (t.camp.x - x) ** 2 + (t.camp.y - y) ** 2 < 12);
function clearance(g: Game, t: Town) {
  const neighbours = g.towns.filter(
    (a) =>
      a !== t &&
      a.pop &&
      Math.abs(t.x - a.x) <= 54 &&
      Math.abs(t.y - a.y) <= 54,
  );
  return (x: number, y: number) =>
    !neighbours.some(
      (a) =>
        reserved(a, x, y) ||
        a.houses.some((b) => b.hp > 0 && (b.x - x) ** 2 + (b.y - y) ** 2 < 12),
    );
}
const directions = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
] as const;
export function harbour(g: Game, t: Town) {
  const available = clearance(g, t);
  // Walk outward in square rings. A harbour needs land AND a navigable berth.
  for (let r = 1; r <= 22; r++)
    for (let i = -r; i < r; i++)
      for (const [dx, dy] of directions) {
        const x = t.x + r * dx - i * dy,
          y = t.y + i * dx + r * dy;
        if (
          !g.walk(x, y) ||
          reserved(t, x, y) ||
          !available(x, y) ||
          t.houses.some((b) => Math.hypot(b.x - x, b.y - y) < 2.5)
        )
          continue;
        for (const [u, v] of directions) {
          if (
            !g.w.inside(x + 2 * u, y + 2 * v) ||
            g.w.read(x + u, y + v) === 28 ||
            g.w.read(x + 2 * u, y + 2 * v) === 28 ||
            !water(g.w.read(x + u, y + v)) ||
            !water(g.w.read(x + 2 * u, y + 2 * v))
          )
            continue;
          return { x, y, water: { x: x + u, y: y + v } };
        }
      }
  return undefined;
}
export function fishRoute(g: Game, port: Point) {
  let path: Point[] = [];
  for (const [dx, dy] of directions) {
    const attempt: Point[] = [];
    for (let j = 1; j <= 29; j++) {
      const x = port.x + dx * j,
        y = port.y + dy * j;
      if (!g.w.inside(x, y) || !water(g.w.read(x, y)) || g.w.read(x, y) === 28)
        break;
      attempt.push({ x, y });
    }
    if (attempt.length > path.length) path = attempt;
  }
  return [port, ...path, ...path.slice(0, -1).reverse()];
}
export function buildSite(g: Game, t: Town, kind: number) {
  const block = hash(t.x, t.y, g.w.c.seed);
  const phase = (block % 61) * 0.1;
  const center = kind === 5 || kind === 4 || kind === 7;
  const field =
    kind === 2 ||
    kind === 20 ||
    (kind >= 11 && kind <= 19) ||
    kind === 22 ||
    kind === 25 ||
    kind >= projectStart;
  let best = Infinity,
    result: Point | undefined;
  const landmark = kind >= projectStart;
  const inner = landmark ? 150 : 50,
    available = clearance(g, t);
  // Suburbs are a fallback. Keep compact towns compact, but don't block
  // later industries when earlier houses have used all central sites.
  for (let i = 0; i < inner + 96; i++) {
    if (i === inner && result) break;
    const angle = phase + 2.39996 * (i + g.tick / 20);
    const d =
      i >= inner
        ? 18 + (i % 8)
        : landmark
          ? 7 + (i % 15)
          : field
            ? 9 + (i % 9)
            : center
              ? 3.5 + (i % 8)
              : 3.5 + (i % 13);
    const x = t.x + Math.round(d * Math.cos(angle)),
      y = t.y + Math.round(d * Math.sin(angle));
    if (
      reserved(t, x, y) ||
      !g.walk(x, y) ||
      [24, 27, 12, 13, 23].includes(g.w.read(x, y))
    )
      continue;
    let gap = Infinity;
    for (const b of t.houses) {
      const dx = x - b.x,
        dy = y - b.y;
      gap = Math.min(gap, dx * dx + dy * dy);
      if (gap < 10) break;
    }
    if (gap < 10 || (field && gap < 16) || (landmark && gap < 22)) continue;
    // A town whose last structure was destroyed can still rebuild.
    let cost = d + Math.sqrt(Math.min(gap, 64)) * 0.5;
    if (g.w.read(x, y) === 5) cost += 1.25;
    if (field && [4, 25].includes(g.w.read(x, y))) cost -= 3;
    // Do not build across a cliff or across the sea from the settlement.
    if (cost >= best || !available(x, y)) continue;
    let crossings = 0;
    line(t.x, t.y, x, y, (u, v) => {
      if (!g.walk(u, v)) crossings += g.w.read(u, v) === 21 ? 1 : 20;
    });
    if (crossings > (g.nations[t.nation].knowledge >= 400 ? 5 : 0)) continue;
    best = cost;
    result = { x, y };
  }
  return result;
}
export function accessRoad(g: Game, t: Town, site: Point, level: number) {
  let target: Point = t,
    best = Infinity;
  for (const b of t.houses) {
    const d = (b.x - site.x) ** 2 + (b.y - site.y) ** 2;
    if (d > 0 && d < best) {
      best = d;
      target = b;
    }
  }
  // Short lanes join existing blocks. Only small river spans are bridgeable.
  const cells: Point[] = [];
  let span = 0;
  line(site.x, site.y, target.x, target.y, (x, y) => {
    if (g.w.read(x, y) === 21) span++;
    cells.push({ x, y });
  });
  for (const { x, y } of cells) {
    const m = g.w.read(x, y);
    if (m === 21 && span <= 5 && level >= 4)
      g.w.write(x, y, 24, undefined, undefined, false);
    else if (
      g.walk(x, y) &&
      ![12, 13, 17, 23, 24, 27].includes(m) &&
      (m !== 16 || level >= 6)
    )
      g.w.write(
        x,
        y,
        level >= 6 ? 17 : 16,
        heightAt(g.w, x, y),
        undefined,
        false,
      );
  }
}
