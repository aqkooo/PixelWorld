import type { Game, Town, Trip } from "./game";
import type { Point } from "./nature";
import { has } from "./community";
import { rouse } from "./daily";
import { races } from "./registry/races";
import { projectStart, sites } from "./registry/projects";
import { temple } from "./registry/faith";
import { watchtower } from "./registry/services";
import { knows } from "./registry/discoveries";
import { lay, shake } from "./works";
import { journey } from "./world/navigation";
import { era } from "./registry/eras";

// A town wall is a square ring of cells around the centre with a gate in the
// middle of every side. It is kept as one object, so the ground stays free for
// roads, and a saved world grows by a few bytes only.
export type Wall = { r: number; level: number; hp: number; work: number };
export const wallNames: [string, string][] = [
  ["Частокол", "Palisade"],
  ["Каменная стена", "Stone wall"],
  ["Крепостная стена", "Fortress wall"],
];
export const strength = (level: number) => [0, 60, 110, 170][level] ?? 0;
export const labour = (level: number) => 8 + 6 * level;
const ring = (t: Point, x: number, y: number) => Math.max(Math.abs(x - t.x), Math.abs(y - t.y));
export const stands = (t: Town) => !!t.wall && t.wall.hp > 0;

// Whether the ring has masonry here. Paved roads and bridges cut through it.
export function solid(g: Game, t: Town, x: number, y: number) {
  const a = t.wall;
  if (!a || ring(t, x, y) !== a.r || Math.min(Math.abs(x - t.x), Math.abs(y - t.y)) <= 1) return false;
  const m = g.w.read(x, y);
  return m !== 17 && m !== 24 && g.walk(x, y);
}
const sides = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;
function gates(g: Game, t: Point, r: number) {
  return sides.filter(([a, b]) => [-2, -1, 0, 1, 2].every((k) => g.walk(t.x + a * (r + k), t.y + b * (r + k))));
}
// The next point to walk to when a wall lies between here and the goal.
export function passage(g: Game, t: Town, x: number, y: number, goalX: number, goalY: number): Point | undefined {
  const a = t.wall;
  if (!a || a.hp <= 0) return;
  const here = ring(t, x, y),
    there = ring(t, goalX, goalY);
  if (here <= a.r && there <= a.r) return;
  if (here > a.r && there > a.r) {
    // Both ends lie outside: follow the wall instead of walking into it.
    const u = x + Math.sign(goalX - x),
      v = y + Math.sign(goalY - y);
    if (ring(t, u, v) > a.r) return;
    const q = Math.abs(x - t.x) > Math.abs(y - t.y) ? { x, y: goalY } : { x: goalX, y };
    return q.x === x && q.y === y ? undefined : q;
  }
  const out = there > a.r;
  let best: Point | undefined,
    cost = Infinity;
  for (const [u, v] of sides) {
    const gx = t.x + u * a.r,
      gy = t.y + v * a.r;
    const d = Math.max(Math.abs(gx - x), Math.abs(gy - y)) + Math.max(Math.abs(gx - goalX), Math.abs(gy - goalY));
    if (d >= cost || !g.walk(gx, gy)) continue;
    const aside = u ? Math.abs(y - t.y) : Math.abs(x - t.x),
      depth = u ? (x - gx) * u : (y - gy) * v;
    const through = aside <= 1 && Math.abs(depth) <= 2;
    const k = (out ? 1 : -1) * (through ? 2 : -2);
    const q = { x: gx + u * k, y: gy + v * k };
    if (!g.walk(q.x, q.y)) continue;
    cost = d;
    best = q;
  }
  return best;
}

