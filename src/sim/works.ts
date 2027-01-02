import type { Game, Town } from "./game";
import type { Point } from "./nature";
import { adultAge } from "./entities/people";
import { hash } from "./math/rng";
import { collapse } from "./walls";
import { library, lastBuilding } from "./registry/culture";
import { creeds, temple } from "./registry/faith";
import { creedOf } from "./faith";
import { accessRoad } from "./world/settlements";

// A building under construction. It is not a house yet: it shelters nobody and
// gives nothing until the last beam is in place. Material leaves the store bit
// by bit, and whatever has been done stays done while the work is interrupted.
export type Work = Point & {
  kind: number;
  need: number; // units of labour
  work: number;
  wood: number;
  stone: number;
  crew: number; // hands at the site at the last count
  idle: number; // counts without any progress
  who?: number; // serial of the resident in charge
  port?: Point; // berth that comes with a dock
};
export const maxWorks = 5,
  patience = 30;
export const stageNames = [
  ["разметка", "marked out"],
  ["фундамент", "foundation"],
  ["каркас", "frame"],
  ["крыша", "roof"],
] as const;
export const stageOf = (b: Work) =>
  !b.work ? 0 : b.work <= b.need * 0.34 ? 1 : b.work <= b.need * 0.67 ? 2 : 3;
// Stone goes into the foundation, wood into the frame and the roof.
const share = (total: number, done: number, from: number, to: number) =>
  Math.round(total * Math.max(0, Math.min(1, (done - from) / (to - from))));
export const spent = (b: Work, done = b.work) => ({
  wood: share(b.wood, done / b.need, 0.17, 0.9),
  stone: share(b.stone, done / b.need, 0, 0.34),
});
// What the open sites will still take from the store, by number of the good.
export function owed(t: Town, good: 1 | 2) {
  let n = 0;
  if (t.works)
    for (const b of t.works) n += good === 1 ? b.wood - spent(b).wood : b.stone - spent(b).stone;
  return n;
}
export const planned = (t: Town, kind: number) => !!t.works?.some((b) => b.kind === kind);
export const roomFor = (t: Town) => (t.works?.length ?? 0) < Math.min(maxWorks, 3 + Math.floor(t.pop / 20));

