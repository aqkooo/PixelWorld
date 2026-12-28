import type { Game } from "../sim/game";
import type { Camera } from "./camera";
import type { Context } from "./pixel";
import { water } from "../sim/registry/materials";
import { darkness, localDay } from "../sim/solar";
import { hash } from "../sim/math/rng";

let halo: OffscreenCanvas | undefined;
export function glow(
  ctx: Context,
  x: number,
  y: number,
  r: number,
  strength: number,
) {
  if (!halo) {
    halo = new OffscreenCanvas(49, 49);
    const b = halo.getContext("2d")!,
      img = b.createImageData(49, 49);
    for (let j = 0; j < 49; j++)
      for (let i = 0; i < 49; i++) {
        const d = ((i - 24) ** 2 + (j - 24) ** 2) / 576;
        if (d >= 1) continue;
        const energy = (1 - d) / (1 + 7 * d);
        const a = Math.floor(energy * 24 + (hash(i, j, 8) % 100) / 100);
        img.data.set(
          [
            255,
            148 + Math.round(energy * 78),
            64 + Math.round(energy * 80),
            a * 10,
          ],
          4 * (j * 49 + i),
        );
      }
    b.putImageData(img, 0, 0);
  }
  const prev = ctx.globalAlpha;
  ctx.globalAlpha = Math.min(1, prev * strength);
  ctx.drawImage(
    halo,
    Math.round(x - r),
    Math.round(y - r),
    Math.ceil(2 * r),
    Math.ceil(2 * r),
  );
  ctx.globalAlpha = prev;
}

export function ripple(y: number, t: number) {
  return Math.round(
    1.6 * Math.sin(y * 1.7 + t * 0.32) + Math.sin(0.61 * y - t * 0.24),
  );
}

// Everything below is worked out for a slightly larger area than the screen and
// kept for a while. Sunlight moves slowly, and reflections are refreshed ten
// times a second, so most frames only copy two finished pictures.
type Scene = {
  world: object;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  scale: number;
  time: number;
  frames: number;
  light: OffscreenCanvas;
  runs: number[]; // x, y, width, depth
  glints: number[]; // x, y, seed
  fires: number[];
  air: number;
};
let scene: Scene | undefined;
let mirror: OffscreenCanvas | undefined, ripples: OffscreenCanvas | undefined;
let shot = { x: 0, y: 0, z: 0, age: 99, world: undefined as object | undefined };
const margin = 6,
  reach = 8;
