import { climate } from "../sim/climate";
import { citizen, family, townReport } from "../sim/almanac";
import { Game, dist } from "../sim/game";
import type { Point } from "../sim/nature";
import { index, key, samplePixel } from "../sim/world/world";
import { latLon } from "../sim/world/atlas";
import { solarTime } from "../sim/solar";
import { materials } from "../sim/registry/materials";
import { biomes } from "../sim/registry/biomes";
import { arms } from "../sim/registry/fleet";
import { school as schoolKind } from "../sim/registry/services";
import { modes } from "../sim/registry/eras";
import { seasons, weatherTypes } from "../sim/registry/laws";

export function inspectAt(
  g: Game,
  point: Point,
  selected: number,
  i: number,
  following: boolean,
  english: boolean,
) {
  const { w, p } = g,
    town = g.towns[selected],
    alive = i >= 0 && !!p.hp[i];
  const x = alive ? p.x[i] : point.x,
    y = alive ? p.y[i] : point.y;
  const a = w.chunks.get(key(x, y)),
    b = a ? undefined : samplePixel(w.c, x, y);
  const cell = index(x, y),
    info = climate(w, g.tick, g.laws, g.fronts, x, y);
  const lines = [
    materials[w.read(x, y)].name + " · " + biomes[a?.biome[cell] ?? b!.b].name,
    "X " + x + "   Y " + y + "   ↑ " + (a?.elevation[cell] ?? b!.e),
    seasons[info.season][+english] +
      " · " +
      weatherTypes[info.sky][+english] +
      " · " +
      info.degrees +
      " °C",
    (english ? "Humidity " : "Влажность ") + Math.round(info.wet / 2.55) + "%",
  ];
  if (w.c.template === 6) {
    const { lat, lon } = latLon(w.c, x, y);
    lines.push(
      (english ? "Solar time " : "Солнечное время ") +
        solarTime(w.c, g.tick, x),
    );
    lines.push(
      Math.abs(lat).toFixed(2) +
        "° " +
        (lat >= 0 ? "N" : "S") +
        " · " +
        Math.abs(lon).toFixed(2) +
        "° " +
        (lon >= 0 ? "E" : "W"),
    );
  }
  const here = { x, y };
  const animal = g.animals.find((an) => dist(an, here) <= 2);
  if (animal) lines.push(animal.kind);
  const house = town?.houses
    .filter((h) => h.hp > 0 && dist(h, here) <= 2.45)
    .sort((a, b) => dist(a, here) - dist(b, here))[0];
  for (const a of g.trips)
    if (dist(a, here) < 6 && lines.length < 8)
      lines.push(
        a.aid
          ? english
            ? "Relief · 16 food, 4 wood, 2 stone"
            : "Помощь · 16 еды, 4 дерева, 2 камня"
          : (a.mode ? modes[a.mode][+english] : a.kind) +
              " · сила " +
              a.power +
              (a.weapon !== undefined ? " · " + arms[a.weapon] : ""),
      );
  const stuck = alive && p.x[i] === p.targetX[i] && p.y[i] === p.targetY[i];
  const school =
    alive &&
    town.houses.some(
      (h) =>
        h.kind === schoolKind &&
        h.hp > 0 &&
        h.x === p.targetX[i] &&
        h.y === p.targetY[i],
    );
  return {
    lines,
    house,
    town: selected,
    person: i,
    following,
    star: i >= 0 ? p.stars.includes(i) : town && g.nations[town.nation].star,
    resident: i >= 0 ? citizen(g, i) : undefined,
    related: i >= 0 ? family(g, i) : undefined,
    sheltering: alive && p.safeUntil[i] > g.tick,
    seekingCare:
      alive &&
      town.camp &&
      town.camp.x === p.targetX[i] &&
      town.camp.y === p.targetY[i] &&
      (p.hp[i] < 80 || p.sick[i] > 0 || !g.walk(town.x, town.y)),
    atSchool: school,
    stuck,
    place: town ? townReport(g, selected) : undefined,
    target: alive ? { x: p.targetX[i], y: p.targetY[i] } : undefined,
  };
}
export type Card = ReturnType<typeof inspectAt>;

// At street level the body is above its ground cell. Prefer a visible person
// under the cursor, then the building, then the nearest town.
export function pickResident(g: Game, x: number, y: number, zoom: number) {
  let best = -1,
    score = Infinity;
  const p = g.p,
    radius = Math.max(3, Math.ceil(6 / zoom) + 1);
  p.near(Math.floor(x), Math.floor(y), radius, (i) => {
    const top = p.age[i] < 24 ? 0.55 : p.age[i] < 64 ? 0.8 : 1.05;
    const dx = x - p.x[i] - 0.5,
      dy = y - p.y[i] - 0.5 + (zoom >= 3.6 ? top : 0);
    const d = dx * dx + dy * dy * 0.5;
    if (d <= Math.max(0.92, 6 / zoom) ** 2 && d <= score) {
      best = i;
      score = d;
    }
  });
  return best;
}
