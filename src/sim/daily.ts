import type { Game, House, Town } from "./game";
import type { Point } from "./nature";
import { adultAge } from "./entities/people";
import { darkness, solarAngle } from "./solar";
import { hash } from "./math/rng";
import { has, housing } from "./community";
import { library, monument } from "./registry/culture";
import { temple } from "./registry/faith";
import { park } from "./registry/services";
import { blessing, curse } from "./lineage";
import { grieving, household } from "./couples";

// ---------- sleep ----------
type Feeling = [number, string, string];
type Night = { dark: number; alarm: boolean; homes: House[]; feelings?: Feeling[] };
// What the night looks like for a town. It follows from the state of the world
// alone, so it is worked out again whenever the tick changes and never saved.
const nights = new WeakMap<Game, { tick: number; towns: Map<number, Night> }>();
const dwellings = new Set([1, 9, 10]);

export function inDanger(g: Game, t: Town, id: number) {
  return (
    g.undead.some((z) => Math.abs(z.x - t.x) < 26 && Math.abs(z.y - t.y) < 26) ||
    g.trips.some((a) => a.target === id && (a.round || a.siege)) ||
    g.dragons.some((d) => d.goal === id && d.mood === 2) ||
    g.titans.some((q) => Math.abs(q.x - t.x) < 40 && Math.abs(q.y - t.y) < 40) ||
    g.hazards.some((h) => Math.hypot(h.x - t.x, h.y - t.y) < h.r + 30)
  );
}
function night(g: Game, id: number) {
  let memo = nights.get(g);
  if (!memo || memo.tick !== g.tick) nights.set(g, (memo = { tick: g.tick, towns: new Map() }));
  let a = memo.towns.get(id);
  if (!a) {
    const t = g.towns[id],
      // Polar nights last for months. People there still keep to the clock.
      late = g.w.c.template !== 6 || solarAngle(g.tick, (t.x + 0.5) / g.w.c.width) < -0.45,
      dark = late ? darkness(g.w.c, g.tick, t.x + 0.5, t.y + 0.5) : 0;
    a = {
      dark,
      alarm: dark > 0.3 && inDanger(g, t, id),
      homes: dark > 0.3 ? t.houses.filter((h) => dwellings.has(h.kind) && h.hp > 0 && g.walk(h.x, h.y)) : [],
    };
    memo.towns.set(id, a);
  }
  return a;
}
// One of n houses for a resident. When a new house is added at the end of the
// list, only its own share of people moves in and the rest keep their homes.
export function share(who: number, n: number) {
  let home = 0,
    next = 0,
    key = who;
  while (next < n) {
    home = next;
    key = hash(key, home, 71);
    next = Math.floor((home + 1) * (4294967296 / (key + 1)));
  }
  return home;
}
// Where a resident sleeps right now, or nothing when they are up.
export function bed(g: Game, i: number): (Point & { indoors: boolean }) | undefined {
  if (!g.laws.sleep) return;
  const { p } = g,
    id = p.town[i],
    a = night(g, id),
    who = p.serial[i];
  // People turn in one after another. Every second warrior keeps watch.
  if (a.dark < 0.55 || a.dark < 0.55 + (household(g, i) % 8) * 0.05 || a.alarm || i === g.avatar?.slot) return;
  if (p.job[i] === 6 && p.age[i] >= adultAge && who % 2 === 0) return;
  const t = g.towns[id];
  if (a.homes.length) {
    const h = a.homes[share(household(g, i), a.homes.length)];
    return { x: h.x, y: h.y, indoors: true };
  }
  const x = t.x + (who % 7) - 3,
    y = t.y + ((who >> 3) % 5) - 2;
  return g.walk(x, y) ? { x, y, indoors: false } : { x: p.x[i], y: p.y[i], indoors: false };
}
export function asleep(g: Game, i: number) {
  const b = bed(g, i);
  return b && b.x === g.p.x[i] && b.y === g.p.y[i] ? b : undefined;
}

