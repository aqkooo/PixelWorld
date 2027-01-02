import type { Game, Town, Trip } from "./game";
import type { Point } from "./nature";
import { callUp, dismiss, fitFor, type Levy, nextCall, recruits, validCrew } from "./duty";
import { era } from "./registry/eras";
import { races } from "./registry/races";
import { navigable } from "./world/navigation";
import { approach, channel, journey, type Journey } from "./world/navigation";

// An army is made of named residents of the town that sends it. They leave
// their work, gather at a banner and march together. The strength of the army
// follows from how many came, and every loss is somebody's loss.
export const gathering = 72; // how long the banner waits for the slow ones
export const maxCrew = 200;
const lead = (g: Game, t: Town) => era(g.nations[t.nation].knowledge) + races[t.race ?? 0].attack;
const far = (a: Point, b: Point) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

// The square next to the fire, so that the banner is in everybody's sight.
function ground(g: Game, t: Town) {
  for (const [u, v] of [[0, 3], [3, 0], [-3, 0], [0, -3], [2, 2], [-2, 2], [0, 2], [0, 1], [1, 0], [-1, 0]])
    if (g.walk(t.x + u, t.y + v) && !t.houses.some((h) => h.x === t.x + u && h.y === t.y + v)) return { x: t.x + u, y: t.y + v };
  return { x: t.x, y: t.y };
}
export function raiseBanner(g: Game, t: Town, town: number, target: number) {
  if (t.levy || t.soldiers < 1) return;
  // Nobody marches off while an enemy stands at their own gate.
  if (g.trips.some((a) => a.target === town && (a.siege || a.round))) return;
  const spot = ground(g, t),
    crew = recruits(g, town, Math.min(t.soldiers, Math.ceil(t.pop / 8)), t);
  if (!crew.length) return;
  const id = nextCall(g);
  t.levy = { ...spot, id, target, since: g.tick, crew };
  callUp(g, id, crew);
}
export function dropBanner(g: Game, t: Town) {
  if (!t.levy) return;
  dismiss(g, t.levy.id, t.levy.crew);
  delete t.levy;
}
const arrived = (g: Game, a: Levy, i: number) => far({ x: g.p.x[i], y: g.p.y[i] }, a) <= 3;
function leave(g: Game, t: Town, source: number, a: Levy) {
  const ready = a.crew.filter((i) => arrived(g, a, i)).slice(0, Math.max(1, t.soldiers));
  dismiss(g, a.id, a.crew.filter((i) => !ready.includes(i)));
  const b = g.towns[a.target];
  const { path, seaLeg }: Journey = ready.length ? journey(g.w, t, b, true) : { path: [] };
  if (!path.length) return dropBanner(g, t);
  delete t.levy;
  const power = ready.length + lead(g, t);
  t.soldiers = Math.max(0, t.soldiers - ready.length);
  g.trips.push({
    x: t.x,
    y: t.y,
    source,
    target: a.target,
    kind: (seaLeg ? "Флот · " : "") + "Армия",
    power,
    mode: 0,
    weapon: Math.min(3, era(g.nations[t.nation].knowledge)),
    muster: power,
    seaLeg,
    route: path,
    id: a.id,
    crew: ready,
    sent: ready.length,
    hurt: 0,
  });
  g.fx(a.x, a.y, 8);
}
export function banners(g: Game) {
  if (g.tick % 4) return;
  for (const [i, t] of g.towns.entries()) {
    const a = t.levy;
    if (!a) continue;
    const b = g.towns[a.target];
    a.crew = fitFor(g, a.id, a.crew);
    // Peace, a lost target or an empty list sends everybody back to work.
    if (!t.pop || !a.crew.length || !b?.pop || g.relation(t.nation, b.nation) !== 3) {
      dropBanner(g, t);
      continue;
    }
    const waited = g.tick - a.since,
      here = a.crew.reduce((n, k) => n + Number(arrived(g, a, k)), 0);
    if (waited >= gathering || (here === a.crew.length && waited >= 16)) leave(g, t, i, a);
  }
}

