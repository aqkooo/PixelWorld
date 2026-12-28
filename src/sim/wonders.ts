import type { Game } from "./game";
import type { Point } from "./nature";
import { cast } from "./disasters";
import { cyclone, surge } from "./waterCycle";
import { mutate } from "./lineage";
import { hash } from "./math/rng";
import { ageLength, ages, anomalies, spirits } from "./registry/ages";
import { materials, water } from "./registry/materials";
import { index, key } from "./world/world";

export type Age = { kind: number; since: number; until: number };
export type Anomaly = Point & { r: number; kind: number; start: number; until: number };
export type Spirit = Point & { kind: number; until: number };
export const maxAnomalies = 8,
  maxSpirits = 24;

// ---------- ages ----------
export function turnAge(g: Game, kind: number) {
  g.age = { kind, since: g.tick, until: g.tick + ageLength };
  g.w.age = kind;
  const t = g.towns.find((t) => t.pop) ?? { x: g.w.c.width >> 1, y: g.w.c.height >> 1 };
  g.log(t, 16, "Наступает · @" + kind);
}
function calendar(g: Game) {
  if (g.tick % 40) return;
  if (!g.age) {
    // The first age of a world is always a quiet one.
    g.age = { kind: 0, since: g.tick, until: g.tick + ageLength };
    g.w.age = 0;
  }
  if (!g.laws.ages || g.tick < g.age.until) return;
  let kind = 0;
  if (g.age.kind !== 0 && g.r.next() < 0.45) kind = 0;
  else
    do kind = 1 + Math.floor(g.r.next() * (ages.length - 1));
    while (kind === g.age.kind);
  turnAge(g, kind);
}
// ---------- anomalies ----------
export function warp(g: Game, x: number, y: number, size: number, kind = hash(x, y, g.tick) % anomalies.length) {
  if (g.anomalies.length >= maxAnomalies || !g.w.inside(x, y)) return false;
  g.anomalies.push({ x, y, r: Math.min(22, 7 + (size >> 1)), kind, start: g.tick, until: g.tick + 420 });
  g.log({ x, y }, 16, "Аномалия · #" + kind);
  return true;
}
const soil = (m: number) => [3, 4, 5, 8, 10, 15, 20, 25, 26, 31].includes(m);
function twist(g: Game) {
  const { w, r, p, tick } = g;
  for (const a of g.anomalies) {
    for (let k = 0; k < 3; k++) {
      const f = r.next() * 6.283,
        d = Math.sqrt(r.next()) * a.r,
        x = Math.round(a.x + Math.cos(f) * d),
        y = Math.round(a.y + Math.sin(f) * d);
      if (!w.inside(x, y)) continue;
      const m = w.read(x, y);
      if (a.kind === 0 && soil(m)) w.write(x, y, r.next() < 0.3 ? 29 : r.next() < 0.6 ? 25 : 5, height(g, x, y), 180, false);
      if (a.kind === 1 && (m === 6 || (soil(m) && r.next() < 0.12))) w.write(x, y, 30, height(g, x, y), undefined, false);
    }
    if (tick % 40 < 4)
      p.near(a.x, a.y, a.r, (i) => {
        if (a.kind === 2) {
          // Time stands still: no hunger, no years, wounds close.
          p.hunger[i] = 0;
          p.hp[i] = Math.min(100, p.hp[i] + 5);
          if (g.laws.aging && p.age[i] > 0 && tick % 40 === 0) p.age[i]--;
        } else if (g.laws.mutations && r.next() < 0.01) p.gene[i] |= mutate(g, p.gene[i]);
      });
  }
  if (g.anomalies.some((a) => a.until <= tick)) g.anomalies = g.anomalies.filter((a) => a.until > tick);
}
// ---------- spirits ----------
const home = (m: number) =>
  m === 5 || m === 14 || m === 25 || m === 29 ? 0 : water(m) ? 1 : m === 6 || m === 12 || m === 13 || m === 30 ? 2 : -1;
