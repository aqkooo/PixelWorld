import { noise } from "../math/noise";
import { hash } from "../math/rng";
import type { WorldConfig } from "./world";
import { packedEarth } from "./earth-data";

const SW = 1440,
  SH = 720;
let grid: Uint8Array | undefined;

// The fixed global source is shared by all world sizes. No raster copy per planet.
function atlas() {
  if (grid) return grid;
  const bytes = atob(packedEarth),
    result = new Uint8Array(SW * SH);
  let pos = 0;
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes.charCodeAt(i);
    const end = pos + (b >>> 4) + 1;
    result.fill(b & 15, pos, end);
    pos = end;
  }
  if (pos !== result.length) throw Error("Неполная карта Земли");
  return (grid = result);
}
export function latLon(c: WorldConfig, x: number, y: number) {
  return {
    lat: 90 - (180 * (y + 0.5)) / c.height,
    lon: (360 * (x + 0.5)) / c.width - 180,
  };
}
const elevations = [
  13, 25, 39, 51, 66, 81, 93, 106, 112, 120, 130, 143, 158, 181, 218, 94,
];
const byte = (v: number) => Math.min(255, Math.max(0, Math.round(v)));
const sq = (v: number) => v * v;
const dry = (
  lon: number,
  lat: number,
  x: number,
  y: number,
  rx: number,
  ry: number,
) => Math.max(0, 1 - sq((lon - x) / rx) - sq((lat - y) / ry));
// Broad rain shadows rather than a fictional desert belt around both tropics.
function rainShadow(x: number, y: number) {
  return Math.max(
    dry(x, y, 13, 23, 38, 11) * 1.65,
    dry(x, y, 47, 24, 15, 11) * 1.6,
    dry(x, y, 133, -25, 22, 13) * 1.4,
    dry(x, y, 20, -24, 11, 11),
    dry(x, y, 70, 36, 29, 13) * 1.25,
    dry(x, y, 99, 42, 25, 9) * 1.3,
    dry(x, y, -112, 31, 13, 14) * 1.1,
    dry(x, y, -70, -24, 5, 17) * 1.15,
    dry(x, y, -68, -44, 9, 11) * 0.9,
    dry(x, y, 46, 9, 8, 8),
  );
}
function vegetation(e: number, h: number, t: number, cover: number, r: number) {
  if (e > 205 || t < 23) return 7;
  if (e > 169) return r % 23 === 0 ? (r % 69 === 0 ? 13 : 12) : 6;
  if (h < 55) return 26;
  if (h < 85) return 20;
  if (t > 52 && h + cover > 179) return r % 59 ? 5 : 14;
  return t > 74 && h > 111 && (r % 83 === 0 || (cover > 25 && r % 13 === 0))
    ? 25
    : 4;
}
export function earth(c: WorldConfig, x: number, y: number) {
  const a = atlas(),
    { lat, lon } = latLon(c, x, y),
    i = Math.floor(((x + 0.5) * SW) / c.width),
    j = Math.floor(((y + 0.5) * SH) / c.height),
    id = j * SW + i,
    code = a[id],
    r = hash(x, y, c.seed),
    e = elevations[code],
    latitude = Math.abs(lat),
    wet = code === 15,
    polar = lat < -62 || (lat > 60 && lon > -71 && lon < -17 && code >= 11),
    t = byte(
      229 -
        latitude * 2.45 -
        Math.max(0, e - 115) * 0.83 +
        (polar ? -42 : 0) +
        noise(lon / 13, lat / 13, 61) * 16,
    );
  let m: number, h: number;
  if (code < 7 || wet) {
    h = 244;
    m = wet ? 21 : code < 4 ? 0 : code === 6 ? 2 : r % 251 === 0 ? 18 : 1;
    if (
      !wet &&
      (latitude > 79 + noise(lon / 8, lat / 5, 21) * 6 || (lat < -68 && t < 5))
    )
      m = 23;
  } else {
    const river =
      a[id - 1] === 15 ||
      a[id + 1] === 15 ||
      a[id - SW] === 15 ||
      a[id + SW] === 15;
    h = byte(
      154 +
        Math.max(0, 15 - latitude) * 5 +
        Math.max(0, 14 - Math.abs(53 - latitude)) * 1.8 +
        noise(lon / 9, lat / 7, 3) * 61 +
        noise(lon / 3, lat / 3, c.seed) * 21 -
        rainShadow(lon, lat) * 123 +
        (river ? 81 : 0),
    );
    const coastal =
      code === 7 &&
      (a[id - 1] < 7 || a[id + 1] < 7 || a[id - SW] < 7 || a[id + SW] < 7);
    m = polar
      ? 7
      : coastal && t > 95
        ? 3
        : river && t > 90 && h > 190 && r % 4 === 0
          ? 22
          : vegetation(
              e,
              h,
              t,
              noise(lon / 3, lat / 2, c.seed + 99) * 64 + (r % 13) - 6,
              r,
            );
  }
  return { m, e, h, t };
}