// ---------- on the march ----------
// Losses reach real people. Most are wounded and travel on with the others.
function reconcile(g: Game, a: Trip) {
  const living = fitFor(g, a.id!, a.crew!),
    fit = living.filter((i) => a.crew!.indexOf(i) < a.crew!.length - a.hurt!);
  a.hurt = living.length - fit.length;
  a.crew = living;
  const sent = a.sent!,
    want = a.retreat ? fit.length : Math.max(0, Math.min(sent, Math.ceil((sent * a.power) / a.muster!)));
  if (fit.length < want) a.power = Math.min(a.power, Math.max(0, Math.round((a.muster! * fit.length) / sent)));
  for (let k = fit.length; k > want; k--) {
    // The player's own body is the last to fall.
    let j = a.crew.length - a.hurt - 1;
    if (a.crew[j] === g.avatar?.slot && j > 0) j--;
    const [i] = a.crew.splice(j, 1);
    if (g.r.next() < 0.35) {
      g.p.hp[i] = 1;
      g.death(i);
    } else {
      g.p.hp[i] = Math.min(g.p.hp[i], 35);
      a.crew.push(i);
      a.hurt++;
    }
  }
}
// The way home from wherever they stand, over land or by sea.
export function homeward(g: Game, from: Point, t: Town): Journey {
  const { w } = g;
  if (navigable(w.read(from.x, from.y)) && !g.walk(from.x, from.y)) {
    const end = approach(w, t, t.port) ?? approach(w, t);
    const sea = end ? channel(w, from, end.port, 9000) : [];
    if (!end || !sea.length) return { path: [] };
    return { path: [...end.path.reverse(), ...sea], seaLeg: [end.path.length, end.path.length + sea.length - 1] };
  }
  const land = journey(w, { x: from.x, y: from.y }, { x: t.x, y: t.y });
  if (land.path.length || !t.port) return land;
  const { path, seaLeg } = journey(w, t, { x: from.x, y: from.y }, true),
    n = path.length - 1;
  return { path: path.reverse(), ...(seaLeg && { seaLeg: [n - seaLeg[1], n - seaLeg[0]] }) };
}
export function turnHome(g: Game, a: Trip) {
  const t = g.towns[a.source],
    { path, seaLeg } = homeward(g, a, t);
  if (!path.length) return false;
  delete a.round;
  delete a.siege;
  a.route = path;
  a.retreat = true;
  a.target = a.source;
  a.power = Math.max(1, a.power);
  a.kind = (seaLeg ? "Флот · " : "") + "Армия";
  if (seaLeg) a.seaLeg = seaLeg;
  else delete a.seaLeg;
  return true;
}
function discharge(g: Game, a: Trip) {
  const t = g.towns[a.source],
    crew = fitFor(g, a.id!, a.crew!);
  t.soldiers += Math.max(0, crew.length - a.hurt!);
  dismiss(g, a.id!, crew);
}
// Nobody knows a way back: whoever stands on dry land near a friendly town
// settles for its help, the others are lost.
function scatter(g: Game, a: Trip) {
  const crew = fitFor(g, a.id!, a.crew!),
    lost = crew.filter((i) => i !== g.avatar?.slot && !(g.walk(a.x, a.y) && far(a, g.towns[a.source]) <= 40));
  dismiss(g, a.id!, crew);
  for (const i of lost) {
    g.p.hp[i] = 1;
    g.death(i);
  }
  if (lost.length) g.log(a, 2, "Не вернулись · " + g.towns[a.source].name + " · " + lost.length);
}
// An army that the war has no more use for. Answers whether it is still on
// the road.
export function recall(g: Game, a: Trip) {
  if (!a.crew) return false;
  a.crew = fitFor(g, a.id!, a.crew);
  a.hurt = Math.min(a.hurt!, a.crew.length);
  if (!a.crew.length) return false;
  if (a.retreat && !a.route.length) discharge(g, a);
  else if (turnHome(g, a)) return true;
  else scatter(g, a);
  return false;
}
// Runs after the armies have moved. Those that left the list this time still
// have people to bring home.
export function follow(g: Game, before: Trip[]) {
  const left = new Set(g.trips);
  for (const a of before) {
    if (!left.has(a)) {
      reconcile(g, a);
      if (recall(g, a)) g.trips.push(a);
      continue;
    }
    const fighting = a.power;
    reconcile(g, a);
    if (!a.crew!.length) g.trips = g.trips.filter((b) => b !== a);
    else if (a.power < 1 && fighting >= 1) {
      if (!recall(g, a)) g.trips = g.trips.filter((b) => b !== a);
    }
    for (const i of a.crew!) if (g.p.x[i] !== a.x || g.p.y[i] !== a.y) g.p.move(i, a.x, a.y);
  }
}

// ---------- the player's own body ----------
// 0 nothing, 1 the banner is up, 2 in the ranks, 3 on the march
export function ranks(g: Game) {
  const a = g.avatar;
  if (!a || a.fallen) return 0;
  const t = g.towns[g.p.town[a.slot]],
    duty = g.p.duty[a.slot];
  if (duty) return t.levy?.id === duty ? 2 : g.trips.some((b) => b.id === duty) || g.ships.some((s) => s.id === duty) ? 3 : 0;
  return t.levy ? 1 : 0;
}
export function enlist(g: Game, join: boolean) {
  const a = g.avatar,
    state = ranks(g);
  if (!a || !state) return false;
  const t = g.towns[g.p.town[a.slot]];
  if (join) {
    if (state !== 1) return false;
    t.levy!.crew.unshift(a.slot);
    callUp(g, t.levy!.id, [a.slot]);
    return true;
  }
  if (state === 1 || !g.walk(g.p.x[a.slot], g.p.y[a.slot])) return false;
  g.p.duty[a.slot] = 0;
  return true;
}

export function validLevies(g: Game, count: number) {
  const whole = Number.isSafeInteger;
  return (
    g.towns.every(
      ({ levy: a }) =>
        a === undefined ||
        (!!a && g.w.inside(a.x, a.y) && whole(a.id) && a.id > 0 && a.id <= g.nextCall && !!g.towns[a.target] && whole(a.since) && a.since <= g.tick && validCrew(g, a.crew, maxCrew, count)),
    ) &&
    g.trips.every(
      (a) =>
        (a.won === undefined || a.won === true) &&
        (a.crew === undefined
          ? a.id === undefined && a.sent === undefined && a.hurt === undefined
          : whole(a.id) && a.id! > 0 && a.id! <= g.nextCall && whole(a.sent) && a.sent! > 0 && whole(a.hurt) && a.hurt! >= 0 && a.hurt! <= a.crew.length && a.muster !== undefined && validCrew(g, a.crew, maxCrew, count)),
    )
  );
}
