import type { Game, Town } from "./game";
import { gene, genes } from "./registry/genes";

// Blessings and curses wear off. Each cancels the other.
export const blessing = 1,
  curse = 2,
  spell = 960;
export const maxClans = 40;
export type Clan = {
  id: number; // serial of the founder
  born: number;
  size: number;
  peak: number;
  chief: number; // serial
  town: number;
};
export function enchant(g: Game, i: number, kind: number) {
  const { p } = g;
  p.mark[i] = kind;
  p.markUntil[i] = g.tick + spell;
}
export const marked = (g: Game, i: number) => (g.p.markUntil[i] > g.tick ? g.p.mark[i] : 0);

// A child takes after its parent, now and then in an unexpected way.
export function descend(g: Game, t: Town, parent: number, child: number, other = -1) {
  const { p, r } = g;
  let bits = 0;
  // What both parents have almost always stays in the family.
  const pool = p.gene[parent] | (other < 0 ? 0 : p.gene[other]);
  if (pool)
    genes.forEach((a, k) => {
      if (pool & (1 << k) && r.next() < a.keep) bits |= 1 << k;
    });
  if (t.breed !== undefined && r.next() < 0.55) bits |= 1 << t.breed;
  if (g.laws.mutations && r.next() < 0.012 * (g.wonder ? 6 : 1)) bits |= mutate(g, bits);
  p.gene[child] = bits;
  if (!p.clan[parent]) p.clan[parent] = p.serial[parent] + 1;
  p.clan[child] = p.clan[parent];
}
export function mutate(g: Game, bits: number) {
  const fresh = genes.map((_, k) => 1 << k).filter((b) => !(bits & b));
  return fresh.length ? fresh[Math.floor(g.r.next() * fresh.length)] : 0;
}
// Families and subspecies are counted for the whole world twice in five years.
export function dynasties(g: Game) {
  if (g.tick % 400) return;
  const { p } = g;
  const size = new Map<number, { n: number; chief: number; best: number }>();
  const counts = g.towns.map(() => new Uint16Array(genes.length));
  for (let i = 0; i < p.count; i++) {
    if (!p.hp[i]) continue;
    if (p.gene[i])
      for (let k = 0; k < genes.length; k++) if (p.gene[i] & (1 << k)) counts[p.town[i]][k]++;
    if (!p.clan[i]) continue;
    const id = p.clan[i] - 1;
    let a = size.get(id);
    if (!a) size.set(id, (a = { n: 0, chief: i, best: -1 }));
    a.n++;
    const t = g.towns[p.town[i]];
    const rank = (g.nations[t.nation].king === i ? 9999 : t.mayor === i ? 4999 : 0) + p.age[i];
    if (rank > a.best) {
      a.best = rank;
      a.chief = i;
    }
  }
  const known = new Map(g.clans.map((c) => [c.id, c]));
  const top = [...size]
    .filter(([id, a]) => a.n >= (known.has(id) ? 2 : 5))
    .sort((a, b) => b[1].n - a[1].n || a[0] - b[0])
    .slice(0, maxClans);
  const gone = new Set(known.keys());
  g.clans = top.map(([id, a]) => {
    gone.delete(id);
    const old = known.get(id),
      town = p.town[a.chief];
    // Only a large family makes the news.
    if (a.n >= 10 && (old?.peak ?? 0) < 10) g.log(g.towns[town], 14, "Клан возвысился · #" + id + " · " + g.towns[town].name);
    return {
      id,
      born: old?.born ?? g.tick,
      size: a.n,
      peak: Math.max(old?.peak ?? 0, a.n),
      chief: p.serial[a.chief],
      town,
    };
  });
  for (const id of gone) {
    const c = known.get(id)!;
    if (c.peak >= 12 && (size.get(id)?.n ?? 0) < 2) g.log(g.towns[c.town], 14, "Клан угас · #" + id);
  }
  g.towns.forEach((t, i) => {
    if (!t.pop) return;
    let strain = -1,
      most = t.pop / 2;
    counts[i].forEach((n, k) => {
      if (n >= 6 && n >= most) {
        most = n;
        strain = k;
      }
    });
    if (strain === (t.strain ?? -1)) return;
    if (strain < 0) delete t.strain;
    else {
      t.strain = strain;
      g.log(t, 14, "Новый подвид · @" + strain + " · " + t.name);
    }
  });
}
// Moves residents to another place in one go. Nobody is copied or lost: they
// join the nearest town, or found their own when the land is empty.
export function relocate(g: Game, folk: number[], x: number, y: number) {
  const { p } = g;
  folk = folk.filter((i) => p.hp[i]);
  if (!folk.length || !g.walk(x, y)) return 0;
  const spots: [number, number][] = [];
  for (let r = 0; r < 9 && spots.length < folk.length; r++)
    for (let v = -r; v <= r; v++)
      for (let u = -r; u <= r; u++)
        if (Math.max(Math.abs(u), Math.abs(v)) === r && g.walk(x + u, y + v)) spots.push([x + u, y + v]);
  const near = g.nearest({ x, y }),
    t = g.towns[near],
    d = t ? Math.hypot(t.x - x, t.y - y) : Infinity;
  const first = g.towns[p.town[folk[0]]];
  if (d > 40 && folk.length >= 4) {
    const nation = first.nation;
    depart(g, folk);
    g.found(x, y, folk.length, nation, p.race[folk[0]], folk);
  } else if (d <= 40) {
    const guests = folk.filter((i) => p.town[i] !== near);
    if (guests.length) depart(g, guests);
    for (const i of guests) p.town[i] = near;
    t.pop += guests.length;
  }
  folk.forEach((i, k) => {
    const [u, v] = spots[k % spots.length];
    p.move(i, u, v);
    p.cargo[i] = p.safeUntil[i] = 0;
    p.targetX[i] = g.towns[p.town[i]].x;
    p.targetY[i] = g.towns[p.town[i]].y;
  });
  g.fx(x, y, 5);
  return folk.length;
}
// Successors are chosen only after everybody has left, among those who stay.
function depart(g: Game, folk: number[]) {
  const { p } = g,
    health = folk.map((i) => p.hp[i]),
    towns = new Set(folk.map((i) => p.town[i]));
  for (const i of folk) {
    g.towns[p.town[i]].pop--;
    p.hp[i] = 0;
  }
  for (const id of towns) {
    const t = g.towns[id];
    if (!t.pop) g.desert(t, id);
    for (const i of folk)
      if (t.mayor === i || (p.town[i] === id && g.nations[t.nation].king === i)) g.succeed(t, i);
  }
  folk.forEach((i, k) => (p.hp[i] = health[k]));
}
export function validLineage(g: Game, clans: Clan[]) {
  return (
    Array.isArray(clans) &&
    clans.length <= maxClans &&
    clans.every(
      (c) =>
        !!c &&
        [c.id, c.born, c.size, c.peak, c.chief, c.town].every((n) => Number.isSafeInteger(n) && n >= 0) &&
        c.id < g.p.nextSerial &&
        c.chief < g.p.nextSerial &&
        !!g.towns[c.town],
    )
  );
}
export const validBreeds = (g: Game) =>
  g.towns.every((t) =>
    [t.breed, t.strain].every((k) => k === undefined || (Number.isInteger(k) && !!genes[k])),
  );
export { gene };
