import { batter } from "./walls";
import { surge } from "./waterCycle";
import { escapePlan } from "./escape";
import { threatened, threats } from "./forecast";
import { has } from "./community";
import { sites } from "./registry/projects";
import type { Game } from "./game";
import { powers, radiusFor, Hazard } from "./registry/disasters";
import { targets } from "./registry/brushes";
import { hash } from "./math/rng";
import { water } from "./registry/materials";
export function cast(g: Game, id: number, x: number, y: number, size: number) {
  const r = radiusFor(id, size);
  const points = targets(g.w.c.width, g.w.c.height, id, x, y, r);
  if (g.hazards.length + points.length > 48) return false;
  for (const [j, { x: u, y: v }] of points.entries()) {
    const hit = g.tick + powers[id].delay + j * 4;
    g.hazards.push({
      x: u,
      y: v,
      id,
      r,
      start: g.tick,
      hit,
      end: hit + (id >= 6 ? 1 : 24),
      ring: -1,
    });
  }
  g.log({ x, y }, 3, powers[id].name);
  return true;
}
function move(g: Game, h: Hazard, i: number, toward: boolean) {
  const p = g.p,
    x = p.x[i],
    y = p.y[i],
    s = toward ? -1 : 1;
  if (toward && x === h.x && y === h.y) return;
  const a = x === h.x && y === h.y ? i * 2.4 : Math.atan2(y - h.y, x - h.x);
  for (const offset of [0, 0.8, -0.8, 1.45, -1.45]) {
    const u = x + s * Math.round(Math.cos(a + offset)),
      v = y + s * Math.round(Math.sin(a + offset));
    if (
      g.surges.length &&
      h.id === 7 &&
      threatened(threats(g), { x: u, y: v }) &&
      !threatened(threats(g), { x, y })
    )
      continue;
    if (g.walk(u, v)) {
      p.move(i, u, v);
      p.targetX[i] = u;
      p.targetY[i] = v;
      return;
    }
  }
}
function warning(
  g: Game,
  h: Hazard,
  escape: () => Map<number, number>,
  evacuated: Set<number>,
) {
  const { id, r, x, y } = h,
    p = g.p;
  const rescue = id === 6,
    gravity = id === 3;
  const range = gravity ? r * 2 : r;
  p.near(x, y, range, (i) => {
    if (rescue) {
      p.hp[i] = Math.min(100, p.hp[i] + 6);
      p.sick[i] = 0;
      return;
    }
    // A warned resident won't go straight back to work inside a blast ring.
    // Gravity pulls even those who have been ordered to take cover.
    if (!gravity) p.safeUntil[i] = Math.max(p.safeUntil[i], h.end + 8);
    if (id === 7) {
      if (evacuated.has(i)) return;
      evacuated.add(i);
    }
    if (id === 7 && g.surges.length) {
      const safe = escape().get(p.y[i] * 10000 + p.x[i]);
      if (safe !== undefined) {
        const u = safe % 10000,
          v = Math.floor(safe / 10000);
        if (g.walk(u, v)) {
          p.move(i, u, v);
          p.targetX[i] = u;
          p.targetY[i] = v;
          return;
        }
      }
    }
    if (
      id === 7 ||
      gravity ||
      g.nations[g.towns[p.town[i]].nation].satellite ||
      has(g.towns[p.town[i]], sites.radar) ||
      g.tick % 2 === 0
    )
      move(g, h, i, gravity);
  });
  if (gravity) {
    for (const a of g.animals) {
      if (Math.hypot(a.x - x, a.y - y) <= range) {
        a.x += Math.sign(x - a.x);
        a.y += Math.sign(y - a.y);
      }
    }
  }
  if (rescue && g.tick % 3 === 0) {
    for (const t of g.towns)
      for (const b of t.houses)
        if (b.hp > 0 && Math.hypot(b.x - x, b.y - y) <= r)
          b.hp = Math.min(100, b.hp + 5);
    let limit = 100;
    for (const k of g.w.fires) {
      const u = k % 10000,
        v = Math.floor(k / 10000);
      if (Math.hypot(u - x, v - y) <= r) {
        g.w.write(u, v, 10);
        if (!--limit) break;
      }
    }
  }
}
function impact(g: Game, h: Hazard, inner: number, outer: number) {
  const { id, r, x, y } = h,
    p = g.p,
    w = g.w;
  const inRing = (u: number, v: number) => {
    const d = (u - x) ** 2 + (v - y) ** 2;
    return (inner < 0 || d > inner * inner) && d <= outer * outer;
  };
  const gravity = id === 3;
  for (
    let v = Math.max(0, y - outer);
    v <= Math.min(w.c.height - 1, y + outer);
    v++
  ) {
    const width = Math.floor(Math.sqrt(outer ** 2 - (v - y) ** 2));
    for (
      let u = Math.max(0, x - width);
      u <= Math.min(w.c.width - 1, x + width);
      u++
    ) {
      if (!inRing(u, v)) continue;
      const d = Math.hypot(u - x, v - y) / r,
        roll = hash(u, v, h.hit) % 100;
      if (gravity) {
        w.write(u, v, d < 0.72 ? 0 : 19, undefined, undefined, false);
        continue;
      }
      if (water(w.read(u, v))) {
        if (d < 0.6) w.write(u, v, 0);
        continue;
      }
      if (d < 0.26)
        w.write(
          u,
          v,
          id === 2 ? 1 : id >= 4 ? 19 : 10,
          Math.round(55 + d * 80),
          undefined,
          false,
        );
      else if (d < 0.72 || roll < 55) w.write(u, v, roll < 12 ? 9 : 10, undefined, undefined, false);
      else if (roll < 70) w.write(u, v, 8, undefined, undefined, false);
    }
  }
  for (const t of g.towns)
    for (const b of t.houses)
      if (inRing(b.x, b.y))
        b.hp = Math.max(
          0,
          b.hp -
            (gravity || id === 2 ? 150 : 90) +
            Math.floor((45 * Math.hypot(b.x - x, b.y - y)) / r),
        );
  if (inner < 0) batter(g, x, y, r, gravity || id === 2 ? 999 : 60);
  for(const t of g.titans) if(inRing(t.x,t.y)) t.hp -= gravity || id===2 ? 300 : 100;
  const dead: number[] = [];
  p.near(x, y, outer, (i) => {
    if (!inRing(p.x[i], p.y[i])) return;
    const d = Math.hypot(p.x[i] - x, p.y[i] - y) / r;
    const loss = gravity
      ? 200
      : Math.ceil((id === 2 ? 180 : 125) * (1 - 0.75 * d));
    if (p.hp[i] <= loss) {
      p.hp[i] = 0;
      dead.push(i);
    } else p.hp[i] -= loss;
  });
  for (const i of dead) g.death(i);
  g.animals = g.animals.filter((a) => !inRing(a.x, a.y));
  g.trips = g.trips.filter((a) => !inRing(a.x, a.y));
}
export function disasters(g: Game) {
  let budget = 4800;
  let plan: Map<number, number> | undefined;
  const escape = () => (plan ??= escapePlan(g));
  const evacuated = new Set<number>();
  for (const h of g.hazards) {
    if (g.tick < h.hit) {
      warning(g, h, escape, evacuated);
      continue;
    }
    if (h.id >= 6 || h.ring >= h.r) continue;
    if (budget <= 0) {
      h.end++;
      continue;
    }
    const outer = Math.min(
      h.r,
      h.ring +
        Math.max(1, Math.min(9, Math.floor(budget / (7 * (h.ring + 10))))),
    );
    budget -= Math.ceil(Math.PI * (outer * outer - Math.max(0, h.ring) ** 2));
    if (h.ring < 0 && h.id === 4 && water(g.w.read(h.x, h.y)))
      surge(g, h.x, h.y, h.r, true);
    impact(g, h, h.ring, outer);
    h.ring = outer;
    if (outer < h.r) h.end = Math.max(h.end, g.tick + 15);
  }
  g.hazards = g.hazards.filter((h) => h.end > g.tick);
}