export function lay(t: Town, at: Point, kind: number, wood: number, stone: number, need = 6, port?: Point) {
  (t.works ??= []).push({
    x: at.x, y: at.y, kind, need, work: 0, wood, stone, crew: 0, idle: 0,
    ...(port && { port: { x: port.x, y: port.y } }),
  });
}
// Every second builder goes where a site is open, the others bring in timber.
// Everybody else keeps to their trade, except whoever answers for the site.
export function duty(g: Game, t: Town, i: number): Point | undefined {
  const list = t.works;
  if (!list?.length) return;
  const { p } = g,
    who = p.serial[i],
    b = list.find((a) => a.who === who) ?? (p.job[i] === 3 && (who >> 3) % 2 ? list[who % list.length] : undefined);
  if (!b) return;
  const h = hash(who, b.x, b.y),
    x = b.x + (h % 3) - 1,
    y = b.y + ((h >>> 4) % 2);
  return g.walk(x, y) ? { x, y } : { x: b.x, y: b.y };
}
function appoint(g: Game, t: Town, id: number, b: Work) {
  const { p } = g;
  let best = -1,
    top = -1;
  p.near(t.x, t.y, 26, (i) => {
    if (p.town[i] !== id || p.age[i] < adultAge || p.sick[i] || i === g.avatar?.slot) return;
    if (t.works!.some((a) => a !== b && a.who === p.serial[i])) return;
    const score = (p.job[i] === 3 ? 200 : p.job[i] === 6 ? -50 : 0) + p.skill[i] - Math.max(Math.abs(p.x[i] - b.x), Math.abs(p.y[i] - b.y));
    if (best < 0 || score > top) {
      top = score;
      best = i;
    }
  });
  if (best < 0) delete b.who;
  else b.who = p.serial[best];
}
const healthy = (g: Game, id: number, who?: number) => {
  if (who === undefined) return false;
  const i = g.p.slot(who);
  return i >= 0 && g.p.hp[i] > 0 && g.p.town[i] === id && !g.p.sick[i] && g.p.age[i] >= adultAge;
};
// One round of work on every open site, on the town's own calendar.
export function erect(g: Game, t: Town, id: number, level: number) {
  if (!t.works) return;
  const { p } = g,
    s = t.stock;
  t.works = t.works.filter((b) => {
    if (!healthy(g, id, b.who)) appoint(g, t, id, b);
    let crew = 0,
      hands = 0;
    p.near(b.x, b.y, 2, (i) => {
      if (p.town[i] !== id || p.age[i] < adultAge || (p.job[i] !== 3 && p.serial[i] !== b.who)) return;
      crew++;
      hands += p.skill[i] >= 50 ? 3 : 2;
      if (p.skill[i] < 100 && g.turn % 60 === 0) p.skill[i]++;
    });
    b.crew = Math.min(9, crew);
    const m = g.w.read(b.x, b.y);
    if (m === 9 || m === 11) b.work = Math.max(0, b.work - 2);
    let moved = false;
    if (g.walk(b.x, b.y) && m !== 9)
      for (let k = Math.min(4, hands); k > 0 && b.work < b.need; k--) {
        // Nothing is ever taken that the store does not hold.
        const now = spent(b),
          next = spent(b, b.work + 1),
          wood = next.wood - now.wood,
          stone = next.stone - now.stone;
        if (s[1] < wood || s[2] < stone) break;
        s[1] -= wood;
        s[2] -= stone;
        b.work++;
        moved = true;
      }
    b.idle = moved ? 0 : b.idle + (g.walk(b.x, b.y) ? 1 : 6);
    if (b.work >= b.need) {
      finish(g, t, b, level);
      return false;
    }
    if (b.idle < patience) return true;
    abandon(g, t, b);
    return false;
  });
  if (!t.works.length) delete t.works;
}
function finish(g: Game, t: Town, b: Work, level: number) {
  const house = { x: b.x, y: b.y, kind: b.kind, level: 1, hp: 100 };
  t.houses.push(house);
  if (b.port) t.port = b.port;
  accessRoad(g, t, house, level);
  g.fx(b.x, b.y, 11);
  if (b.kind === temple) g.log(b, 12, "Храм · " + t.name + " · " + creeds[creedOf(g, t.nation)][0]);
  if (b.kind === library) g.log(b, 15, "Библиотека · " + t.name);
}
// Half of what is left in the ground can be used again, the rest stays as a
// ruin where somebody may start over one day.
export function abandon(g: Game, t: Town, b: Work) {
  const used = spent(b);
  t.stock[1] += used.wood >> 1;
  t.stock[2] += used.stone >> 1;
  if (stageOf(b) > 1) collapse(g, t, b);
}
// Blasts and storms throw the work back.
export function shake(t: Town, x: number, y: number, r: number, loss: number) {
  if (t.works) for (const b of t.works) if ((b.x - x) ** 2 + (b.y - y) ** 2 <= r * r) b.work = Math.max(0, b.work - loss);
}
export function validWorks(g: Game) {
  const whole = (...v: unknown[]) => v.every((n) => Number.isSafeInteger(n) && (n as number) >= 0);
  return g.towns.every(
    (t) =>
      t.works === undefined ||
      (Array.isArray(t.works) &&
        t.works.length > 0 &&
        t.works.length <= 16 &&
        t.works.every(
          (b) =>
            !!b &&
            whole(b.x, b.y, b.kind, b.need, b.work, b.wood, b.stone, b.crew, b.idle) &&
            g.w.inside(b.x, b.y) &&
            b.kind <= lastBuilding &&
            b.need > 0 && b.need <= 40 &&
            b.work < b.need &&
            b.wood <= 40 && b.stone <= 40 &&
            b.crew <= 9 && b.idle < patience + 6 &&
            (b.who === undefined || whole(b.who)) &&
            (b.port === undefined || (!!b.port && whole(b.port.x, b.port.y) && g.w.inside(b.port.x, b.port.y))),
        )),
  );
}
