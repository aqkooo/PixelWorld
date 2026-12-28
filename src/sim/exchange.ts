import { knows } from "./registry/discoveries";
import type { Game, Town, Trip } from "./game";
import { delivery } from "./story";
import type { Point } from "./nature";
import { era } from "./registry/eras";
import { line } from "./registry/tools";
import { journey, type Journey } from "./world/navigation";
import { heightAt } from "./world/rivers";
import { has } from "./community";
import { station } from "./registry/services";
import { grudge, races } from "./registry/races";
import { kinship } from "./faith";

export type Link = {
  from: number;
  to: number;
  via: Point[];
  mode: number;
  sea: boolean;
  berths?: [number, number];
  last: number;
  deliveries: number;
  volume: number;
};
export const maxLinks = 512;
export const connects = (l: Link, a: number, b: number) =>
  (l.from === a && l.to === b) || (l.from === b && l.to === a);
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const crossing = (g: Game, t: Town, b: Town, level: number) => {
  if (level < 4 || t.stock[1] < 4 || distance(t, b) > 180 || !g.laws.highways)
    return;
  // Fund only an uninterrupted, narrow river crossing, never an ocean causeway.
  const span: Point[] = [];
  let blocked = false,
    finished = false;
  line(t.x, t.y, b.x, b.y, (x, y) => {
    if (g.w.read(x, y) === 21) {
      if (finished || span.length >= 5) blocked = true;
      span.push({ x, y });
    } else {
      if (!g.walk(x, y)) blocked = true;
      if (span.length) finished = true;
    }
  });
  if (!span.length || blocked || !finished || t.stock[1] < span.length * 2)
    return;
  t.stock[1] -= span.length * 2;
  for (const q of span) g.w.write(q.x, q.y, 24, 110, undefined, false);
  g.log(span[0], 4, "Мост · " + t.name + " ↔ " + b.name);
};
function remember(g: Game, a: Trip, sea: boolean) {
  let l = g.links.find((v) => connects(v, a.source, a.target));
  const via: Point[] = [];
  const berths: [number, number] | undefined = a.seaLeg ? [0, 0] : undefined;
  // Store turns, not a second copy of every single cell of the caravan.
  let prev: Point | undefined,
    dx = 0,
    dy = 0;
  for (let k = a.route.length - 1; k >= 0; k--) {
    const q = a.route[k];
    if (prev) {
      const x = q.x - prev.x,
        y = q.y - prev.y;
      const board = a.seaLeg?.[1] === k + 1;
      const land = a.seaLeg?.[0] === k + 1;
      if (board && berths) berths[0] = via.length;
      if (land && berths) berths[1] = via.length;
      if (board || land || x !== dx || y !== dy) via.push(prev);
      dx = x;
      dy = y;
    }
    prev = q;
  }
  if (prev) via.push(prev);
  const start = g.towns[a.source];
  if (!via.length || via[0].x !== start.x || via[0].y !== start.y) {
    via.unshift({ x: start.x, y: start.y });
    if (berths) {
      berths[0]++;
      berths[1]++;
    }
  }
  if (!l) {
    if (g.links.length >= maxLinks) {
      const oldest = g.links.reduce((a, b) => (a.last < b.last ? a : b));
      g.links.splice(g.links.indexOf(oldest), 1);
    }
    l = {
      from: a.source,
      to: a.target,
      mode: 0,
      via: [],
      sea: false,
      last: 0,
      deliveries: 0,
      volume: 0,
    };
    g.links.push(l);
  }
  Object.assign(l, {
    from: a.source,
    to: a.target,
    via,
    berths,
    mode: a.mode ?? 0,
    sea,
    last: g.tick,
  });
}
export function pave(g: Game, a: Trip, m: number) {
  if (
    !g.laws.highways ||
    a.mode === 3 ||
    a.kind !== "Караван" ||
    ![3, 4, 5, 8, 10, 15, 16, 20, 25, 26].includes(m)
  )
    return;
  const t = g.towns[a.source],
    level = era(g.nations[t.nation].knowledge);
  // Roads grow along paths actually used. Protect ore, levees and water. A
  // trip spends its own road budget in the two towns' local region.
  const k = a.y * 10000 + a.x;
  const uses = (g.traffic[k] = Math.min(15, (g.traffic[k] ?? 0) + 1));
  let next = m;
  if (uses >= 4 && level >= 6 && t.stock[2] > 6) {
    next = 17;
    if (uses === 4 && k % 6 === 0) t.stock[2]--;
  } else if (uses >= 2 && m !== 5) next = 16;
  if (next !== m)
    g.w.write(a.x, a.y, next, heightAt(g.w, a.x, a.y), undefined, false);
}
export function deliver(g: Game, a: Trip) {
  delivery(g, a);
  const t = g.towns[a.source],
    b = g.towns[a.target];
  if (a.freight) b.economy[a.freight] += a.power;
  else b.stock[0] += a.power;
  g.nations[t.nation].gold += (a.freight ? 3 : 1) + Number(knows(g.nations[t.nation], "coins"));
  const l = g.links.find((v) => connects(v, a.source, a.target));
  if (l) {
    l.last = g.tick;
    l.deliveries++;
    l.volume += a.power;
  }
  if (!l || l.deliveries === 1 || l.deliveries % 20 === 0)
    g.log(b, 4, t.name + " → " + b.name);
}
export const packageSize = [16, 4, 2] as const;
export function travelSpeed(
  g: Game,
  t: Town,
  mode: number,
  commercial: boolean,
  sea = false,
) {
  return (
    [1, 4, 6, 14][mode] +
    (commercial && sea && knows(g.nations[t.nation], "compass") ? 2 : 0) +
    (mode === 1 && knows(g.nations[t.nation], "express") ? 2 :
     mode === 2 && knows(g.nations[t.nation], "asphalt") ? 3 :
     mode === 3 && knows(g.nations[t.nation], "airways") ? 5 : 0) +
    (mode === 1 && has(t, station) ? 3 : 0) +
    (commercial
      ? +(g.nations[t.nation].knowledge >= 600) + t.economy.ai * 2
      : 0)
  );
}
export function arrival(g: Game, t: Town, mode: number, length: number, sea = false) {
  // Travel consumes a path every third tick. The following pass unloads it.
  const speed = travelSpeed(g, t, mode, true, sea);
  return (Math.ceil(length / speed) + 1) * 3 - (g.tick % 3);
}
export function refund(g: Game, a: Trip) {
  const t = g.towns[a.source];
  if (a.kind.includes("Караван") && t.pop) {
    if (a.aid) {
      for (const [i, n] of packageSize.entries()) t.stock[i] += n;
    } else if (a.freight) t.economy[a.freight] += a.power;
    else t.stock[0] += a.power;
  }
}
export function pruneLinks(g: Game) {
  g.links = g.links.filter((l) => {
    const a = g.towns[l.from],
      b = g.towns[l.to];
    return (
      a.pop &&
      b.pop &&
      g.relation(a.nation, b.nation) !== 3 &&
      (g.tick - l.last < 1500 ||
        g.trips.some((u) => connects(l, u.source, u.target)))
    );
  });
}
function choose(g: Game, t: Town, i: number) {
  const n = g.nations[t.nation],
    trait = g.p.trait[n.king];
  const others = g.towns
    .map((b, id) => ({ b, id, d: distance(t, b) }))
    .filter(({ b }) => b !== t && b.pop)
    .sort((a, b) => a.d - b.d);
  if (g.laws.diplomacy && g.turn % 600 === 0) {
    const near = others.find(({ b }) => t.nation !== b.nation);
    if (near && i < near.id) {
      const other = g.nations[near.b.nation];
      const score =
        g.r.next() +
        (trait === 3 ? 0.35 : trait === 4 ? -0.22 : 0) +
        (n.culture === other.culture ? 0.16 : 0) -
        grudge(n.race, other.race) * 0.55 +
        kinship(g, t.nation, near.b.nation) -
        (near.d < 80 ? 0.12 : 0);
      g.relation(
        t.nation,
        near.b.nation,
        score < 0.23 ? 3 : score < 0.45 ? 0 : score < 0.82 ? 1 : 2,
      );
    }
  }
  const active = g.trips.filter(
    (a) => a.source === i && a.target !== i && a.target >= 0,
  );
  const possible = others.filter(
    ({ b, id }) =>
      g.relation(b.nation, t.nation) && !active.some((a) => a.target === id),
  );
  const combat = possible.filter(
    ({ b }) => g.relation(t.nation, b.nation) === 3,
  );
  const commercial = possible.filter(
    ({ b }) => g.relation(t.nation, b.nation) !== 3,
  );
  const canFight = has(t, 6) && t.soldiers > 0 && combat.length;
  if (canFight && (g.turn % 300 !== 0 || !commercial.length)) return combat[0];
  if (active.length >= 3 || !commercial.length) return;
  // Rotate partners, favouring a hungry neighbour or a poorly supplied ally.
  const aid = commercial.find(
    ({ b }) => b.stock[0] < b.pop * 2 && t.stock[0] > t.pop * 4 + 10,
  );
  return (
    aid ??
    commercial[(Math.floor(g.turn / 100) + i) % Math.min(4, commercial.length)]
  );
}
export function dispatch(g: Game, t: Town, i: number) {
  const dest = choose(g, t, i);
  if (!dest) return;
  const { b: other, id: j, d } = dest,
    n = g.nations[t.nation],
    b = g.nations[other.nation],
    s = t.stock;
  const rel = g.relation(t.nation, other.nation),
    war = rel === 3,
    level = era(n.knowledge);
  if (g.laws.research && rel === 2 && n !== b && n.knowledge > b.knowledge)
    b.knowledge += Math.min(
      t.economy.signal ? 15 : 3,
      n.knowledge - b.knowledge,
      99 - (b.knowledge % 100),
    );
  if (!war && (!g.laws.trade || s[0] < 12 || s[0] < t.pop * 2)) return;
  const airport = (a: Town) => has(a, 14) && a.economy.power > 0;
  const fly =
    !war &&
    d >= 130 &&
    level >= 11 &&
    airport(t) &&
    airport(other) &&
    t.economy.oil >= (knows(g.nations[t.nation], "propeller") ? 1 : 2);
  if (!fly && !war) crossing(g, t, other, level);
  if (!fly && d > 2000 && !t.port) return;
  const { path, seaLeg }: Journey = fly
    ? { path: [] }
    : journey(g.w, t, other, war);
  if (fly) line(other.x, other.y, t.x, t.y, (x, y) => path.push({ x, y }));
  if (!path.length) return;
  const sea = !!seaLeg;
  const rail = has(t, station) && has(other, station) && t.economy.coal > 0;
  const mode = fly
    ? 3
    : sea || war
      ? 0
      : rail
        ? 1
        : level >= 10 && t.economy.oil
          ? 2
          : level >= 8 && t.economy.coal
            ? 1
            : 0;
  if (mode === 3) t.economy.oil -= knows(g.nations[t.nation], "propeller") ? 1 : 2;
  if (mode === 2) t.economy.oil--;
  if (mode === 1) t.economy.coal--;
  const squad = Math.min(t.soldiers, Math.ceil(t.pop / 8));
  const freight =
    !war && level >= 8 && other.stock[0] >= other.pop * 2
      ? (["chips", "oil", "coal"] as const).find(
          (resource) =>
            t.economy[resource] >= 20 && other.economy[resource] < 10,
        )
      : undefined;
  if (freight) t.economy[freight] -= 10;
  else if (war) t.soldiers -= squad;
  else s[0] -= 10;
  const trip: Trip = {
    x: t.x,
    y: t.y,
    source: i,
    target: j,
    kind: (sea ? "Флот · " : "") + (war ? "Армия" : "Караван"),
    power: war ? squad + level + races[t.race ?? 0].attack : 10,
    mode,
    freight,
    weapon: war ? Math.min(3, level) : undefined,
    ...(war && { muster: squad + level + races[t.race ?? 0].attack }),
    seaLeg,
    route: path,
  };
  g.trips.push(trip);
  if (!war) remember(g, trip, sea);
}