function survey(
  g: Game,
  c: Camera,
  phase: number,
  time: number,
  night: boolean,
  sky: number,
): Scene | undefined {
  const { z } = c,
    { w } = g;
  const [lo, hi] = c.bounds(),
    x0 = Math.max(0, Math.floor(lo.x) - margin),
    y0 = Math.max(0, Math.floor(lo.y) - margin),
    x1 = Math.min(w.c.width, Math.ceil(hi.x) + margin),
    y1 = Math.min(w.c.height, Math.ceil(hi.y) + margin);
  if (x1 <= x0 || y1 <= y0) return;
  const dark = night ? darkness(w.c, time, c.x, c.y) : 0;
  const dir = Math.sin(
    (w.c.template === 6
      ? localDay(time, c.x / w.c.width) - 0.5
      : (time - 5) / 420) *
      Math.PI *
      2,
  );
  const cols = x1 - x0,
    rows = y1 - y0,
    nx = cols + 2 * reach,
    ny = rows + reach;
  const mask = new Uint8Array(nx * ny),
    wet = new Uint8Array(nx * ny);
  const fires: number[] = [],
    glints: number[] = [],
    runs: number[] = [];
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const x = x0 + i - reach,
        y = y0 + j - reach,
        at = j * nx + i;
      if (!w.inside(x, y)) continue;
      const m = w.read(x, y);
      if (m === 5 || m === 14) mask[at] = (hash(x, y, w.c.seed) % 5) + 2;
      else if (m === 6 || m === 7) mask[at] = 7;
      else if (m === 11 || m === 9) fires.push(x, y);
      else if (water(m)) {
        wet[at] = 1;
        if (
          j >= reach &&
          i >= reach &&
          i < nx - reach &&
          glints.length < 3600 &&
          hash(x, y, 56) % 6 === 0
        )
          glints.push(x, y, hash(x, y, 91) % 29);
      }
    }
  // Neighbouring cells of one bank share a strip of reflected picture.
  for (let j = reach; j < ny && runs.length < 1600; j++) {
    let from = -1,
      depth = 0;
    for (let i = reach; i <= nx - reach; i++) {
      let d = 0;
      if (i < nx - reach && wet[j * nx + i] && y0 + j > reach && !wet[(j - 1) * nx + i]) {
        d = 1;
        while (d < 7 && j + d < ny && wet[(j + d) * nx + i]) d++;
      }
      if (d === depth) continue;
      if (depth) runs.push(x0 + from - reach, y0 + j - reach, i - from, depth);
      from = i;
      depth = d;
    }
  }
  for (const town of g.towns) {
    if (
      town.x < x0 - 70 ||
      town.x > x1 + 70 ||
      town.y < y0 - 70 ||
      town.y > y1 + 70
    )
      continue;
    for (const b of town.houses) {
      const i = b.x - x0 + reach,
        j = b.y - y0 + reach;
      if (b.hp && i >= 0 && i < nx && j >= 0 && j < ny)
        mask[j * nx + i] = Math.min(8, 3 + b.level);
    }
  }
  // Integrate transmitted sunlight along eight samples through the height mask.
  // Oblique rays travel further in haze near sunrise and sunset.
  const scale = z >= 10 ? 3 : 2,
    width = cols * scale,
    height = rows * scale;
  let light = scene?.light;
  if (!light || light.width !== width || light.height !== height)
    light = new OffscreenCanvas(width, height);
  const l = light.getContext("2d")!,
    img = l.createImageData(width, height),
    data = img.data;
  const air = (1 - dark) * (sky === 1 || sky === 4 ? 0.28 : 1);
  const offsets = new Int32Array(scale * reach);
  for (let sub = 0; sub < scale; sub++)
    for (let i = 0; i < reach; i++)
      offsets[sub * reach + i] =
        Math.floor((sub + 0.5) / scale + dir * (i + 1)) - (i + 1) * nx;
  const steep = 1.4 - 0.68 * Math.abs(dir),
    warm = 1 + 3 * Math.abs(dir),
    bright = 7 + 10 * Math.abs(dir);
  // Broken cloud cover projects narrow bands of warm haze. Coordinates
  // follow the world so the sunbeams do not stick to the camera.
  const shafts = Float32Array.from({ length: 128 }, (_, i) => {
    const noise = hash(i, 31, w.c.seed);
    return noise % 8 === 0 ? 1 : noise % 4 === 0 ? 0.42 : 0;
  });
  const band = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) {
    const n = i >> 3,
      f = (i & 7) / 8;
    band[i] = (shafts[n] * (1 - f) + shafts[(n + 1) & 127] * f) ** 1.4;
  }
  let k = 0;
  for (let j = 0; j < height; j++) {
    const row = (Math.floor(j / scale) + reach) * nx + reach,
      base = (x0 + dir * (y0 + j / scale) + phase * 0.019) * 0.44;
    for (let i = 0; i < width; i++, k += 4) {
      const pos = row + ((i / scale) | 0),
        sub = (i % scale) * reach;
      let visibility = 1,
        scatter = 0;
      for (let d = 0; d < reach; d++) {
        if (mask[pos + offsets[sub + d]] > d * steep) visibility *= 0.47;
        scatter += visibility;
      }
      if (scatter < 5) {
        data[k] = 24;
        data[k + 1] = 39;
        data[k + 2] = 65;
        data[k + 3] = (5 - scatter) * 8 * air;
      } else {
        const beam = band[Math.floor((base + (i / scale) * 0.44) * 8) & 1023];
        data[k] = 255;
        data[k + 1] = 225;
        data[k + 2] = 158;
        data[k + 3] = (scatter - 5) * (warm + beam * bright) * air;
      }
    }
  }
  l.putImageData(img, 0, 0);
  return { world: w, x0, y0, x1, y1, scale, time, frames: 0, light, runs, glints, fires, air };
}
function reflect(ctx: Context, c: Camera, phase: number, runs: number[]) {
  const { w, h, z } = c;
  if (!mirror || !ripples || mirror.width !== w || mirror.height !== h) {
    mirror = new OffscreenCanvas(w, h);
    ripples = new OffscreenCanvas(w, h);
  }
  const src = mirror.getContext("2d")!,
    out = ripples.getContext("2d")!;
  src.clearRect(0, 0, w, h);
  src.drawImage(ctx.canvas, 0, 0);
  out.globalAlpha = 1;
  out.clearRect(0, 0, w, h);
  out.imageSmoothingEnabled = false;
  const strip = Math.max(2, Math.round(z / 5));
  for (let i = 0; i < runs.length; i += 4) {
    const y = runs[i + 1],
      depth = runs[i + 3],
      p = c.worldToScreen(runs[i], y),
      left = Math.round(p.x),
      width = Math.round(p.x + z * runs[i + 2]) - left,
      top = Math.round(p.y);
    if (left > w || left + width < 0 || top > h || top + depth * z < 0) continue;
    for (let k = strip; k < depth * z && top + k < h; k += strip) {
      const sy = top - Math.round(k * 1.28) - strip;
      if (sy < 0) break;
      const dx = ripple(y * 6 + k / strip, phase) * Math.max(1, strip / 2);
      out.globalAlpha = 0.57 / (1 + k / (z * 3));
      out.drawImage(
        mirror,
        left + Math.round(dx),
        sy,
        width,
        strip,
        left,
        top + k,
        width,
        Math.min(strip, Math.round(depth * z) - k),
      );
    }
  }
}
export function optics(
  ctx: Context,
  g: Game,
  c: Camera,
  phase: number,
  time: number,
  night: boolean,
  sky: number,
) {
  const { z, w, h } = c;
  if (z < 4 || (w * h) / (z * z) > 52000) return;
  const [lo, hi] = c.bounds();
  if (
    !scene ||
    scene.world !== g.w ||
    scene.scale !== (z >= 10 ? 3 : 2) ||
    lo.x < scene.x0 - 1 && scene.x0 > 0 ||
    lo.y < scene.y0 - 1 && scene.y0 > 0 ||
    hi.x > scene.x1 + 1 && scene.x1 < g.w.c.width ||
    hi.y > scene.y1 + 1 && scene.y1 < g.w.c.height ||
    Math.abs(time - scene.time) >= 8 ||
    ++scene.frames > 90
  )
    scene = survey(g, c, phase, time, night, sky);
  if (!scene) return;
  const { runs, glints, fires, air, light } = scene;
  ctx.save();
  if (runs.length) {
    const moved = Math.abs(c.x - shot.x) + Math.abs(c.y - shot.y);
    if (
      ++shot.age >= 6 ||
      shot.world !== g.w ||
      shot.z !== z ||
      moved * z > 60 ||
      mirror?.width !== w ||
      mirror.height !== h
    ) {
      reflect(ctx, c, phase, runs);
      shot = { x: c.x, y: c.y, z, age: 0, world: g.w };
    }
    ctx.drawImage(
      ripples!,
      Math.round((shot.x - c.x) * z),
      Math.round((shot.y - c.y) * z),
    );
  }
  const a = c.worldToScreen(scene.x0, scene.y0),
    b = c.worldToScreen(scene.x1, scene.y1);
  ctx.drawImage(
    light,
    Math.round(a.x),
    Math.round(a.y),
    Math.round(b.x) - Math.round(a.x),
    Math.round(b.y) - Math.round(a.y),
  );
  ctx.globalCompositeOperation = "screen";
  ctx.fillStyle = "#ffeec2";
  const unit = Math.max(1, Math.round(z / 8));
  for (let i = 0; i < glints.length; i += 3) {
    const wave = Math.sin(phase * 0.22 + glints[i + 2] + glints[i + 1] * 0.7);
    if (wave < 0.768) continue;
    const crest = wave ** 8;
    const q = c.worldToScreen(glints[i] + 0.5, glints[i + 1] + 0.5);
    const px = Math.round(q.x),
      py = Math.round(q.y);
    if (px < -9 || py < -9 || px > w + 9 || py > h + 9) continue;
    ctx.globalAlpha = crest * air * 0.88;
    ctx.fillRect(px - 2 * unit, py, 4 * unit, unit);
    if (crest > 0.88) {
      ctx.fillRect(px, py - unit, unit, 3 * unit);
      glow(ctx, px, py, z * 0.82, 0.64);
    }
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < fires.length && i < 320; i += 2) {
    const p = c.worldToScreen(fires[i] + 0.5, fires[i + 1] + 0.5);
    glow(ctx, p.x, p.y, z * (2 + 0.23 * Math.sin(phase * 0.7 + i)), 0.54);
  }
  ctx.restore();
}
