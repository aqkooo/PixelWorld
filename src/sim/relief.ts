import { knows } from "./registry/discoveries";
import type { Game, Town, Trip } from "./game";
import { delivery, trackStory } from "./story";
import type { Point } from "./nature";
import { has } from "./community";
import { cancelProject } from "./projects";
import { line } from "./registry/tools";
import { detour, journey, type Journey } from "./world/navigation";
import { heightAt } from "./world/rivers";
import { key } from "./world/world";
import { floodwater } from "./waterCycle";
import { active, threatened, threats } from "./forecast";
import { refund, packageSize, arrival } from "./exchange";

export type Camp = Point & {
  start: number;
  treated: number;
  received: number;
  next: number;
  manual: boolean;
};
export const campLife = 320;
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const dry = (g: Game, x: number, y: number) =>
  g.walk(x, y) && ![12, 13, 23, 24, 27].includes(g.w.read(x, y));
const clear = (g: Game, q: Point) =>
  !g.towns.some(
    (t) =>
      t.pop &&
      Math.abs(t.x - q.x) < 55 &&
      Math.abs(t.y - q.y) < 55 &&
      ((t.camp && distance(t.camp, q) < 4) ||
        (t.project && distance(t.project, q) < 4) ||
        t.houses.some((b) => b.hp > 0 && distance(b, q) < 3)),
  );
