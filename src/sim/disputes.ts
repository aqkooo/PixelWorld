import type { Game, Town } from "./game";
import type { Point } from "./nature";
import { dismiss, fitFor, nextCall, recruits, stride } from "./duty";
import { kinship } from "./faith";
import { route } from "./world/path";

// Two realms want the same strip of borderland. They claim it, send envoys
// and come to terms, or part in anger. A dispute never declares war by itself:
// it only moves the feelings that the ordinary diplomacy looks at later.
export type Envoy = { id: number; slot: number; town: number; path: Point[] };
export type Dispute = Point & {
  a: number; // realms
  b: number;
  ta: number; // the towns next to the border
  tb: number;
  cells: number[];
  since: number;
  stage: number; // 0 claimed, 1 envoys on the way, 2 talks
  next: number; // tick of the next stage
  envoys: Envoy[];
};
export type Stone = Point & { tick: number; a: number; b: number; kind: number };
export const maxDisputes = 16,
  maxStones = 80,
  maxCells = 28;
const patience = 360; // how long both sides wait for their envoys
const rest = 1920; // the same neighbours leave each other alone this long
export const stages: [string, string][] = [
  ["Заявлены права", "Both claim the land"],
  ["Послы в пути", "Envoys on the way"],
  ["Идут переговоры", "Talks are on"],
];
// 0 divided, 1 sold, 2 given up, 3 no agreement
export const outcomes: [string, string][] = [
  ["Земля поделена", "The land was divided"],
  ["Земля продана", "The land was sold"],
  ["Уступка", "One side gave way"],
  ["Договориться не удалось", "No agreement"],
];
const pairOf = (a: number, b: number) => Math.min(a, b) + "/" + Math.max(a, b);
export const attitude = (g: Game, a: number, b: number) => g.attitudes[pairOf(a, b)] ?? 0;
export function sour(g: Game, a: number, b: number, by: number) {
  const k = pairOf(a, b),
    v = Math.max(-60, Math.min(60, (g.attitudes[k] ?? 0) + by));
  if (v) g.attitudes[k] = v;
  else delete g.attitudes[k];
}
const centre = (id: number) => ({ x: (id % 2048) * 8 + 4, y: (id >> 11) * 8 + 4 });
const gap = (t: Point, id: number) => {
  const q = centre(id);
  return Math.hypot(q.x - t.x, q.y - t.y);
};
const sides = [1, -1, 2048, -2048];
// The cells where the land of this town meets the land of another realm.
function contact(g: Game, t: Town, i: number) {
  const meet = new Map<number, number[]>(),
    cx = t.x >> 3,
    cy = t.y >> 3;
  for (let y = Math.max(0, cy - 15); y <= cy + 15; y++)
    for (let x = Math.max(0, cx - 15); x <= cx + 15; x++) {
      const id = y * 2048 + x;
      if (g.borders.get(id) !== i) continue;
      for (const side of sides) {
        const j = g.borders.get(id + side);
        if (j === undefined || j === i) continue;
        const b = g.towns[j];
        if (!b.pop || b.nation === t.nation) continue;
        const list = meet.get(j) ?? [];
        for (const cell of [id, id + side]) if (!list.includes(cell)) list.push(cell);
        meet.set(j, list);
      }
    }
  return meet;
}
export function claimLand(g: Game, i: number, j: number, cells: number[]) {
  const ta = g.towns[i],
    tb = g.towns[j];
  // Nobody asks for the doorstep of the other town.
  cells = cells.filter((id) => gap(ta, id) > 26 && gap(tb, id) > 26);
  if (cells.length < 4 || g.disputes.length >= maxDisputes) return;
  const middle = cells.reduce((s, id) => { const q = centre(id); return { x: s.x + q.x / cells.length, y: s.y + q.y / cells.length }; }, { x: 0, y: 0 });
  // The envoys meet on dry ground as close to the middle as possible.
  const spots = cells.map(centre).filter((q) => g.walk(q.x, q.y));
  if (!spots.length) return;
  const near = (q: Point) => (q.x - middle.x) ** 2 + (q.y - middle.y) ** 2;
  const spot = spots.reduce((a, b) => (near(b) < near(a) ? b : a));
  cells.sort((p, q) => near(centre(p)) - near(centre(q)) || p - q).splice(maxCells);
  const d: Dispute = { ...spot, a: ta.nation, b: tb.nation, ta: i, tb: j, cells, since: g.tick, stage: 0, next: g.tick + 80, envoys: [] };
  g.disputes.push(d);
  g.log(spot, 17, "Спор за землю · " + g.nations[d.a].name + " и " + g.nations[d.b].name);
  return d;
}
// Part of a town's own calendar. Most years nothing happens.
export function quarrel(g: Game, t: Town, i: number) {
  if (!g.laws.disputes || g.turn % 600 !== 300 || t.pop < 14 || g.disputes.length >= maxDisputes) return;
  if (g.r.next() > 0.45) return;
  let best: [number, number[]] | undefined;
  for (const [j, cells] of contact(g, t, i)) {
    const b = g.towns[j],
      rel = g.relation(t.nation, b.nation);
    if (rel > 1 || b.pop < 10 || cells.length < 4) continue;
    if (g.disputes.some((d) => pairOf(d.a, d.b) === pairOf(t.nation, b.nation) || d.ta === i || d.tb === i)) continue;
    if (g.stones.some((s) => g.tick - s.tick < rest && pairOf(s.a, s.b) === pairOf(t.nation, b.nation))) continue;
    if (!best || cells.length > best[1].length) best = [j, cells];
  }
  if (best) claimLand(g, i, best[0], best[1]);
}
function send(g: Game, d: Dispute) {
  for (const town of [d.ta, d.tb]) {
    const t = g.towns[town],
      [slot] = recruits(g, town, 1, t, 26, false);
    if (slot === undefined) continue;
    const path = route(g.w, { x: g.p.x[slot], y: g.p.y[slot] }, d, false, 9000);
    if (!path.length) continue;
    const id = nextCall(g);
    g.p.duty[slot] = id;
    d.envoys.push({ id, slot, town, path });
  }
}
export const met = (g: Game, d: Dispute) =>
  d.envoys.length === 2 && d.envoys.every((e) => g.p.hp[e.slot] && g.p.duty[e.slot] === e.id && Math.hypot(g.p.x[e.slot] - d.x, g.p.y[e.slot] - d.y) <= 3);