// ---------- building ----------
function reach(t: Town) {
  const d = t.houses.map((h) => ring(t, h.x, h.y)).sort((a, b) => a - b);
  return Math.max(9, Math.min(18, (d[Math.floor(d.length * 0.8)] ?? 9) + 2));
}
export function fortify(g: Game, t: Town, id: number, level: number, reserve: number) {
  if (!g.laws.walls) return;
  const s = t.stock,
    a = t.wall;
  const masonry = Number(knows(g.nations[t.nation], "joints"));
  const fit = level >= 7 ? 3 : level >= 4 ? 2 : level >= 1 ? 1 : 0;
  if (!a) {
    if (!fit || t.pop < 20 || t.houses.length < 9 || s[2] < 12 + reserve || g.turn % 100) return;
    const r = reach(t);
    if (gates(g, t, r).length < 2) return;
    t.wall = { r, level: 0, hp: 0, work: 0 };
    return;
  }
  if (g.trips.some((b) => b.target === id && b.siege)) return;
  if (a.level && a.hp < strength(a.level)) {
    // Repairs come first: wood for a palisade, stone for a real wall.
    const k = a.level === 1 ? 1 : 2;
    if (s[k] > 4 + (k === 2 ? reserve : 0)) {
      s[k]--;
      a.hp = Math.min(strength(a.level), a.hp + 5 + masonry * 3);
    }
    return;
  }
  // Homes and landmarks come first, so only spare material goes into walls.
  if (a.level >= fit || t.project || s[2] <= 12 + reserve || s[1] <= 12) return;
  s[a.level ? 2 : 1]--;
  a.work += 1 + masonry;
  if (a.work < labour(a.level + 1)) return;
  const r = a.level ? reach(t) : a.r;
  if (gates(g, t, r).length >= 2) a.r = r;
  a.level++;
  a.hp = strength(a.level);
  a.work = 0;
  if (a.level === 1) g.log(t, 7, "Стена построена · " + t.name);
}
// Blasts and quakes do not spare masonry.
export function batter(g: Game, x: number, y: number, r: number, force: number) {
  for (const t of g.towns) {
    const a = t.wall;
    shake(t, x, y, r, 3);
    if (!a || a.hp <= 0) continue;
    const d = ring(t, x, y);
    if (d - r <= a.r && d + r >= a.r) a.hp = Math.max(0, a.hp - force);
  }
}

// ---------- siege ----------
// The army stands before the ring and may not take this step.
export function held(a: Trip, b: Town, q: Point) {
  return stands(b) && ring(b, q.x, q.y) <= b.wall!.r && ring(b, a.x, a.y) > b.wall!.r;
}
export function storm(g: Game, a: Trip, t: Town, b: Town) {
  const w = b.wall!;
  a.siege = (a.siege ?? 0) + 1;
  if (a.siege === 1) g.log(b, 2, "Осада · " + b.name);
  w.hp = Math.max(0, w.hp - Math.ceil(a.power / 5) - (a.weapon ?? 0));
  if (a.siege % 3 === 1) g.fx(a.x, a.y, 4);
  const guard = b.soldiers + 3 + (has(b, watchtower) ? 4 : 0) + (has(b, sites.fortress) ? 5 : 0) + races[b.race ?? 0].defence;
  if (g.r.next() * (a.power * 3 + guard) < guard) a.power--;
  if (w.hp <= 0) {
    delete a.siege;
    g.log(b, 2, "Стена пробита · " + b.name);
    return a.power > 0;
  }
  if (shaken(a)) return retreat(g, a, t, b);
  return a.power > 0;
}
export const shaken = (a: Trip) => a.muster !== undefined && a.power > 0 && a.power <= a.muster * 0.45;
// Survivors walk home along a real path. A cut off group scatters.
export function retreat(g: Game, a: Trip, t: Town, b: Town) {
  rouse(g, a.target, 10);
  delete a.round;
  delete a.siege;
  g.log(b, 2, "Отступление · " + t.name);
  const { path } = journey(g.w, { x: a.x, y: a.y }, t);
  if (!path.length) return false;
  a.route = path;
  a.retreat = true;
  a.target = a.source;
  a.kind = "Армия";
  delete a.seaLeg;
  return true;
}
export function arriveHome(g: Game, a: Trip, t: Town) {
  const lead = era(g.nations[t.nation].knowledge) + races[t.race ?? 0].attack;
  t.soldiers += Math.max(1, Math.min(a.power, Math.round((a.muster ?? a.power) - lead)));
}