export function campLocation(g: Game, x: number, y: number) {
  const q = { x, y },
    t = g.towns[g.nearest(q)];
  if (!t || distance(q, t) > 40) return "Выберите место рядом с городом";
  if (t.camp) return "У города уже есть лагерь";
  if (!dry(g, x, y) || !clear(g, q)) return "Нужен свободный участок на суше";
  return t;
}
function deploy(g: Game, t: Town, q: Point, manual: boolean) {
  t.camp = {
    x: q.x,
    y: q.y,
    start: g.tick,
    treated: 0,
    received: 0,
    next: g.tick,
    manual,
  };
  if (manual) {
    t.stock[0] += 20;
    t.stock[1] += 8;
    t.stock[2] += 4;
  }
  g.log(q, 8, "Лагерь · " + t.name);
  if (g.story?.id === "flood") trackStory(g);
}
export function placeCamp(g: Game, x: number, y: number) {
  const t = campLocation(g, x, y);
  if (typeof t === "string") return t;
  deploy(g, t, { x, y }, true);
}
export function selectSite(g: Game, t: Town, manual = false) {
  // Prefer higher dry ground at the edge of the damaged neighbourhood.
  if (!t.pop || t.camp) return;
  const risks = active(g) ? threats(g) : [];
  let best: Point | undefined,
    score = -Infinity;
  for (let ring = 0; ring < 3; ring++) {
    for (let j = 0; j < 48; j++) {
      const a = j * 2.39996323,
        r = 5 + ring * 12 + (j % 12);
      const q = {
        x: t.x + Math.round(Math.cos(a) * r),
        y: t.y + Math.round(Math.sin(a) * r),
      };
      if (!dry(g, q.x, q.y) || !clear(g, q) || threatened(risks, q)) continue;
      if (manual && (distance(q, t) > 40 || g.towns[g.nearest(q)] !== t))
        continue;
      if (
        g.hazards.some(
          (h) => h.id < 6 && h.ring < h.r && distance(q, h) <= h.r + 1,
        )
      )
        continue;
      const e = heightAt(g.w, q.x, q.y);
      let v = Math.min(e, 156) - r * 1.5;
      for (const [dx, dy] of [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ])
        if (!g.walk(q.x + dx, q.y + dy)) v -= 18;
      if (v > score) {
        best = q;
        score = v;
      }
    }
    if (best) break;
  }
  return best;
}
export function sendRelief(g: Game, id: number) {
  const to = g.towns[id],
    camp = to?.camp;
  if (
    !camp ||
    !to.pop ||
    !g.laws.relief ||
    camp.received >= 2 ||
    g.tick - camp.start >= campLife - 60 ||
    g.trips.some((a) => a.aid && a.target === id)
  )
    return;
  const donors = g.towns
    .map((t, i) => ({ t, i, d: distance(t, camp) }))
    .filter(
      ({ t, i, d }) =>
        i !== id &&
        d <= 650 &&
        t.pop &&
        !t.camp &&
        g.relation(t.nation, to.nation) === 2 &&
        t.stock[0] >= t.pop * 3 + 16 &&
        t.stock[1] >= 9 &&
        t.stock[2] >= 5 &&
        !g.trips.some((a) => a.aid && a.source === i),
    )
    .sort((a, b) => a.d - b.d);
  for (const { t, i, d } of donors.slice(0, 4)) {
    const air = has(t, 14) && t.economy.power >= 1 && t.economy.oil >= (knows(g.nations[t.nation], "propeller") ? 1 : 2);
    if (d > 135 && !air) continue;
    let { path, seaLeg }: Journey = air
      ? { path: [] }
      : journey(g.w, t, camp, true, 3500);
    if (!air) {
      const risks = active(g) ? threats(g) : [];
      if (
        !path.length ||
        (!seaLeg && risks.length && path.some((p) => threatened(risks, p)))
      ) {
        path = detour(
          t,
          camp,
          (x, y) => g.walk(x, y) && !threatened(risks, { x, y }),
          3500,
        );
      }
    }
    if (air) line(camp.x, camp.y, t.x, t.y, (x, y) => path.push({ x, y }));
    if (!path.length) continue;
    const sea = !!seaLeg;
    const mode = air ? 3 : !sea && has(t, 13) && t.economy.oil ? 2 : 0;
    if (g.tick + arrival(g, t, mode, path.length, sea) >= camp.start + campLife)
      continue;
    if (air) {
      t.economy.power--;
      t.economy.oil -= knows(g.nations[t.nation], "propeller") ? 1 : 2;
    }
    if (mode === 2) t.economy.oil--;
    for (const [j, k] of packageSize.entries()) t.stock[j] -= k;
    g.trips.push({
      source: i,
      target: id,
      kind: sea ? "Флот · Караван помощи" : "Караван помощи",
      aid: true,
      mode,
      x: t.x,
      y: t.y,
      power: packageSize[0],
      seaLeg,
      route: path,
    });
    g.log(t, 8, "Помощь · " + t.name + " → " + to.name);
    return true;
  }
}
export function receive(g: Game, trip: Trip) {
  const t = g.towns[trip.target];
  for (const [j, k] of packageSize.entries()) t.stock[j] += k;
  if (t.camp) t.camp.received++;
  delivery(g, trip);
  g.fx(trip.x, trip.y, 1);
  g.log(t.camp ?? t, 8, "Припасы · " + t.name);
}
function relocate(g: Game, t: Town, id: number, camp: Camp) {
  if (t.project && distance(camp, t.project) > 26) cancelProject(g, t);
  for (const [k, owner] of g.borders) if (owner === id) g.borders.delete(k);
  g.links = g.links.filter((a) => a.from !== id && a.to !== id);
  g.trips = g.trips.filter((a) => {
    if (a.aid || a.target !== id || !a.kind.includes("Караван")) return true;
    refund(g, a);
    return false;
  });
  // The old ring guards a place where nobody lives any more.
  delete t.wall;
  t.x = camp.x;
  t.y = camp.y;
  g.w.getOrCreateChunk(t.x >> 8, t.y >> 8).hasEntities = true;
  g.w.active.add(key(t.x, t.y));
  g.claim(t, id);
  // The town keeps its flag, population, relatives and ruler. People walk
  // to the new home; moving the administrative centre never moves a person.
  for (let i = 0; i < g.p.count; i++)
    if (g.p.hp[i] && g.p.town[i] === id) {
      g.p.targetX[i] = t.x;
      g.p.targetY[i] = t.y;
    }
  g.log(t, 8, "Переселение · " + t.name);
}
// Called just before the movement pass. Fires and flood damage are processed
// before the town removes zero-HP buildings from its active inventory.
export function respond(g: Game) {
  let moved = false;
  for (const [id, t] of g.towns.entries()) {
    if (!t.pop) continue;
    const unsafe = !g.walk(t.x, t.y);
    let camp = t.camp;
    if (camp && (g.tick - camp.start >= campLife || !g.walk(camp.x, camp.y))) {
      g.log(
        camp,
        8,
        (g.tick - camp.start >= campLife ? "Закрытие" : "Потеря") +
          " · " +
          t.name,
      );
      delete t.camp;
      camp = undefined;
    }
    if (
      !camp &&
      g.laws.relief &&
      (unsafe ||
        t.houses.some(
          (b) =>
            b.hp <= 0 || (g.tick % 20 === 0 && b.hp <= 40 && !g.walk(b.x, b.y)),
        ))
    ) {
      const q = selectSite(g, t);
      if (q) {
        deploy(g, t, q, false);
        camp = t.camp;
      }
    }
    if (!camp) continue;
    if (
      unsafe &&
      g.laws.relief &&
      ![floodwater, 9].includes(g.w.read(t.x, t.y)) &&
      g.tick - camp.start >= 60 &&
      !g.hazards.some(
        (h) => h.id < 6 && h.ring < h.r && distance(t, h) < h.r + 12,
      )
    ) {
      relocate(g, t, id, camp);
      moved = true;
    }
    if (
      g.laws.relief &&
      g.tick >= camp.next &&
      g.tick - camp.start < campLife - 60
    ) {
      camp.next = g.tick + 80;
      if (
        camp.received < 2 &&
        (t.stock[0] < t.pop * 2 ||
          t.stock[1] < 8 ||
          t.stock[2] < 4 ||
          t.houses.length < 3)
      )
        sendRelief(g, id);
    }
    if (g.tick % 20 || !t.stock[0]) continue;
    let patients = 0;
    g.p.near(camp.x, camp.y, 4, (i) => {
      const p = g.p;
      if (
        patients >= 6 ||
        p.town[i] !== id ||
        !t.stock[0] ||
        (p.hp[i] === 100 && !p.hunger[i] && !p.sick[i])
      )
        return;
      t.stock[0]--;
      p.hp[i] = Math.min(100, p.hp[i] + 16);
      p.hunger[i] = p.sick[i] = 0;
      camp!.treated++;
      patients++;
    });
    if (patients) g.fx(camp.x, camp.y, 1);
  }
  return moved;
}
export function validCamp(g: Game, t: Town) {
  const a = t.camp;
  if (a === undefined) return true;
  return (
    !!a &&
    t.pop > 0 &&
    g.w.inside(a.x, a.y) &&
    distance(t, a) <= 41 &&
    [a.start, a.next, a.treated, a.received].every(
      (v) => Number.isSafeInteger(v) && v >= 0,
    ) &&
    a.start <= g.tick &&
    g.tick - a.start < campLife + 10 &&
    a.next <= g.tick + 80 &&
    a.next >= a.start &&
    a.treated <= 108 &&
    a.received <= 2 &&
    typeof a.manual === "boolean"
  );
}
