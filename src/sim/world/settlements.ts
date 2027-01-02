import type { Game, Town } from "../game";
import type { Point } from "../nature";
import { line } from "../registry/tools";
import { water } from "../registry/materials";
import { hash } from "../math/rng";
import { heightAt } from "./rivers";
import { projectStart } from "../registry/projects";
import { era } from "../registry/eras";
const reserved = (t: Town, x: number, y: number) =>
  !!t.works?.some((b) => (b.x - x) ** 2 + (b.y - y) ** 2 < 16) ||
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
// The industrial era introduces planned districts. Existing villages are
// preserved, new streets start from their old central square. Rows leave
// more clearance than columns for the roofs visible from above.
const plots: (Point & { d: number })[] = [];
for (let y = -24; y <= 24; y += 6) {
  for (let x = -25; x <= 25; x += 5) {
    const d = Math.hypot(x, y);
    if (d && d <= 25) plots.push({ x, y, d });
  }
}
const protectedLand = (g: Game, x: number, y: number) =>
  !g.walk(x, y) || [12, 13, 23, 24, 27].includes(g.w.read(x, y));
function district(
  g: Game,
  t: Town,
  kind: number,
  free: (x: number, y: number) => boolean,
) {
  const farm = kind === 2 || kind === 20,
    works = kind >= 11 && kind <= 19,
    landmark = kind >= projectStart,
    outer = farm || works || landmark,
    side = hash(t.x, t.y, g.w.c.seed) & 1 ? 1 : -1;
  let best = Infinity,
    site: Point | undefined;
  for (const { x: dx, y: dy, d } of plots) {
    const x = t.x + dx,
      y = t.y + dy;
    // Leave room for the shops, clinic and homes closest to the plaza.
    if (outer && d < 10) continue;
    const offset = works ? -dx * side * 0.58 : farm ? dx * side * 0.61 : 0;
    const score = d + offset + (hash(x, y, kind) % 200) * 0.011;
    if (
      score >= best ||
      reserved(t, x, y) ||
      protectedLand(g, x, y) ||
      protectedLand(g, x, y + 1) ||
      !free(x, y)
    )
      continue;
    if (
      t.houses.some(
        (b) => (b.x - x) ** 2 + (b.y - y) ** 2 < (landmark ? 22 : 18),
      )
    )
      continue;
    let river = 0,
      blocked = false;
    line(t.x, t.y, x, y, (u, v) => {
      if (!g.walk(u, v)) {
        if (g.w.read(u, v) === 21) river++;
        else blocked = true;
      }
    });
    if (blocked || river > 5) continue;
    best = score;
    site = { x, y };
  }
  return site;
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
  if (era(g.nations[t.nation].knowledge) >= 8) {
    const planned = district(g, t, kind, available);
    if (planned) return planned;
  }
  // Suburbs are a fallback. Keep compact towns compact, but don't block
  // later industries when earlier houses have used all central sites.
  for (let i = 0; i < inner + 96; i++) {
    if (i === inner && result) break;
    const angle = phase + 2.39996 * (i + g.turn / 20);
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
    if (reserved(t, x, y) || protectedLand(g, x, y)) continue;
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
function street(g: Game, t: Town, a: Point, b: Point) {
  // Both entrances open onto the south side. Connect avenues along the
  // side of a block, preferring pavement that is already there.
  let best = Infinity,
    path: Point[] | undefined;
  for (const column of new Set([a.x - 2, a.x + 2, b.x - 2, b.x + 2])) {
    if (a.y === b.y && column !== a.x - 2) continue;
    const cells: Point[] = [];
    let cost = 0,
      span = 0;
    const visit = (x: number, y: number) => {
      if (
        cells.length &&
        cells[cells.length - 1].x === x &&
        cells[cells.length - 1].y === y
      )
        return;
      const m = g.w.read(x, y);
      if (m === 21) span++;
      else if (
        !g.walk(x, y) ||
        [12, 13, 23, 27].includes(m) ||
        t.houses.some((h) => h.x === x && h.y === y)
      )
        cost = Infinity;
      cost += m === 17 || m === 24 ? 0.3 : m === 21 ? 3 : 1;
      cells.push({ x, y });
    };
    if (a.y === b.y) line(a.x, a.y + 1, b.x, b.y + 1, visit);
    else {
      line(a.x, a.y + 1, column, a.y + 1, visit);
      line(column, a.y + 1, column, b.y + 1, visit);
      line(column, b.y + 1, b.x, b.y + 1, visit);
    }
    if (span <= 5 && cost < best) {
      best = cost;
      path = cells;
    }
  }
  return path;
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
  const urban =
    level >= 8 && (site.x - t.x) % 5 === 0 && (site.y - t.y) % 6 === 0;
  const cells: Point[] = (urban && street(g, t, site, target)) || [];
  if (!cells.length)
    line(site.x, site.y, target.x, target.y, (x, y) => cells.push({ x, y }));
  const span = cells.filter(({ x, y }) => g.w.read(x, y) === 21).length;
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
