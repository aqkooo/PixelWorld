import type { Game, Town, Trip } from "./game";
import type { Point } from "./nature";
import type { Dispute } from "./disputes";
import type { Party } from "./parties";
import type { Warship } from "./fleets";
import { adultAge } from "./entities/people";
import { hash } from "./math/rng";
import { passage, solid, stands } from "./walls";

// A resident can be called away from everyday work: to the banner of a levy,
// into an army, aboard a warship, as an envoy or by an order of the player.
// `people.duty` holds the number of that call. Whoever gave the call keeps a
// list of the same residents, so nobody is ever invented or counted twice.
export type Levy = Point & { id: number; target: number; since: number; crew: number[] };
export type Post = {
  town: number;
  crew: number[];
  // Carried along by something else and not walking on their own.
  away?: true;
  levy?: Levy;
  trip?: Trip;
  ship?: Warship;
  dispute?: Dispute;
  party?: Party;
};
function muster(g: Game) {
  const roll = new Map<number, Post>();
  for (const trip of g.trips) if (trip.crew) roll.set(trip.id!, { town: trip.source, crew: trip.crew, away: true, trip });
  for (const ship of g.ships) roll.set(ship.id, { town: ship.town, crew: ship.crew, away: true, ship });
  g.towns.forEach((t, town) => t.levy && roll.set(t.levy.id, { town, crew: t.levy.crew, levy: t.levy }));
  for (const d of g.disputes) for (const e of d.envoys) roll.set(e.id, { town: e.town, crew: [e.slot], dispute: d });
  for (const party of g.parties) roll.set(party.id, { town: party.town, crew: party.crew, party });
  return roll;
}
// The list of calls follows from the state of the world. The simulation reads
// it anew at the same point of every tick, drawing keeps a copy of its own.
const rolls = new WeakMap<Game, Map<number, Post>>();
export const callRoll = (g: Game) => void rolls.set(g, muster(g));
export const postOf = (g: Game, i: number) => (g.p.duty[i] ? rolls.get(g)?.get(g.p.duty[i]) : undefined);
const shown = new WeakMap<Game, { tick: number; roll: Map<number, Post> }>();
export function calls(g: Game, fresh = false) {
  let memo = shown.get(g);
  if (fresh || memo?.tick !== g.tick) shown.set(g, (memo = { tick: g.tick, roll: muster(g) }));
  return memo!.roll;
}
// Nobody sinks or starves for company while an army or a ship carries them.
export const aboard = (g: Game, i: number) => !!postOf(g, i)?.away;

export const nextCall = (g: Game) => ++g.nextCall;
export const fitFor = (g: Game, id: number, crew: number[]) => crew.filter((i) => g.p.hp[i] && g.p.duty[i] === id);
export function dismiss(g: Game, id: number, crew: number[]) {
  const { p } = g;
  for (const i of crew) {
    if (p.duty[i] !== id) continue;
    p.duty[i] = 0;
    const t = g.towns[p.town[i]];
    p.targetX[i] = t.x;
    p.targetY[i] = t.y;
  }
}
const elder = 62 * 4;
// Free, grown and healthy people near a place, warriors first. The heads of
// the town and the realm stay at home, the player's own body decides itself.
export function recruits(g: Game, town: number, n: number, from: Point, reach = 26, warriors = true) {
  const { p } = g,
    t = g.towns[town],
    king = g.nations[t.nation].king,
    list: [number, number][] = [];
  p.near(from.x, from.y, reach, (i) => {
    if (p.town[i] !== town || p.duty[i] || p.age[i] < adultAge || p.age[i] > elder) return;
    if (p.sick[i] || p.hp[i] < 50 || p.hunger[i] > 15 || i === t.mayor || i === king) return;
    if (i === g.avatar?.slot && !g.avatar.fallen) return;
    list.push([(warriors ? (p.job[i] === 6 ? 0 : p.trait[i] === 4 ? 1 : 2) * 1000 : 0) + (hash(p.serial[i], g.tick, 19) % 900), i]);
  });
  return list.sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, n).map((a) => a[1]);
}
// What they were carrying goes to the store first.
export function callUp(g: Game, id: number, crew: number[]) {
  const { p } = g;
  for (const i of crew) {
    p.duty[i] = id;
    if (p.cargo[i]) g.towns[p.town[i]].stock[p.cargo[i] - 1]++;
    p.cargo[i] = p.safeUntil[i] = 0;
  }
}
// One step of somebody on duty. They use the gates, slide along water and
// rocks and try another way when they are stuck.
export function stride(g: Game, i: number, goal: Point) {
  const { p } = g,
    t: Town = g.towns[p.town[i]],
    x = p.x[i],
    y = p.y[i];
  p.targetX[i] = goal.x;
  p.targetY[i] = goal.y;
  if (x === goal.x && y === goal.y) return true;
  const via = t.wall ? passage(g, t, x, y, goal.x, goal.y) ?? goal : goal;
  const dx = Math.sign(via.x - x),
    dy = Math.sign(via.y - y);
  const open = (u: number, v: number) => g.walk(u, v) && !(stands(t) && solid(g, t, u, v));
  let u = x + dx,
    v = y + dy;
  if (!open(u, v)) {
    if (dx && open(u, y)) v = y;
    else if (dy && open(x, v)) u = x;
    else {
      u = x + Math.floor(g.r.next() * 3) - 1;
      v = y + Math.floor(g.r.next() * 3) - 1;
    }
  }
  if (g.walk(u, v)) p.move(i, u, v);
  return false;
}
export const validCrew = (g: Game, crew: unknown, most: number, count: number) =>
  Array.isArray(crew) &&
  crew.length <= most &&
  crew.every((i) => Number.isInteger(i) && i >= 0 && i < count) &&
  new Set(crew).size === crew.length;
