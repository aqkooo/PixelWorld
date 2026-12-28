import type { Game } from "./game";
import type { Point } from "./nature";
import { groupsOf, powers, type Hazard } from "./registry/disasters";
import { floodForecast, windForecast } from "./waterCycle";

type Track = ReturnType<typeof windForecast>;
// Infinity means outside the predicted footprint. An arrival of zero means
// the area is already affected. Thrust and later changes to the terrain are
// deliberately excluded, so this is exposure, not a prediction of deaths.
export type Threat = Point & {
  name: string;
  r: number;
  range: number;
  delay: number;
  arrival: (x: number, y: number, building?: boolean) => number;
  flood?: Map<number, number>;
  track?: Track;
  impacts?: Hazard[];
};

export function active(g: Game) {
  return !!(
    g.surges.length ||
    g.cyclones.length ||
    g.hazards.some((h) => h.id < 6 && h.ring < h.r)
  );
}
function collect(g: Game) {
  const all: Threat[] = [];
  for (const f of g.surges) {
    const flood = floodForecast(g.w, f);
    let delay = Infinity;
    for (const d of flood.values()) delay = Math.min(delay, d);
    all.push({
      x: f.x,
      y: f.y,
      r: f.r,
      range: f.r,
      flood,
      name: f.tsunami ? "Цунами" : "Наводнение",
      delay: Number.isFinite(delay) ? delay : -1,
      arrival: (x, y) => flood.get(y * 10000 + x) ?? Infinity,
    });
  }
  for (const c of g.cyclones) {
    const track = windForecast(g.w, c, g.tick);
    if (!track.length) continue;
    const first = track[0],
      last = track[track.length - 1];
    // dx never changes except at a map edge. Bound the search with the
    // actual track so that a turn near an edge stays inside the query too.
    const x = Math.round((first.x + last.x) / 2),
      y = Math.round((first.y + last.y) / 2);
    all.push({
      x,
      y,
      name: "Вихрь",
      r: c.r,
      track,
      delay: 0,
      range: Math.ceil(
        Math.max(...track.map((p) => Math.hypot(p.x - x, p.y - y))) + c.r,
      ),
      arrival: (u, v, building) => {
        for (const p of track) {
          const d = (p.x - u) ** 2 + (p.y - v) ** 2;
          if (d <= c.r * c.r && (!building || d < c.r * c.r)) return p.dt;
        }
        return Infinity;
      },
    });
  }
  for (const group of groupsOf(g.hazards)) {
    const impacts = group.filter((h) => h.id < 6 && h.ring < h.r);
    if (!impacts.length) continue;
    const h = impacts[0],
      name = powers[h.id].name;
    const pull = h.id === 3 && h.hit > g.tick;
    const x = Math.round(impacts.reduce((n, p) => n + p.x, 0) / impacts.length);
    const y = Math.round(impacts.reduce((n, p) => n + p.y, 0) / impacts.length);
    const range = Math.ceil(
      Math.max(
        ...impacts.map(
          (p) => Math.hypot(p.x - x, p.y - y) + p.r * (pull ? 2 : 1),
        ),
      ),
    );
    all.push({
      x,
      y,
      r: h.r,
      name,
      impacts,
      range,
      delay: Math.max(0, h.hit - g.tick),
      arrival: (u, v, building) => {
        for (const p of impacts) {
          const d = (p.x - u) ** 2 + (p.y - v) ** 2;
          if (p.ring >= 0 && d <= p.ring ** 2) continue;
          if (d <= p.r ** 2) return Math.max(0, p.hit - g.tick);
          if (pull && !building && d <= (2 * p.r) ** 2) return 0;
        }
        return Infinity;
      },
    });
  }
  return all;
}
type Cache = {
  tick: number;
  revision: number;
  waters: number;
  storms: number;
  blasts: number;
  list: Threat[];
};
const cache = new WeakMap<Game, Cache>();
export function threats(g: Game) {
  const v = cache.get(g);
  if (
    v &&
    v.tick === g.tick &&
    v.revision === g.w.overview.revision &&
    v.waters === g.surges.length &&
    v.storms === g.cyclones.length &&
    v.blasts === g.hazards.length
  )
    return v.list;
  const list = collect(g);
  cache.set(g, {
    tick: g.tick,
    revision: g.w.overview.revision,
    waters: g.surges.length,
    storms: g.cyclones.length,
    blasts: g.hazards.length,
    list,
  });
  return list;
}
export function threatened(list: Threat[], q: Point) {
  return list.some(
    (a) =>
      Math.abs(a.x - q.x) <= a.range &&
      Math.abs(a.y - q.y) <= a.range &&
      a.arrival(q.x, q.y) < Infinity,
  );
}

export type Warning = Pick<Threat, "x" | "y" | "name" | "range" | "delay"> & {
  people: number;
  houses: number;
  towns: string[];
  town: number;
  water: boolean;
  cells: number;
  impacts: number;
  camp?: Point;
  deployed?: Point;
  relief?: "ready" | "sent" | "unavailable";
};
export function exposure(g: Game, a: Threat): Warning {
  const { p } = g,
    scores = new Map<number, number>();
  let people = 0,
    houses = 0,
    soonest = Infinity;
  const count = (id: number, dt: number, points: number) => {
    scores.set(id, (scores.get(id) ?? 0) + points);
    soonest = Math.min(soonest, dt);
  };
  p.near(a.x, a.y, a.range, (i) => {
    const dt = a.arrival(p.x[i], p.y[i]);
    if (dt < Infinity) {
      people++;
      count(p.town[i], dt, 1);
    }
  });
  for (const [id, t] of g.towns.entries()) {
    if (
      !t.pop ||
      Math.abs(t.x - a.x) > a.range + 45 ||
      Math.abs(t.y - a.y) > a.range + 45
    )
      continue;
    const town = a.arrival(t.x, t.y, true);
    if (town < Infinity) count(id, town, 3);
    for (const b of t.houses) {
      if (b.hp <= 0) continue;
      const dt = a.arrival(b.x, b.y, true);
      if (dt < Infinity) {
        houses++;
        count(id, dt, 2);
      }
    }
    if (t.camp) {
      const dt = a.arrival(t.camp.x, t.camp.y, true);
      if (dt < Infinity) count(id, dt, 2);
    }
  }
  const cities = [...scores.keys()].sort(
    (l, r) => scores.get(r)! - scores.get(l)! || l - r,
  );
  return {
    x: a.x,
    y: a.y,
    name: a.name,
    range: a.range,
    delay: a.flood && soonest < Infinity ? soonest : a.delay,
    people,
    houses,
    towns: cities.map((i) => g.towns[i].name),
    town: cities[0] ?? -1,
    water: !!a.flood,
    cells: a.flood?.size ?? 0,
    impacts: a.impacts?.length ?? 0,
  };
}
