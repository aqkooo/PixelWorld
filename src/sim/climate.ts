import { hash } from "./math/rng";
import type { Laws } from "./registry/laws";
import { ages } from "./registry/ages";
import { index, key, samplePixel, type ChunkStore } from "./world/world";

export type Front = {
  x: number;
  y: number;
  r: number;
  kind: number;
  start: number;
  end: number;
};
export type Weather = {
  season: number;
  sky: number;
  degrees: number;
  wet: number;
  wind: number;
  yield: number;
};
// Kinds of sky, in the order of weatherTypes.
export const downpour = 5,
  heat = 6;
export const raining = (sky: number) => sky === 1 || sky === 4 || sky === downpour;
export function seasonAt(tick: number, southern: boolean, enabled: boolean) {
  return enabled ? (Math.floor(tick / 40) + (southern ? 2 : 0)) % 4 : 1;
}
// Local observations use the same cells as the map. Forecasts are a pure function
// of world state, so panning and opening the inspector cannot change the weather.
export function climate(
  w: ChunkStore,
  tick: number,
  laws: Laws,
  fronts: Front[],
  x: number,
  y: number,
): Weather {
  const a = w.chunks.get(key(x, y)),
    i = index(x, y),
    p = a ? undefined : samplePixel(w.c, x, y);
  const t = a ? a.temperature[i] : p!.t,
    h = a ? a.humidity[i] : p!.h;
  const south = w.c.template === 6 && y >= w.c.height * 0.5;
  const season = seasonAt(tick, south, laws.seasons);
  const amp =
    w.c.template === 6
      ? Math.min(1, Math.abs((y + 0.5) / w.c.height - 0.5) * 3.1)
      : 0.87;
  const shift = laws.seasons
    ? Math.cos(((tick - 60) / 160) * Math.PI * 2) * (south ? -1 : 1) * amp * 13
    : 0;
  const age = ages[w.age];
  const baseTemp = (t - 84) * 0.214 + shift + age.degrees;
  const cell = hash(
      Math.floor((x + tick * 0.18) / 128),
      Math.floor(y / 128),
      w.c.seed + Math.floor(tick / 60),
    ),
    wind = cell & 1 ? 1 : -1;
  let sky = 0;
  if (laws.weather) {
    const chance = (cell >>> 2) % 100;
    sky =
      chance < 3 + age.storm && h > (age.storm ? 90 : 140)
        ? 4
        : chance < 4 + age.storm + age.rain + h * 0.112
          ? 1
          : chance > 87 - age.drought + h * 0.048
            ? 2
            : 0;
    // The core of a strong front pours. High summer can bring a heat wave.
    if (sky === 1 && (cell >>> 10) % 100 < 22 + age.rain) sky = downpour;
    else if (
      (sky === 0 || sky === 2) &&
      (cell >>> 12) % 100 < (shift > 7 && baseTemp >= 22 ? 16 : baseTemp >= 33 ? 7 : 0) + (baseTemp >= 22 ? age.drought : 0)
    )
      sky = heat;
  }
  // The most recent weather brush takes precedence for its lifetime.
  for (let k = fronts.length - 1; k >= 0; k--) {
    const f = fronts[k];
    if (tick < f.end && (x - f.x) ** 2 + (y - f.y) ** 2 <= f.r * f.r) {
      sky = f.kind;
      break;
    }
  }
  if (raining(sky) && baseTemp < 1) sky = 3;
  const degrees = Math.round(
    baseTemp + (sky === heat ? 9 : sky === 2 ? 6 : raining(sky) ? -3 : 0),
  );
  const wet = Math.max(0, Math.min(255, h + age.wet + (sky === 2 ? -85 : sky === heat ? -60 : sky ? 68 : 0)));
  const growth =
    age.yield *
    (season === 3 ? 1 - amp * 0.78 : season === 2 ? 1 + amp * 0.46 : 1) *
    (degrees < 0 ? 0.46 : degrees > 38 ? 0.66 : 1) *
    (wet < 55 ? 0.46 : wet > 137 ? 1.16 : 1);
  return { season, sky, degrees, wet, wind, yield: growth };
}
import { frontRadius } from "./registry/brushes";
export function placeFront(
  fronts: Front[],
  x: number,
  y: number,
  radius: number,
  kind: number,
  tick: number,
) {
  const r = frontRadius(radius);
  const last = fronts.at(-1);
  if (
    last &&
    last.kind === kind &&
    last.r === r &&
    tick - last.start < 4 &&
    Math.hypot(x - last.x, y - last.y) < r * 0.55
  ) {
    last.x = x;
    last.y = y;
    last.start = tick;
    last.end = tick + 80;
    return;
  }
  if (fronts.length >= 32) fronts.shift();
  fronts.push({ x, y, r, kind, start: tick, end: tick + 80 });
}