const smooth = (v: number) => {
  const k = Math.min(1, Math.max(0, v));
  return k * k * (3 - 2 * k);
};
// One continuous alpine valley across chunk boundaries. Branches meet the same
// meandering centreline, and a widening estuary blends into a protected bay.
function channel(v: number, seed: number) {
  return (
    0.024 * Math.sin(v * 31) +
    0.009 * Math.sin(v * 63 + 0.4) +
    0.018 * noise(4.4, v * 14, seed)
  );
}
export function valley(c: WorldConfig, x: number, y: number) {
  const u = (x + 0.5) / c.width - 0.5,
    v = (y + 0.5) / c.height - 0.5,
    s = c.seed,
    r = hash(x, y, s);
  const relief = noise(u * 6 + 1.1, v * 6 + 0.1, s + 4),
    hills = noise(u * 17 + 3, v * 16, s + 47),
    crags = noise(u * 54, v * 54, s + 6),
    detail = noise(u * 119, v * 119, s + 71),
    ridges = 1 - Math.abs(noise(u * 28 + 0.4, v * 27, s + 3)),
    meander = channel(v, s),
    dist = Math.abs(u - meander),
    branch = Math.abs(
      u -
        channel(-0.039, s) -
        (v + 0.039) * 1.28 -
        Math.sin((v + 0.039) * 57) * 0.012,
    ),
    westFork = Math.abs(
      u -
        channel(-0.115, s) +
        (v + 0.115) * 0.94 +
        Math.sin((v + 0.115) * 49) * 0.023,
    ),
    stream =
      Math.min(
        Math.max(
          dist -
            (0.004 +
              0.006 * smooth((v + 0.28) * 3) +
              0.03 * smooth((v - 0.011) * 12)),
          -v - 0.272,
        ),
        Math.max(branch - 0.004, v + 0.039, -v - 0.2),
        Math.max(westFork - 0.004, v + 0.115, -v - 0.29),
      ) +
      detail * 0.0016,
    ridge = smooth(
      (-0.048 - v + relief * 0.058 + hills * 0.016 + Math.abs(u) * 0.19) * 10,
    ),
    shore =
      0.083 -
      v +
      0.054 * Math.sin(u * 20 - 0.8) +
      0.091 * relief +
      0.028 * hills +
      0.01 * crags +
      0.003 * detail,
    ocean = Math.min(
      shore,
      0.415 - Math.abs(u) + 0.15 * relief,
      0.436 + v + 0.105 * hills,
    ),
    land = Math.min(1, ocean * 23),
    steep = smooth(stream * 34),
    z =
      100 +
      land * (23 + relief * 17 + hills * 15) +
      ridge * (60 + ridges * 50 + hills * 31) * steep +
      crags * (5 + ridge * 23) +
      detail * (2 + ridge * 9) +
      ((r % 3) - 1),
    valleyFloor = 109 + Math.max(0, -v) * 49 + stream * 575,
    e = byte(
      land > 0
        ? Math.min(z, Math.max(valleyFloor, 100))
        : Math.max(8, 100 + ocean * 501 + crags * 4),
    ),
    h = byte(
      142 +
        noise(u * 8 + 0.38, v * 7, s + 33) * 90 +
        crags * 26 +
        78 * (1 - smooth(stream * 47)) +
        Math.min(0, u) * 70,
    ),
    t = byte(139 + v * 150 - 0.63 * (e - 127) + relief * 29),
    cover =
      noise(u * 35 + 0.7, v * 35 + 0.6, s + 5) * 87 +
      hills * 45 +
      (r % 19) -
      10;
  let m: number;
  if (stream < 0 && ocean >= 0)
    return { m: 21, e: byte(92 + Math.max(0, -v) * 40), h: 254, t };
  if (e < 99) m = e < 51 ? 0 : e < 79 ? (r % 191 === 0 ? 18 : 1) : 2;
  else if (e < 107) m = 3;
  else if (stream < 0.005 && h > 146) m = r % 4 ? 22 : 4;
  else m = vegetation(e, h, t, cover, r);
  return { m, e, h, t };
}
