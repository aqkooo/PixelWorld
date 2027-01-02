import { knows } from "./registry/discoveries";
import type { Game, Town } from "./game";
import { adultAge } from "./entities/people";
import { hash } from "./math/rng";
import { firehouse, school, services, serviceStart } from "./registry/services";
import { lay, owed, planned, roomFor } from "./works";
import { buildSite } from "./world/settlements";
import { heightAt } from "./world/rivers";
import { sites } from "./registry/projects";

export const has = (t: Town, kind: number) =>
  t.houses.some((b) => b.kind === kind && b.hp > 0);
export function housing(t: Town) {
  return (
    3 +
    (t.camp ? 12 : 0) +
    t.houses.reduce(
      (a, b) => a + (b.hp > 0 && [1, 9, 10].includes(b.kind) ? 4 * b.level : 0),
      0,
    )
  );
}
export function reserves(t: Town) {
  const store = t.houses.find((b) => b.kind === 3 && b.hp > 0);
  return (
    64 +
    8 * t.pop +
    (store ? store.level * (80 + 2 * t.pop) : 0) +
    (has(t, sites.smokehouse) ? 64 : 0) +
    (has(t, sites.silo) ? 240 : 0)
  );
}
// End-of-season spoilage and finite warehouse space keep crop failures relevant.
export function storeGoods(t: Town) {
  const capacity = reserves(t);
  for (let k = 0; k < t.stock.length; k++)
    t.stock[k] = Math.min(
      t.stock[k],
      k === 0 ? capacity : Math.ceil(capacity / 2),
    );
}
export function publicWorks(g: Game, t: Town, age: number) {
  const s = t.stock;
  if (age < 4 || t.houses.length < 8 || s[0] < t.pop || s[1] < 6 || s[2] < 4)
    return;
  const i = services.findIndex(
    ([, , minAge, minPop], j) =>
      age >= minAge && t.pop >= minPop && !has(t, serviceStart + j) && !planned(t, serviceStart + j),
  );
  if (i < 0 || !roomFor(t) || s[1] < 6 + owed(t, 1) || s[2] < 4 + owed(t, 2)) return;
  const kind = serviceStart + i,
    site = buildSite(g, t, kind);
  if (!site) return;
  lay(t, site, kind, 4, 3, 8);
}
export function fightFires(g: Game) {
  if (!g.w.fires.size) return;
  for (const t of g.towns) {
    if (!t.pop || (!has(t, firehouse) && !knows(g.nations[t.nation], "buckets")) || (!has(t, 4) && !has(t, sites.aqueduct)))
      continue;
    let budget = !has(t, firehouse) ? 2 : t.economy.power ? 8 : 3;
    const extinguish = (x: number, y: number) => {
      if (g.w.read(x, y) !== 9) return;
      g.w.write(x, y, 10, heightAt(g.w, x, y), 190, false);
      g.fx(x, y, 1);
      budget--;
    };
    if (g.w.fires.size < 1000) {
      for (const id of g.w.fires) {
        const x = id % 10000,
          y = Math.floor(id / 10000);
        if ((x - t.x) ** 2 + (y - t.y) ** 2 <= 18 ** 2) extinguish(x, y);
        if (!budget) break;
      }
    } else {
      for (let y = -18; y <= 18 && budget; y++)
        for (let x = -18; x <= 18 && budget; x++)
          if (x * x + y * y <= 18 ** 2) extinguish(t.x + x, t.y + y);
    }
  }
}

/** One deterministic pass per birth cycle. Selection does not depend on how
 * many cells of the world have been visited or the order of the spatial grid. */
export function parents(g: Game, due: number[]) {
  const p = g.p;
  const result = new Int32Array(g.towns.length).fill(-1);
  const best = new Uint32Array(g.towns.length);
  for (const i of due) best[i] = 0xffffffff;
  for (let i = 0; i < p.count; i++) {
    if (
      !best[p.town[i]] ||
      !p.hp[i] ||
      p.sick[i] ||
      p.hunger[i] ||
      p.age[i] < adultAge + 8 ||
      p.age[i] >= 4 * 61
    )
      continue;
    const j = p.town[i],
      // Couples come first, yet a town without any still raises children.
      priority = (hash(p.serial[i], g.tick, g.w.c.seed) >>> 1) + (p.mate[i] < 0 ? 0x7fffffff : 0);
    if (priority >= best[j]) continue;
    best[j] = priority;
    result[j] = i;
  }
  return result;
}

export function raiseChild(g: Game, t: Town, i: number) {
  const p = g.p,
    age = p.age[i];
  p.cargo[i] = 0;
  const studious = age >= 6 * 4;
  if (studious && g.tick % 40 < 4) {
    const gain = Math.min(2, t.books?.length ?? 0) + (has(t, school) ? (t.economy.signal ? 3 : 2) + Number(knows(g.nations[t.nation], "books")) : 0);
    p.skill[i] = Math.min(75, p.skill[i] + gain);
  }
  if (g.tick % 20 >= 4 && g.walk(p.targetX[i], p.targetY[i])) return;
  const atSchool =
    studious && (Math.floor(g.tick / 40) + p.serial[i]) % 2 === 0;
  const site = atSchool
    ? t.houses.find((b) => b.kind === school && b.hp > 0)
    : undefined;
  if (site && g.walk(site.x, site.y)) {
    p.targetX[i] = site.x;
    p.targetY[i] = site.y;
    return;
  }
  const r = studious ? 4 : 2;
  const h = hash(p.serial[i], Math.floor(g.tick / 20), 9);
  const x = t.x + (h % (2 * r + 1)) - r,
    y = t.y + ((h >>> 8) % (2 * r + 1)) - r;
  if (g.walk(x, y)) {
    p.targetX[i] = x;
    p.targetY[i] = y;
  } else {
    p.targetX[i] = t.x;
    p.targetY[i] = t.y;
  }
}
export function census(g: Game, town?: number) {
  const { p } = g;
  const result = {
    children: 0,
    adults: 0,
    elders: 0,
    hungry: 0,
    ill: 0,
    wounded: 0,
    skilled: 0,
    jobs: Array<number>(8).fill(0),
  };
  for (let i = 0; i < p.count; i++) {
    if (!p.hp[i] || (town !== undefined && p.town[i] !== town)) continue;
    if (p.age[i] < adultAge) result.children++;
    else {
      if (p.age[i] >= 65 * 4) result.elders++;
      else result.adults++;
      result.jobs[p.job[i]]++;
    }
    if (p.hp[i] < 75) result.wounded++;
    if (p.skill[i] >= 60) result.skilled++;
    if (p.sick[i]) result.ill++;
    if (p.hunger[i] > 10) result.hungry++;
  }
  return result;
}
