import type { Point } from "./nature";
import { hash } from "./math/rng";
import { heightAt } from "./world/rivers";
import type { ChunkStore } from "./world/world";

// The wind is worked out from the seed, the clock and the lie of the land. It
// is never saved, so a reloaded world feels the very same gust.
export type Wind = {
  dx: number; // where it blows to, a unit vector
  dy: number;
  power: number; // 0 is a calm, 1 a gale
  lee: boolean; // a mountain stands in the way
  pass: boolean; // a valley squeezes it
};
const region = 384,
  spell = 90;
const tall = 34;
const lobe = (a: number, b: number, s: number) => {
  const h = hash(a, b, s),
    angle = ((h & 1023) / 1024) * 6.2832,
    force = 0.25 + ((h >>> 10) & 255) / 300;
  return [Math.cos(angle) * force, Math.sin(angle) * force];
};
// Smooth in time and space: neighbouring places share nearly the same wind.
export function breeze(seed: number, tick: number, x: number, y: number): [number, number] {
  const u = x / region,
    v = y / region,
    t = tick / spell,
    i = Math.floor(u),
    j = Math.floor(v),
    k = Math.floor(t);
  const main = ((hash(seed, 7, 311) & 1023) / 1024) * 6.2832;
  let dx = Math.cos(main) * 0.3,
    dy = Math.sin(main) * 0.3;
  for (let c = 0; c < 8; c++) {
    const a = c & 1,
      b = (c >> 1) & 1,
      d = c >> 2;
    const w = (a ? u - i : 1 - u + i) * (b ? v - j : 1 - v + j) * (d ? t - k : 1 - t + k);
    const q = lobe((i + a) * 37 + k + d, j + b, seed + 619);
    dx += q[0] * w;
    dy += q[1] * w;
  }
  return [dx, dy];
}
// Mountains shelter the far side, turn the wind along their foot and make it
// race through a valley.
export function windAt(w: ChunkStore, tick: number, x: number, y: number, sky = 0): Wind {
  const [a, b] = breeze(w.c.seed, tick, x, y),
    size = Math.hypot(a, b) || 1;
  let dx = a / size,
    dy = b / size,
    power = Math.min(1, size * 0.85) + (sky === 4 ? 0.35 : sky === 5 ? 0.2 : sky === 6 ? -0.15 : 0);
  const here = heightAt(w, x, y);
  const rise = (u: number, v: number, far: readonly number[]) => {
    let top = 0;
    for (const d of far) top = Math.max(top, heightAt(w, Math.round(x + u * d), Math.round(y + v * d)) - here);
    return top;
  };
  const behind = rise(-dx, -dy, [4, 8, 14]),
    left = rise(dy, -dx, [4, 8]),
    right = rise(-dy, dx, [4, 8]);
  const lee = behind >= tall,
    pass = left >= tall && right >= tall;
  if (pass) power *= 1.4;
  else if (rise(dx, dy, [4, 8]) >= tall) {
    // Turn towards the lower flank.
    const side = left <= right ? 1 : -1;
    [dx, dy] = [dy * side, -dx * side];
    power *= 0.8;
  }
  if (lee && !pass) power *= Math.max(0.2, 1 - behind / 80);
  return { dx, dy, power: Math.max(0, Math.min(1, power)), lee: lee && !pass, pass };
}
// One step with the wind on the grid.
export const gust = (a: Wind): Point => ({ x: Math.round(a.dx), y: Math.round(a.dy) });

export const windNames = [
  ["штиль", "calm"],
  ["слабый", "light"],
  ["свежий", "fresh"],
  ["сильный", "strong"],
  ["буря", "gale"],
] as const;
export const windForce = (power: number) => (power < 0.15 ? 0 : power < 0.4 ? 1 : power < 0.65 ? 2 : power < 0.88 ? 3 : 4);
const arrows = ["→", "↘", "↓", "↙", "←", "↖", "↑", "↗"];
export const windArrow = (a: { dx: number; dy: number }) => arrows[(Math.round((Math.atan2(a.dy, a.dx) / 6.2832) * 8) + 8) % 8];
export function windText(a: Wind, english: boolean) {
  const force = windForce(a.power);
  return (
    (force ? windArrow(a) + " " : "") +
    windNames[force][+english] +
    (a.lee ? (english ? ", sheltered by hills" : ", горы укрывают") : a.pass ? (english ? ", funnelled by a valley" : ", тянет по ущелью") : "")
  );
}