// ---------- the dead before the gate ----------
export const walled = (g: Game) => g.towns.filter((t) => t.pop && stands(t));
export function repelled(g: Game, list: Town[], from: Point, x: number, y: number) {
  for (const t of list) {
    const r = t.wall!.r;
    if (ring(t, x, y) !== r || ring(t, from.x, from.y) <= r || t.wall!.hp <= 0) continue;
    if (!g.walk(x, y)) continue;
    if (g.tick % 3 === 0) t.wall!.hp--;
    if (g.tick % 10 === 0) g.fx(x, y, 4);
    if (t.wall!.hp <= 0) g.log(t, 13, "Стена пробита · " + t.name);
    return true;
  }
  return false;
}

// ---------- ruins ----------
export type Ruin = Point & { kind: number; race: number; theme: number; age: number; until: number };
export const maxRuins = 400;
const flat = new Set([0, 2]);
export function collapse(g: Game, t: Town, b: { x: number; y: number; kind: number }, years = 10) {
  if (flat.has(b.kind) || !g.w.inside(b.x, b.y)) return;
  g.ruins.push({
    x: b.x,
    y: b.y,
    kind: b.kind,
    race: t.race ?? 0,
    theme: t.culture,
    age: era(g.nations[t.nation].knowledge),
    until: g.tick + years * 160,
  });
  if (g.ruins.length > maxRuins) g.ruins.shift();
}
// A town clears its own rubble first and puts the house back on the old spot.
export function rebuild(g: Game, t: Town, timber: number, reserve: number, spare = 0) {
  if (!g.ruins.length || t.stock[1] < timber + spare || t.stock[2] < 1 + reserve) return false;
  const k = g.ruins.findIndex((q) => Math.abs(q.x - t.x) <= 26 && Math.abs(q.y - t.y) <= 26);
  if (k < 0) return false;
  const q = g.ruins[k];
  if (!g.walk(q.x, q.y) || g.w.read(q.x, q.y) === 9) return false;
  g.ruins.splice(k, 1);
  const lone = q.kind >= 11 || q.kind === 8;
  if ((lone && has(t, q.kind)) || q.kind === 8 || (q.kind >= projectStart && q.kind < temple)) return false;
  if (t.houses.some((h) => (h.x - q.x) ** 2 + (h.y - q.y) ** 2 < 10)) return false;
  if (t.works?.some((h) => (h.x - q.x) ** 2 + (h.y - q.y) ** 2 < 10 || (lone && h.kind === q.kind))) return false;
  // Walls that still stand save half of the material and of the work.
  lay(t, q, q.kind === 9 || q.kind === 10 ? 1 : q.kind, Math.ceil(timber / 2), 1, 4);
  return true;
}
export function weather(g: Game) {
  if (g.tick % 40 || !g.ruins.length) return;
  g.ruins = g.ruins.filter(
    (q) =>
      q.until > g.tick &&
      g.walk(q.x, q.y) &&
      !g.towns.some((t) => t.pop && Math.abs(t.x - q.x) < 160 && t.houses.some((h) => Math.abs(h.x - q.x) < 3 && Math.abs(h.y - q.y) < 3)),
  );
}

export function validWalls(g: Game) {
  const whole = Number.isSafeInteger;
  return (
    Array.isArray(g.ruins) &&
    g.ruins.length <= maxRuins &&
    g.ruins.every(
      (q) =>
        !!q &&
        g.w.inside(q.x, q.y) &&
        [q.kind, q.age, q.until].every(whole) &&
        q.kind >= 1 &&
        q.kind < 256 &&
        !!races[q.race] &&
        [0, 1, 2].includes(q.theme) &&
        q.age >= 0 &&
        q.age < 40 &&
        q.until > g.tick - 40 &&
        q.until <= g.tick + 6400,
    ) &&
    g.towns.every(({ wall: a, cheer }) =>
      (cheer === undefined || (whole(cheer) && cheer >= 0 && cheer <= 100)) &&
      (a === undefined ||
        (!!a && [a.r, a.level, a.hp, a.work].every(whole) &&
          a.r >= 9 && a.r <= 18 && a.level >= 0 && a.level <= 3 &&
          a.hp >= 0 && a.hp <= strength(a.level) && a.work >= 0 && a.work < 60)),
    ) &&
    g.trips.every(
      (a) =>
        (a.muster === undefined || (whole(a.muster) && a.muster > 0)) &&
        (a.siege === undefined || (whole(a.siege) && a.siege > 0)) &&
        (a.retreat === undefined || a.retreat === true),
    )
  );
}
