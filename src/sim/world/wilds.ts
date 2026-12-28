import { noise } from "../math/noise";
import { hash } from "../math/rng";
import type { WorldConfig } from "./world";

// Hand-shaped landscapes that need more than one elevation formula.
// Coordinates run from −1 to 1 on both axes, whatever the map size.
const clamp = (a: number, b = 0, c = 255) => Math.min(c, Math.max(b, a));
const layered = (u: number, v: number, s: number) =>
  noise(u * 2.6 + 0.51, v * 2.6 + 0.3, s) * 84 +
  noise(u * 9, v * 9, s + 43) * 34 +
  noise(u * 31, v * 31, s) * 14;

function continents(u: number, v: number, s: number) {
  // Two shores face each other across a strait with a few stepping stones.
  const bend = noise(v * 2.2, 7.3, s + 5) * 0.16;
  const side = (x: number) => ((u - x - bend) / 0.44) ** 2 + (v / 0.88) ** 2;
  const e = 163 - 62 * Math.min(2.2, side(-0.54), side(0.54));
  return e + layered(u, v, s);
}
function ring(u: number, v: number, s: number) {
  const r = Math.sqrt(u * u + v * v);
  const band = 158 - 262 * Math.abs(r - 0.69);
  const isle = 176 - 520 * r;
  return Math.max(band, isle) + layered(u, v, s) * 0.8;
}
function fjords(u: number, v: number, s: number) {
  const warp = noise(u * 3, v * 3, s + 9) * 0.3;
  const land = 176 - 74 * (u * u * 0.8 + v * v * 0.8);
  // Long narrow valleys, deeper towards the open sea.
  const valley = Math.abs(noise(u * 4.6 + warp, (v + u * 0.4) * 1.9, s + 17));
  const cut = clamp(1 - valley / 0.085, 0, 1) * (70 + 60 * Math.hypot(u, v));
  return land - cut + layered(u, v, s) * 0.75;
}
export function wilds(c: WorldConfig, x: number, y: number) {
  const u = (x / c.width) * 2 - 1,
    v = (y / c.height) * 2 - 1,
    s = c.seed,
    r = hash(x, y, s);
  const wet = noise(u * 3, v * 3, s + 1) * 175;
  if (c.template === 10) {
    // Springs feed green pockets in a sea of sand.
    const spring = noise(u * 5.2 + 3.7, v * 5.2 + 1.9, s + 71);
    const ridge = noise(u * 7 + 8, v * 3.4, s + 13);
    const e = Math.round(
      clamp(126 + noise(u * 2.4, v * 2.4, s) * 60 + (ridge > 0.3 ? (ridge - 0.3) * 260 : 0) - (spring > 0.42 ? (spring - 0.42) * 420 : 0)),
    );
    const h = clamp(44 + (spring > 0.1 ? (spring - 0.1) * 560 : 0) + wet * 0.12) | 0;
    const t = clamp(222 - Math.abs(v) * 40) | 0;
    let m =
      spring > 0.5 ? 1
      : spring > 0.42 ? 2
      : spring > 0.38 ? 22
      : spring > 0.12 ? (h + (r % 89) > 215 ? 5 : r % 23 === 0 ? 25 : 4)
      : spring > 0.09 ? 20
      : e > 176 ? 6
      : noise(u * 16, v * 6, s + 3) > 0.12 ? 26
      : 3;
    if (m === 6 && r % 11 === 0) m = r % 33 ? 12 : 13;
    if (m === 3 && r % 397 === 0) m = 20;
    return { m, e, h, t };
  }
  const shape = c.template === 8 ? continents : c.template === 9 ? ring : fjords;
  const e = Math.round(clamp(shape(u, v, s) + (r % 5) - 2));
  const cold = c.template === 11;
  const h = clamp((cold ? 158 : 138) + wet) | 0,
    t = clamp((cold ? 118 : 236) - Math.abs(v) * (cold ? 70 : 170) - e * 0.19 + noise(u * 9, v * 9, s + 43) * 40) | 0;
  let m =
    e < 54 ? 0
    : e < 84 ? 1
    : e < 99 ? 2
    : e < (cold ? 102 : 107) ? 3
    : e > (cold ? 176 : 198) ? 7
    : e > (cold ? 160 : 168) ? 6
    : h < 69 ? 3
    : h + (r % 89) > (cold ? 196 : 212) ? 5
    : 4;
  if (m === 6 && r % 9 === 0) m = r % 27 ? 12 : 13;
  else if (m === 5 && r % 29 === 0) m = 14;
  else if (m === 1 && r % 211 === 0) m = 18;
  return { m, e, h, t };
}