// ---------- mood ----------
export const calm = 50;
export const moods: [string, string][] = [
  ["Отчаяние", "Despair"],
  ["Грусть", "Sad"],
  ["Спокойствие", "Calm"],
  ["Довольство", "Content"],
  ["Счастье", "Happy"],
];
export const moodColors = ["#4668c8", "#7fa0d6", "#b9b39a", "#e2b84a", "#ffe066"];
export const moodOf = (n: number) => Math.min(4, Math.floor(n / 20));
// What the whole town feels. It is the same for everybody, so it is worked out
// once per town and tick.
function common(g: Game, id: number): Feeling[] {
  const a = night(g, id);
  if (a.feelings) return a.feelings;
  const t = g.towns[id],
    n = g.nations[t.nation],
    room = housing(t) >= t.pop,
    out: Feeling[] = [];
  const add = (when: unknown, by: number, ru: string, en: string) => {
    if (when) out.push([by, ru, en]);
  };
  add(room, 5, "свой дом", "a home");
  add(!room, -8, "тесно", "no room");
  add(n.tax === 0, 5, "низкие налоги", "low taxes");
  add(n.tax === 2, -9, "высокие налоги", "high taxes");
  add(t.economy.smog > 50, -8, "смог", "smog");
  add(has(t, park), 5, "парк", "a park");
  add(has(t, temple), 3, "храм", "a temple");
  add(has(t, library) || has(t, monument), 3, "книги и памятники", "books and monuments");
  add(inDanger(g, t, id), -20, "враг рядом", "an enemy nearby");
  return (a.feelings = out);
}
// Everything that lifts or weighs on a resident today. The card shows the same
// list that moves the number.
export function feelings(g: Game, i: number): Feeling[] {
  const { p } = g,
    t = g.towns[p.town[i]],
    out = common(g, p.town[i]).slice();
  const add = (when: unknown, by: number, ru: string, en: string) => {
    if (when) out.push([by, ru, en]);
  };
  add(p.hunger[i] > 10, -28, "голод", "hunger");
  add(p.hunger[i] <= 10 && t.stock[0] > t.pop * 2, 8, "еды вдоволь", "plenty of food");
  add(p.sick[i], -18, "болезнь", "illness");
  add(p.hp[i] < 50, -12, "раны", "wounds");
  add(p.mate[i] >= 0, 4, "вместе с любимым человеком", "life with a partner");
  add(grieving(g, i), -12, "траур", "mourning");
  add(p.mark[i] === blessing && p.markUntil[i] > g.tick, 22, "благословение", "a blessing");
  add(p.mark[i] === curse && p.markUntil[i] > g.tick, -28, "проклятие", "a curse");
  return out;
}
export function feel(g: Game, i: number) {
  const { p } = g;
  let goal = calm;
  for (const [by] of feelings(g, i)) goal += by;
  goal = Math.max(0, Math.min(100, goal));
  const gap = goal - p.mood[i];
  p.mood[i] += Math.sign(gap) * Math.min(Math.abs(gap), 6);
}
export function stir(g: Game, i: number, by: number) {
  g.p.mood[i] = Math.max(0, Math.min(100, g.p.mood[i] + by));
}
// The whole town shares a victory or a defeat.
export function rouse(g: Game, id: number, by: number) {
  const t = g.towns[id];
  g.p.near(t.x, t.y, 26, (i) => g.p.town[i] === id && stir(g, i, by));
}
// Parents, children and the clan mourn. Only those who live near can know.
export function mourn(g: Game, i: number) {
  const { p } = g;
  p.near(p.x[i], p.y[i], 26, (j) => {
    if (j === i) return;
    if (p.parent[j] === p.serial[i] || p.second[j] === p.serial[i] || p.serial[j] === p.parent[i] || p.serial[j] === p.second[i]) stir(g, j, -30);
    else if (p.clan[i] && p.clan[j] === p.clan[i]) stir(g, j, -5);
  });
}
// Average mood of every town. Its people, not its mayor, decide on loyalty.
export function spirits(g: Game) {
  if (g.tick % 100) return;
  const { p } = g,
    sum = new Float64Array(g.towns.length),
    n = new Uint32Array(g.towns.length);
  for (let i = 0; i < p.count; i++)
    if (p.hp[i]) {
      sum[p.town[i]] += p.mood[i];
      n[p.town[i]]++;
    }
  g.towns.forEach((t, k) => {
    if (n[k]) t.cheer = Math.round(sum[k] / n[k]);
  });
}
