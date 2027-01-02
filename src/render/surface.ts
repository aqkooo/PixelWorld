import { grade } from "./grain";
import { clamp, type Chunk } from "../sim/world/world";
import { materials, water } from "../sim/registry/materials";
import { biomes } from "../sim/registry/biomes";
import { hash } from "../sim/math/rng";
import { sea } from "./coast";

const palette = materials.map((m) => parseInt(m.color.slice(1), 16)),
  colors = biomes.map((b) => parseInt(b.color.slice(1), 16));
export function mix(a: number, b: number, f: number) {
  const t = Math.max(0, Math.min(1, f)),
    s = 1 - t;
  return (
    (((a >> 16) * s + (b >> 16) * t) << 16) |
    ((((a >> 8) & 255) * s + ((b >> 8) & 255) * t) << 8) |
    (((a & 255) * s + (b & 255) * t) | 0)
  );
}
function depth(e: number) {
  if (e < 48) return mix(0x162f64, 0x18568a, (e - 5) / 43);
  if (e < 77) return mix(0x18568a, 0x1f8cb3, (e - 48) / 29);
  return mix(0x1f8cb3, 0x6dd9c4, (e - 77) / 22);
}
function meadow(h: number, t: number, e: number) {
  const grass = mix(0xdbbd66, 0x9fce59, (h - 40) / 80);
  const humid = mix(grass, 0x53af64, (h - 124) / 96);
  const cold = mix(0x9da980, 0x5e9984, (h - 52) / 130);
  return mix(humid, cold, Math.max((93 - t) / 57, (e - 143) / 45));
}
function surface(
  m: number,
  e: number,
  t: number,
  h: number,
  r: number,
  n: number,
) {
  switch (m) {
    case 0:
    case 1:
    case 2:
    case 18:
      return depth(e);
    case 28:
      return mix(0x30739c, 0x5fbbcb, (n + 12) / 24);
    case 21:
      return mix(0x2588ac, 0x46bfbd, (n + 12) / 24);
    case 22:
      return 0x78ac63;
    case 23:
      return 0xb2e0ee;
    case 3:
      return h < 69 && e > 107
        ? 0xe8bd71
        : mix(0xdcaa64, 0xffe099, (e - 98) / 9);
    case 26:
      return mix(0xe2aa58, 0xf2cc78, (n + 14) / 28);
    case 20:
      return 0xd6b452;
    case 4:
    case 15:
    case 25:
      return meadow(h, t, e);
    case 29:
      return mix(0x5d5a78, 0x8c6b9c, (n + 14) / 28);
    case 30:
      return mix(0x6fa9c4, 0xc3eef6, (n + 14) / 28);
    case 31:
      return mix(0xc9a94f, 0xe0cd72, (n + 14) / 28);
    case 5:
    case 14:
      return t < 85
        ? mix(0x295f5d, 0x498368, (r % 13) / 15)
        : mix(0x286947, 0x61a748, (r % 11) / 14);
    case 6:
    case 12:
    case 13:
      return mix(0x776858, 0x9696a0, (e - 163) / 34);
    case 7:
      return mix(0xabc9dc, 0xf0f5ed, (e - 193) / 29);
    case 8:
      return 0xb7804c;
    case 16:
      return 0xd9aa69;
    case 17:
      return 0xb5a899;
    case 19:
      return 0x393753;
    case 24:
      return 0x95613b;
    default:
      return palette[m];
  }
}
const grass = (m: number) =>
  m === 4 || m === 5 || m === 14 || m === 25 || m === 15 || m === 20 || m === 29 || m === 31;