export function summon(g: Game, x: number, y: number) {
  if (g.spirits.length >= maxSpirits || !g.w.inside(x, y)) return false;
  const kind = home(g.w.read(x, y));
  g.spirits.push({ x, y, kind: kind < 0 ? 0 : kind, until: g.tick + 1600 });
  g.fx(x, y, 6);
  return true;
}
function height(g: Game, x: number, y: number) {
  return (g.w.chunks.get(key(x, y)) ?? g.w.getOrCreateChunk(x >> 8, y >> 8)).elevation[index(x, y)];
}
function wander(g: Game) {
  const { w, r, tick } = g;
  for (const s of g.spirits) {
    const h = hash(tick >> 5, s.until, s.kind),
      u = s.x + (h % 3) - 1 + (r.next() < 0.2 ? 1 : 0) - (r.next() < 0.2 ? 1 : 0),
      v = s.y + ((h >>> 4) % 3) - 1;
    // At home they keep to their own ground, elsewhere they just roam.
    if (w.inside(u, v) && (home(w.read(u, v)) === s.kind || home(w.read(s.x, s.y)) !== s.kind || r.next() < 0.1)) {
      s.x = u;
      s.y = v;
    }
    if (tick % 12 >= 4) continue;
    const x = s.x + Math.floor(r.next() * 5) - 2,
      y = s.y + Math.floor(r.next() * 5) - 2;
    if (!w.inside(x, y)) continue;
    const m = w.read(x, y);
    if (s.kind === 0) {
      if (m === 8 || m === 10 || m === 20) w.write(x, y, 4, height(g, x, y), 170, false);
      else if (m === 4 && r.next() < 0.25) w.write(x, y, r.next() < 0.5 ? 25 : 15, height(g, x, y), 170, false);
    } else if (s.kind === 1) {
      if (m === 9) w.write(x, y, 10, undefined, 220, false);
      else if (m === 2 && r.next() < 0.03) w.write(x, y, 18, height(g, x, y), undefined, false);
      else if (soil(m)) w.write(x, y, m === 20 ? 4 : m, height(g, x, y), 210, false);
    } else if (m === 6 && r.next() < 0.03) w.write(x, y, r.next() < 0.7 ? 12 : 30, height(g, x, y), undefined, false);
  }
  if (g.spirits.some((s) => s.until <= tick)) g.spirits = g.spirits.filter((s) => s.until > tick);
}
// ---------- what happens by itself ----------
// A place in the lived-in part of the world, never the very centre of a town.
function somewhere(g: Game): Point | undefined {
  const alive = g.towns.filter((t) => t.pop);
  if (!alive.length) return;
  const t = alive[Math.floor(g.r.next() * alive.length)];
  for (let k = 0; k < 12; k++) {
    const a = g.r.next() * 6.283,
      d = 16 + g.r.next() * 90,
      x = Math.round(t.x + Math.cos(a) * d),
      y = Math.round(t.y + Math.sin(a) * d);
    if (g.w.inside(x, y)) return { x, y };
  }
}
function calamity(g: Game) {
  const q = somewhere(g);
  if (!q) return;
  const k = g.r.next();
  if (k < 0.34) {
    // Lightning finds a tree.
    for (let i = 0; i < 60; i++) {
      const x = q.x + Math.floor(g.r.next() * 41) - 20,
        y = q.y + Math.floor(g.r.next() * 41) - 20;
      if (!g.w.inside(x, y) || !materials[g.w.read(x, y)].burn) continue;
      g.w.write(x, y, 9, undefined, undefined, false);
      g.fx(x, y, 2);
      g.log({ x, y }, 3, "Гроза");
      return;
    }
  } else if (k < 0.6) cast(g, 4, q.x, q.y, 0);
  else if (k < 0.82) cyclone(g, q.x, q.y, 4);
  else surge(g, q.x, q.y, 12, false);
}
export function wonders(g: Game) {
  const { tick, laws } = g;
  calendar(g);
  if (g.anomalies.length && tick % 4 === 0) twist(g);
  if (g.spirits.length && tick % 4 === 0) wander(g);
  if (laws.wonders && tick % 400 === 0) {
    if (g.r.next() < (g.wonder ? 0.8 : 0.12)) {
      const q = somewhere(g);
      if (q && g.r.next() < 0.6) summon(g, q.x, q.y);
      else if (q) warp(g, q.x, q.y, 6);
    }
  }
  const stormy = g.age?.kind === 5;
  if (laws.calamities && tick % (stormy ? 300 : 800) === 0 && g.r.next() < 0.45) calamity(g);
}
const whole = (...v: unknown[]) => v.every(Number.isSafeInteger);
export function validWonders(g: Game) {
  const { tick } = g,
    here = (q: Point) => !!q && g.w.inside(q.x, q.y);
  return (
    (g.age === undefined || (!!g.age && whole(g.age.kind, g.age.since, g.age.until) && !!ages[g.age.kind] && g.age.until <= tick + ageLength)) &&
    Array.isArray(g.anomalies) &&
    g.anomalies.length <= maxAnomalies &&
    g.anomalies.every((a) => here(a) && whole(a.r, a.kind, a.start, a.until) && a.r > 0 && a.r <= 22 && !!anomalies[a.kind] && a.until <= tick + 420) &&
    Array.isArray(g.spirits) &&
    g.spirits.length <= maxSpirits &&
    g.spirits.every((s) => here(s) && whole(s.kind, s.until) && !!spirits[s.kind] && s.until <= tick + 1600)
  );
}