// An envoy follows the way worked out at the start and stops next to the
// other one.
export function envoyStep(g: Game, i: number, d: Dispute) {
  const e = d.envoys.find((a) => a.slot === i);
  if (!e) return false;
  const q = e.path[e.path.length - 1];
  if (!q || Math.hypot(g.p.x[i] - d.x, g.p.y[i] - d.y) <= (e === d.envoys[0] ? 1 : 2)) {
    const side = { x: d.x + (e === d.envoys[0] ? -1 : 1), y: d.y };
    if (g.walk(side.x, side.y)) stride(g, i, side);
    return true;
  }
  if (stride(g, i, q)) e.path.pop();
  const next = e.path[e.path.length - 1];
  if (next && g.p.x[i] === next.x && g.p.y[i] === next.y) e.path.pop();
  return true;
}
function close(g: Game, d: Dispute) {
  for (const e of d.envoys) dismiss(g, e.id, [e.slot]);
  g.disputes = g.disputes.filter((a) => a !== d);
}
const might = (g: Game, nation: number) =>
  g.towns.reduce((n, t) => (t.pop && t.nation === nation ? n + t.pop / 4 + t.soldiers * 2 : n), 0);
const give = (g: Game, cells: number[], town: number) => {
  for (const id of cells) if (g.borders.has(id)) g.borders.set(id, town);
};
// Gives the land away and leaves a border stone behind.
export function settle(g: Game, d: Dispute, outcome: number, winner = 0) {
  const { ta, tb } = d;
  const owner = winner === 1 ? tb : ta;
  if (outcome === 0) {
    for (const id of d.cells) give(g, [id], gap(g.towns[ta], id) <= gap(g.towns[tb], id) ? ta : tb);
    sour(g, d.a, d.b, 12);
  } else if (outcome < 3) {
    give(g, d.cells, owner);
    sour(g, d.a, d.b, outcome === 1 ? 10 : -6);
  } else {
    sour(g, d.a, d.b, -26);
    // Hard feelings end the trade, they never start a war.
    if (g.relation(d.a, d.b) === 1) g.relation(d.a, d.b, 0);
  }
  if (outcome < 3) {
    const spot = [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]].map(([u, v]) => ({ x: d.x + u, y: d.y + v })).find((q) => g.walk(q.x, q.y));
    if (spot) g.stones.push({ ...spot, tick: g.tick, a: d.a, b: d.b, kind: outcome });
    if (g.stones.length > maxStones) g.stones.shift();
  }
  const name = (town: number) => g.nations[g.towns[town].nation].name;
  g.log(d, 17, outcomes[outcome][0] + " · " + (outcome === 0 || outcome === 3 ? name(ta) + " и " + name(tb) : name(owner)));
  g.fx(d.x, d.y, outcome === 3 ? 4 : 9);
  close(g, d);
}
function decide(g: Game, d: Dispute) {
  const m = g.nations[d.a],
    n = g.nations[d.b],
    talked = met(g, d);
  const temper = (k: number) => (g.p.trait[k] === 3 ? 0.3 : g.p.trait[k] === 1 ? 0.12 : g.p.trait[k] === 4 ? -0.2 : 0);
  const mood =
    g.r.next() * 0.9 + temper(m.king) + temper(n.king) + (m.culture === n.culture ? 0.1 : 0) + (talked ? 0.15 : -0.2) +
    attitude(g, d.a, d.b) / 200 + (g.relation(d.a, d.b) === 1 ? 0.15 : 0) + kinship(g, d.a, d.b);
  if (mood < 0.38) return settle(g, d, 3);
  // Gold talks when one treasury is clearly larger.
  const price = 3 + d.cells.length,
    buyer = m.gold >= n.gold ? 0 : 1,
    purse = buyer ? n : m;
  if (purse.gold >= price * 2 && g.r.next() < 0.5) {
    purse.gold -= price;
    (buyer ? m : n).gold += price;
    return settle(g, d, 1, buyer);
  }
  const ratio = might(g, d.a) / Math.max(1, might(g, d.b));
  if (ratio > 2.2 || ratio < 0.45) return settle(g, d, 2, ratio > 1 ? 0 : 1);
  settle(g, d, 0);
}
// The player settles it from above. Both sides take that as a good sign.
export function arbitrate(g: Game, d: Dispute, choice: number) {
  if (!g.disputes.includes(d) || ![0, 1, 2].includes(choice)) return false;
  settle(g, d, choice ? 2 : 0, choice - 1);
  sour(g, d.a, d.b, 10);
  return true;
}
export function disputes(g: Game) {
  // Old feelings fade with the years.
  if (g.tick % 160 === 0)
    for (const k in g.attitudes) {
      g.attitudes[k] -= Math.sign(g.attitudes[k]);
      if (!g.attitudes[k]) delete g.attitudes[k];
    }
  if (g.tick % 4) return;
  for (const d of [...g.disputes]) {
    const ta = g.towns[d.ta],
      tb = g.towns[d.tb];
    // A town that fell or changed hands has nothing left to argue about here.
    const over = !ta.pop || !tb.pop || ta.nation !== d.a || tb.nation !== d.b;
    const rel = over ? 3 : g.relation(d.a, d.b);
    if (over || rel === 3 || !g.laws.disputes) {
      g.log(d, 17, "Спор угас · " + g.nations[d.a].name + " и " + g.nations[d.b].name);
      close(g, d);
      continue;
    }
    if (rel === 2) {
      settle(g, d, 0);
      continue;
    }
    for (const e of d.envoys) if (!fitFor(g, e.id, [e.slot]).length) e.path = [];
    if (d.stage === 1 && met(g, d)) {
      d.stage = 2;
      d.next = g.tick + 60;
    }
    if (g.tick < d.next) continue;
    if (d.stage === 0) {
      d.stage = 1;
      d.next = g.tick + patience;
      send(g, d);
      // With no way to the border the rulers settle it by letter.
      if (d.envoys.length < 2) d.next = g.tick + 120;
    } else decide(g, d);
  }
  if (g.tick % 200 === 0 && g.stones.length) g.stones = g.stones.filter((s) => g.walk(s.x, s.y));
}
export function validDisputes(g: Game, count: number) {
  const whole = (...n: unknown[]) => n.every(Number.isSafeInteger);
  const cell = (id: number) => whole(id) && id >= 0 && g.w.inside((id % 2048) * 8, (id >> 11) * 8);
  return (
    Array.isArray(g.disputes) && g.disputes.length <= maxDisputes &&
    g.disputes.every(
      (d) =>
        !!d && g.w.inside(d.x, d.y) && whole(d.since, d.next) && d.since <= g.tick && !!g.nations[d.a] && !!g.nations[d.b] && d.a !== d.b && !!g.towns[d.ta] && !!g.towns[d.tb] &&
        [0, 1, 2].includes(d.stage) && Array.isArray(d.cells) && d.cells.length > 0 && d.cells.length <= maxCells && d.cells.every(cell) && Array.isArray(d.envoys) && d.envoys.length <= 2 &&
        d.envoys.every((e) => !!e && whole(e.id, e.slot, e.town) && e.id > 0 && e.id <= g.nextCall && e.slot >= 0 && e.slot < count && !!g.towns[e.town] && Array.isArray(e.path) && e.path.length <= 20000 && e.path.every((q) => !!q && g.w.inside(q.x, q.y))),
    ) &&
    Array.isArray(g.stones) && g.stones.length <= maxStones &&
    g.stones.every((s) => !!s && g.w.inside(s.x, s.y) && whole(s.tick) && s.tick <= g.tick && !!g.nations[s.a] && !!g.nations[s.b] && !!outcomes[s.kind]) &&
    !!g.attitudes && typeof g.attitudes === "object" && !Array.isArray(g.attitudes) && Object.keys(g.attitudes).length <= 20000 &&
    Object.entries(g.attitudes).every(([k, v]) => /^\d+\/\d+$/.test(k) && k.split("/").every((n) => !!g.nations[+n]) && whole(v) && Math.abs(v) <= 60)
  );
}
