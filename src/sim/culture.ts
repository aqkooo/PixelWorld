import type { Game, Town } from "./game";
import { has } from "./community";
import { faithOf, creedOf } from "./faith";
import { adultAge } from "./entities/people";
import { hash } from "./math/rng";
import { library, monument, passages, relicKinds, relicName, tongueName, topics } from "./registry/culture";
import { reservedStone } from "./projects";
import { lay, owed, planned } from "./works";
import { accessRoad, buildSite } from "./world/settlements";
import { lastEra } from "./registry/eras";

export type Tongue = { name: string; race: number; seed: number; root: number; born: number };
export type Book = {
  id: number;
  topic: number;
  author: string;
  tick: number;
  tongue: number;
  about: string; // a town, a hero, an era: whatever the book is on
};
export type Memorial = { tick: number; type: number; msg: string; at: number };
// The number of a relic never changes, whoever owns it.
export type Relic = {
  id: number;
  kind: number;
  seed: number;
  holder: number; // serial, or -1
  town: number; // treasury, or -1
  x: number;
  y: number;
  path: { tick: number; how: number; who: string }[];
};
export const maxTongues = 64,
  shelf = 12,
  maxRelics = 40;

// ---------- languages ----------
function coin(g: Game, race: number, root: number, seed: number) {
  if (g.tongues.length >= maxTongues) return -1;
  // Two tongues never share a name.
  let k = 0;
  while (g.tongues.some((t) => t.name === tongueName(seed, race)) && k++ < 40) seed = hash(seed, k, 5);
  g.tongues.push({ name: tongueName(seed, race), race, seed, root, born: g.tick });
  return g.tongues.length - 1;
}
export const rootOf = (g: Game, id: number) => {
  while (id >= 0 && g.tongues[id].root >= 0) id = g.tongues[id].root;
  return id;
};
export function speak(g: Game, t: Town, i: number, parent?: number) {
  if (parent !== undefined && g.towns[parent]?.tongue !== undefined) t.tongue = g.towns[parent].tongue;
  else {
    // Neighbours of one people already share a tongue.
    const kin = g.towns.find(
      (a) => a !== t && a.pop && a.tongue !== undefined && (a.race ?? 0) === (t.race ?? 0) &&
        (a.nation === t.nation || Math.hypot(a.x - t.x, a.y - t.y) < 60),
    );
    const id = kin?.tongue ?? coin(g, t.race ?? 0, -1, hash(i, t.x * 7 + t.y, g.w.c.seed));
    if (id >= 0) t.tongue = id;
  }
}
// One tongue, two dialects of one root, or strangers.
export function accord(g: Game, a: Town, b: Town) {
  if (a.tongue === undefined || b.tongue === undefined) return 0;
  return a.tongue === b.tongue ? 2 : rootOf(g, a.tongue) === rootOf(g, b.tongue) ? 1 : 0;
}
function adopt(g: Game, t: Town, id: number) {
  t.tongue = id;
  g.log(t, 15, "Новая речь · " + t.name + " · «" + g.tongues[id].name + "»");
}
// Traders carry words and copies of books along with the grain.
export function exchangeWords(g: Game, from: Town, to: Town) {
  if (from.tongue === undefined || to.tongue === undefined) return;
  if (from.tongue !== to.tongue && from.pop > to.pop * 1.5 && g.r.next() < 0.04) adopt(g, to, from.tongue);
  if (!from.books?.length || !has(to, library) || !accord(g, from, to) || g.r.next() > 0.15) return;
  const book = from.books[Math.floor(g.r.next() * from.books.length)];
  if ((to.books?.length ?? 0) < shelf && !to.books?.some((b) => b.id === book.id)) (to.books ??= []).push({ ...book });
}
function drift(g: Game, t: Town) {
  if (t.tongue === undefined) return;
  const seat = g.towns.find((a) => a.pop && a.nation === t.nation && a !== t);
  if (!seat || seat.tongue === undefined) return;
  const far = Math.hypot(seat.x - t.x, seat.y - t.y);
  if (seat.tongue === t.tongue) {
    if (far > 100 && g.tick - g.tongues[t.tongue].born > 1600 && g.r.next() < 0.12) {
      const id = coin(g, g.tongues[t.tongue].race, t.tongue, hash(t.x, t.y, g.tick));
      if (id >= 0) adopt(g, t, id);
    }
  } else if (far < 100 && seat.pop > t.pop && g.r.next() < 0.1) adopt(g, t, seat.tongue);
}
// ---------- books ----------
const scholar = (g: Game, i: number) => {
  let best = -1,
    top = 69;
  const { p } = g,
    t = g.towns[i];
  p.near(t.x, t.y, 24, (j) => {
    if (p.town[j] === i && p.age[j] >= adultAge && p.skill[j] > top) {
      top = p.skill[j];
      best = j;
    }
  });
  return best;
};
function write(g: Game, t: Town, i: number, level: number) {
  const s = t.stock;
  if (s[1] < 3 || s[5] < 1 || (t.books?.length ?? 0) >= shelf) return;
  const j = scholar(g, i);
  if (j < 0) return;
  const hero = g.heroes.find((h) => h.fame >= 30 && g.p.town[h.slot] === i),
    event = g.history.find((h) => [2, 3, 13].includes(h.type) && Math.hypot(h.x - t.x, h.y - t.y) < 60);
  const shelfOf = new Set(t.books?.map((b) => b.topic + b.about));
  const options: [number, string][] = [
    [1, String(level)],
    [4, t.name],
  ];
  if (event) options.push([0, event.msg]);
  if (hero) options.push([2, g.p.name(hero.slot)]);
  if (faithOf(g.nations[t.nation]) >= 55) options.push([3, String(creedOf(g, t.nation))]);
  const fresh = options.filter(([a, b]) => !shelfOf.has(a + b));
  if (!fresh.length) return;
  const [topic, about] = fresh[Math.floor(g.r.next() * fresh.length)];
  s[1]--;
  s[5]--;
  (t.books ??= []).push({ id: g.nextWork++, topic, author: g.p.name(j), tick: g.tick, tongue: t.tongue ?? 0, about });
  g.log(t, 15, "Книга · " + g.p.name(j) + " · " + t.name);
}
// ---------- the town's own calendar ----------
export function culture(g: Game, t: Town, i: number, level: number) {
  if (g.turn % 100) return;
  const s = t.stock,
    n = g.nations[t.nation];
  const raise = (kind: number, timber: number, stone: number) => {
    if (s[1] < timber + 3 + owed(t, 1) || s[2] < stone + 2 + owed(t, 2) + reservedStone(g, t)) return;
    const site = buildSite(g, t, kind);
    if (!site) return;
    t.houses.push({ ...site, kind, level: 1, hp: 100 });
    accessRoad(g, t, site, level);
    s[1] -= timber;
    s[2] -= stone;
    return site;
  };
  if (g.turn % 600 === 0) drift(g, t);
  const shelves = has(t, library);
  if (!shelves && t.books) {
    // What people have learned stays, the pages are gone.
    g.log(t, 15, "Книги погибли · " + t.name);
    delete t.books;
  }
  if (shelves) {
    if (g.turn % 400 === 0) write(g, t, i, level);
    if (g.laws.research && t.books) {
      let gain = 0;
      for (const b of t.books) if (t.tongue === undefined || rootOf(g, b.tongue) === rootOf(g, t.tongue)) gain += topics[b.topic].gain;
      n.knowledge = Math.min(lastEra * 100, n.knowledge + Math.min(2, Math.ceil(gain / 8)));
    }
  } else if (g.laws.projects && level >= 3 && t.pop >= 16 && t.houses.length >= 8 && !planned(t, library) && s[1] >= 10 + owed(t, 1) && s[2] >= 7 + owed(t, 2) + reservedStone(g, t)) {
    const site = buildSite(g, t, library);
    if (site) lay(t, site, library, 7, 5, 10);
  }
  if (t.memorial && !has(t, monument)) delete t.memorial;
  if (t.memorial) t.loyalty = Math.min(100, t.loyalty + 1);
  else if (g.turn % 200 === 0 && g.laws.projects && t.pop >= 12) {
    const deed = g.history.find(
      (h) =>
        g.tick - h.tick < 900 &&
        Math.hypot(h.x - t.x, h.y - t.y) < 40 &&
        (/^(Повержен|Восстание|Молитва услышана)/.test(h.msg) || (h.type === 11 && /Герой|Легенда/.test(h.msg)) || (h.type === 5 && +h.msg.split(" · ")[1] >= 4)),
    );
    const site = deed && raise(monument, 0, 5);
    if (deed && site) {
      t.memorial = { tick: deed.tick, type: deed.type, msg: deed.msg, at: g.tick };
      g.log(site, 15, "Памятник · " + t.name);
    }
  }
}
// ---------- relics ----------
export function forge(g: Game, kind: number, slot: number) {
  if (g.relics.length >= maxRelics) return;
  const { p } = g;
  // Every relic of the world has a name of its own.
  const taken = new Set(g.relics.map((r) => relicName(r.kind, r.seed)));
  let seed = hash(p.serial[slot], g.tick, 91);
  for (let k = 0; k < 60 && taken.has(relicName(kind, seed)); k++) seed = hash(seed, k, 7);
  const relic: Relic = {
    id: g.nextWork++,
    kind,
    seed,
    holder: p.serial[slot],
    town: -1,
    x: p.x[slot],
    y: p.y[slot],
    path: [],
  };
  pass(g, relic, 0, p.name(slot));
  g.relics.push(relic);
  g.log(relic, 15, "Реликвия · #" + kind + "/" + relic.seed + " · " + p.name(slot));
  g.fx(relic.x, relic.y, 6);
}
function pass(g: Game, r: Relic, how: number, who: string) {
  r.path.push({ tick: g.tick, how, who });
  if (r.path.length > 16) r.path.splice(1, 1);
}
export const relicOf = (g: Game, slot: number) => g.relics.find((r) => r.holder === g.p.serial[slot]);
function give(g: Game, r: Relic, slot: number, how: number) {
  r.holder = g.p.serial[slot];
  r.town = -1;
  pass(g, r, how, g.p.name(slot));
}
function store(g: Game, r: Relic, town: number, how = 2) {
  r.holder = -1;
  r.town = town;
  r.x = g.towns[town].x;
  r.y = g.towns[town].y;
  pass(g, r, how, g.towns[town].name);
}
export function bequeath(g: Game, i: number) {
  if (!g.relics.length) return;
  const { p } = g;
  for (const r of g.relics) {
    if (r.holder !== p.serial[i]) continue;
    r.x = p.x[i];
    r.y = p.y[i];
    let heir = -1;
    for (let j = 0; j < p.count; j++)
      if (p.hp[j] && p.parent[j] === p.serial[i] && (heir < 0 || p.age[j] > p.age[heir])) heir = j;
    if (heir >= 0) give(g, r, heir, 1);
    else if (g.towns[p.town[i]].pop) store(g, r, p.town[i]);
    else {
      r.holder = r.town = -1;
      pass(g, r, 5, g.towns[p.town[i]].name);
    }
  }
}
// The victors carry off what the treasury holds.
export function plunder(g: Game, lost: number, winner: number) {
  for (const r of g.relics) if (r.town === lost) store(g, r, winner, 3);
}
export function relics(g: Game) {
  if (g.tick % 16 || !g.relics.length) return;
  const { p } = g;
  for (const r of g.relics) {
    if (r.holder >= 0) {
      const i = g.p.serial.indexOf(r.holder);
      if (i < 0 || !p.hp[i]) {
        r.holder = -1;
        continue;
      }
      r.x = p.x[i];
      r.y = p.y[i];
      if (p.hp[i] < 100) p.hp[i] = Math.min(100, p.hp[i] + 1);
    } else if (r.town >= 0) {
      if (g.towns[r.town].pop) continue;
      pass(g, r, 5, g.towns[r.town].name);
      r.town = -1;
    } else {
      let finder = -1;
      p.near(r.x, r.y, 3, (i) => {
        if (finder < 0 && p.age[i] >= adultAge && !relicOf(g, i)) finder = i;
      });
      if (finder >= 0) give(g, r, finder, 4);
    }
  }
}
// ---------- saves ----------
const whole = (...v: number[]) => v.every(Number.isSafeInteger);
const word = (s: unknown, n = 200) => typeof s === "string" && s.length <= n;
export function validCulture(g: Game) {
  const said = (id: number | undefined) => id === undefined || !!g.tongues[id];
  return (
    whole(g.nextWork) &&
    g.nextWork >= 0 &&
    Array.isArray(g.tongues) &&
    g.tongues.length <= maxTongues &&
    g.tongues.every(
      (t, i) => !!t && word(t.name, 40) && [0, 1, 2, 3].includes(t.race) && whole(t.seed, t.root, t.born) && t.seed >= 0 && t.root >= -1 && t.root < i,
    ) &&
    g.towns.every(
      (t) =>
        said(t.tongue) &&
        (t.books === undefined ||
          (Array.isArray(t.books) &&
            t.books.length <= shelf &&
            t.books.every((b) => !!b && whole(b.id, b.topic, b.tick, b.tongue) && !!topics[b.topic] && word(b.author) && word(b.about, 400)))) &&
        (t.memorial === undefined || (!!t.memorial && whole(t.memorial.tick, t.memorial.type, t.memorial.at) && word(t.memorial.msg, 400))),
    ) &&
    Array.isArray(g.relics) &&
    g.relics.length <= maxRelics &&
    new Set(g.relics.map((r) => r?.id)).size === g.relics.length &&
    g.relics.every(
      (r) =>
        !!r &&
        whole(r.id, r.kind, r.seed, r.holder, r.town, r.x, r.y) &&
        !!relicKinds[r.kind] &&
        r.seed >= 0 &&
        g.w.inside(r.x, r.y) &&
        r.holder >= -1 &&
        r.town >= -1 &&
        r.town < g.towns.length &&
        Array.isArray(r.path) &&
        r.path.length <= 16 &&
        r.path.every((a) => !!a && whole(a.tick, a.how) && !!passages[a.how] && word(a.who)),
    )
  );
}