const resources = [6, 12, 13, 14, 18, 25, 30];
export const fullTile = { x: 0, y: 0, width: 256, height: 256 };
type Area = typeof fullTile;
// Changed blocks, joined into strips. Two people working at opposite ends of
// a chunk no longer cost a redraw of everything between them.
export function regions(a: Chunk, all: boolean) {
  if (all) return [fullTile];
  const out: Area[] = [];
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++) {
      if (!a.dirtyBlocks[y * 8 + x]) continue;
      const last = out[out.length - 1];
      if (last && last.y === y * 32 && last.x + last.width === x * 32)
        last.width += 32;
      else out.push({ x: x * 32, y: y * 32, width: 32, height: 32 });
    }
  return out;
}
export function pixels(a: Chunk, layer: number, area = fullTile) {
  const buf = new Uint8ClampedArray(area.width * area.height * 4),
    mats = a.material,
    heights = a.elevation;
  let out = 0;
  for (let y = area.y; y < area.y + area.height; y++) {
    for (let x = area.x; x < area.x + area.width; x++, out += 4) {
      if (y >= a.height || x >= a.width) continue;
      const i = y * 256 + x,
        m = mats[i],
        h = a.humidity[i],
        t = a.temperature[i],
        e = heights[i];
      const wx = a.x + x * a.stride,
        wy = a.y + y * a.stride,
        r = hash(wx, wy, 47),
        speck = (r % 11) - 5,
        patch = (hash(wx >> 2, wy >> 2, 219) % 9) - 4;
      const l = x ? i - 1 : i,
        u = y ? i - 256 : i,
        d = y + 1 < a.height ? i + 256 : i,
        rgt = x + 1 < a.width ? i + 1 : i;
      const gradient =
        (heights[d] - heights[u]) * 0.58 + (heights[rgt] - heights[l]) * 0.42;
      const relief = clamp(gradient * (e >= 166 ? 2.5 : 1.4), -37, 32);
      let rgb: number,
        light = 0;
      if (layer === 4) rgb = colors[a.biome[i]];
      else if (layer === 5)
        rgb =
          t < 114
            ? mix(0x375997, 0xd8f2c5, t / 114)
            : mix(0xd8f2c5, 0xe15133, (t - 114) / 120);
      else if (layer === 6) rgb = mix(0xe5bb62, 0x1e689a, h / 255);
      else if (layer === 7)
        rgb = resources.includes(m)
          ? palette[m]
          : water(m)
            ? 0x16304a
            : 0x344344;
      else if (layer === 9) {
        rgb = water(m)
          ? depth(e)
          : e < 144
            ? mix(0x519764, 0xe3c87d, (e - 99) / 45)
            : mix(0xb5754b, 0xfcfaec, (e - 144) / 84);
        light = relief * 0.76;
      } else if (layer === 10) {
        const potential =
          materials[m].fertility * Math.min(1, h / 158, t / 115);
        rgb = water(m) ? 0x205171 : mix(0x995c47, 0x9fe253, potential);
      } else {
        const n = patch + speck;
        rgb = surface(m, e, t, h, r, n);
        if (water(m)) {
          const shore =
            !water(mats[l]) ||
            !water(mats[rgt]) ||
            !water(mats[u]) ||
            !water(mats[d]);
          if (shore)
            rgb = mix(
              rgb,
              m === 21 ? 0x88e3cf : 0xb4f3d9,
              m === 21 ? 0.45 : 0.52,
            );
          light = Math.round(
            speck * 0.46 + Math.sin(wy * 1.45 + wx * 0.22) * 2,
          );
        } else if (grass(m)) {
          light = n * 0.88 + clamp(relief, -10, 10);
          if (sea(mats[l]) || sea(mats[rgt]) || sea(mats[u]) || sea(mats[d])) {
            rgb = mix(rgb, 0xf0cf8e, 0.72);
            light = 19 + n * 0.5;
          }
          if (m !== 5 && (mats[u] === 5 || mats[l] === 5)) light -= 14;
          if (water(mats[d])) light -= 19;
        } else if (m === 6 || m === 7 || m === 12 || m === 13 || m === 30) {
          light = n + relief;
          if (grass(mats[d])) light -= 16;
        } else if (m === 3 || m === 26) light = n * 0.44 + relief * 0.44;
        else light = speck;
      }
      if (layer === 0) rgb = grade(rgb);
      buf[out] = (rgb >> 16) + light;
      buf[out + 1] = ((rgb >> 8) & 255) + light;
      buf[out + 2] = (rgb & 255) + light * 0.75;
      buf[out + 3] = 255;
    }
  }
  return buf;
}
