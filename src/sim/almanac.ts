import { asleep, bed, feelings } from "./daily";
import { labour, strength } from "./walls";
import { emblemOf } from "./registry/heraldry";
import type { Game, Town } from "./game";
import { census, housing, reserves } from "./community";
import { era } from "./registry/eras";
import { adultAge } from "./entities/people";
import { projectStatus } from "./projects";
import { campLife } from "./relief";
import { arrival } from "./exchange";
import { relicOf } from "./culture";
import { heroReport } from "./heroes";
import { creedOf, faithOf, fearOf } from "./faith";
import { temple } from "./registry/faith";

export const yearLength = 160;
export const maxSamples = 120;

// Snapshots use just aggregate numbers. Requests for a report never advance
// the random stream, create terrain or mutate the saved series.
export function measure(g: Game) {
  let people = 0,
    towns = 0,
    food = 0,
    modern = 0,
    smog = 0;
  const nations = new Set<number>();
  for (const t of g.towns)
    if (t.pop) {
      towns++;
      people += t.pop;
      food += t.stock[0];
      smog += t.economy.smog * t.pop;
      modern += t.economy.ai;
      nations.add(t.nation);
    }
  return {
    tick: g.tick,
    people,
    towns,
    realms: nations.size,
    food,
    animals: g.animals.length,
    pollution: people ? Math.round(smog / people) : 0,
    modern,
    paths: g.links.length,
  };
}
export type Sample = ReturnType<typeof measure>;
export function record(g: Game) {
  if (g.tick % (yearLength / 4)) return;
  if (g.series.length >= maxSamples) g.series.shift();
  g.series.push(measure(g));
}
export function validSeries(series: Sample[], g: Game) {
  if (!Array.isArray(series) || series.length > maxSamples) return false;
  const keys: (keyof Sample)[] = [
    "tick",
    "people",
    "towns",
    "realms",
    "food",
    "animals",
    "pollution",
    "modern",
    "paths",
  ];
  return series.every(
    (s, i) =>
      s &&
      keys.every((k) => Number.isSafeInteger(s[k]) && s[k] >= 0) &&
      s.tick <= g.tick &&
      (!i || s.tick > series[i - 1].tick) &&
      s.people <= 65536 &&
      s.realms <= s.towns &&
      s.modern <= s.towns &&
      s.pollution <= 100,
  );
}
export function citizen(g: Game, index: number) {
  const p = g.p;
  const name = p.name(index),
    serial = p.serial[index],
    town = p.town[index];
  return {
    name,
    serial,
    town,
    age: Math.floor(p.age[index] / 4),
    job: p.age[index] < adultAge ? -1 : p.job[index],
    health: p.hp[index],
    sick: !!p.sick[index],
    mood: p.mood[index],
    feelings: p.hp[index] ? feelings(g, index) : [],
    asleep: !!p.hp[index] && !!asleep(g, index),
    bedtime: !!p.hp[index] && !!bed(g, index),
    hungry: p.hunger[index] > 10,
    skill: p.skill[index],
    trait: p.trait[index],
    race: p.race[index],
    gene: p.gene[index],
    clan: p.clan[index] ? p.clan[index] - 1 : -1,
    spell: p.markUntil[index] > g.tick ? p.mark[index] : 0,
    bitten: p.sick[index] === 2,
    hero: heroReport(g, index),
    relic: relicOf(g, index),
    cargo: p.cargo[index],
    mayor: g.towns[town].mayor === index,
    leader: g.nations[g.towns[town].nation].king === index,
  };
}
export function family(g: Game, i: number) {
  const p = g.p,
    serial = p.serial[i],
    father = p.parent[i],
    children: ReturnType<typeof citizen>[] = [];
  let parent: ReturnType<typeof citizen> | undefined;
  for (let j = 0; j < p.count; j++) {
    if (p.serial[j] === father) parent = citizen(g, j);
    if (p.parent[j] === serial) children.push(citizen(g, j));
  }
  return {
    parent,
    parentName: father >= 0 ? p.nameOf(father, p.race[i]) : undefined,
    children,
  };
}
// A serial is the stable handle used by the UI. A dead person's slot can
// be reused between two clicks after the first 65,536 births.
export function lookup(g: Game, serial: number) {
  if (!Number.isInteger(serial) || serial < 0 || serial >= g.p.nextSerial)
    return -1;
  const i = g.p.serial.indexOf(serial);
  return i >= 0 && i < g.p.count ? i : -1;
}
export function townReport(g: Game, id: number) {
  const t: Town = g.towns[id],
    n = g.nations[t.nation];
  return {
    id,
    name: t.name,
    realm: n.name,
    color: n.color,
    emblem: emblemOf(n, t.nation),
    nation: t.nation,
    age: era(n.knowledge),
    favourite: n.star,
    pop: t.pop,
    x: t.x,
    y: t.y,
    houses: t.houses.filter((b) => b.hp > 0).length,
    loyalty: t.loyalty,
    soldiers: t.soldiers,
    food: t.stock[0],
    capacity: housing(t),
    storage: reserves(t),
    stock: [...t.stock],
    economy: { ...t.economy },
    culture: t.culture,
    race: t.race ?? 0,
    breed: t.breed ?? -1,
    strain: t.strain ?? -1,
    cheer: t.cheer ?? 60,
    wall: t.wall ? { ...t.wall, max: strength(t.wall.level), need: labour(t.wall.level + 1) } : undefined,
    gold: n.gold,
    faith: faithOf(n),
    fear: fearOf(n),
    creed: creedOf(g, t.nation),
    prayer: t.prayer?.wish,
    tongue: t.tongue ?? -1,
    speech: t.tongue === undefined ? "" : g.tongues[t.tongue].name,
    books: t.books ?? [],
    memorial: t.memorial,
    relics: g.relics.filter((r) => r.town === id),
    services: t.houses
      .filter((b) => b.hp > 0 && b.kind >= 11 && b.kind < temple)
      .map((b) => b.kind),
    mayor: t.pop ? g.p.name(t.mayor) : "",
    ruler: t.pop ? g.p.name(n.king) : "",
    port: !!t.port,
    camp: t.camp
      ? {
          ...t.camp,
          remaining: Math.max(0, t.camp.start + campLife - g.tick),
          inbound: g.trips
            .filter((a) => a.target === id && a.aid)
            .map((a) => ({
              from: g.towns[a.source].name,
              mode: a.mode ?? 0,
              left: a.route.length,
              eta: arrival(g, g.towns[a.source], a.mode ?? 0, a.route.length, !!a.seaLeg),
              sea: a.kind.includes("Флот"),
            })),
          relief: g.laws.relief,
        }
      : undefined,
    project: t.project
      ? { ...t.project, status: projectStatus(g, t, t.project) }
      : undefined,
  };
}
export type TownReport = ReturnType<typeof townReport>;
export type Citizen = ReturnType<typeof citizen>;
export function roster(g: Game, id: number) {
  const residents: Citizen[] = [];
  const p = g.p;
  for (let i = 0; i < p.count; i++)
    if (p.hp[i] && p.town[i] === id) residents.push(citizen(g, i));
  return { id, residents, demographic: census(g, id) };
}
export function almanac(g: Game) {
  const now = measure(g);
  const series = g.series.filter((s) => s.tick !== g.tick).concat(now);
  const towns: TownReport[] = [];
  g.towns.forEach((t, i) => {
    if (t.pop) towns.push(townReport(g, i));
  });
  const links = g.links.map(({ from, to, mode, sea, deliveries, volume }) => ({
    from,
    to,
    mode,
    sea,
    deliveries,
    volume,
    first: g.towns[from].name,
    last: g.towns[to].name,
  }));
  return {
    series,
    now,
    towns,
    links,
    census: census(g),
    relics: g.relics,
    tongues: g.tongues.map((a, id) => {
      const home = g.towns.filter((t) => t.pop && t.tongue === id);
      return { ...a, id, towns: home.length, people: home.reduce((n, t) => n + t.pop, 0) };
    }),
    clans: g.clans.map((c) => {
      const i = lookup(g, c.chief);
      return { ...c, name: i >= 0 ? citizen(g, i) : undefined };
    }),
    favourites: g.p.stars.map((i) => citizen(g, i)),
    ships: g.trips.filter(
      (a) =>
        a.kind.includes("Флот") || a.kind === "Корабль" || a.kind === "Рыбаки",
    ).length,
    armies: g.trips.filter((a) => a.kind.includes("Армия")).length,
    fires: g.w.fires.size,
    disasters: g.hazards.length + g.cyclones.length + g.surges.length,
  };
}
export type Report = ReturnType<typeof almanac>;
export type Roster = ReturnType<typeof roster>;
