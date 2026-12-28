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

// Sample the completed sprite layer, never the HUD or a previous reflection.
let mirror: OffscreenCanvas | undefined, light: OffscreenCanvas | undefined;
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
  const [lo, hi] = c.bounds(),
    x0 = Math.max(0, Math.floor(lo.x)),
    y0 = Math.max(0, Math.floor(lo.y)),
    x1 = Math.min(g.w.c.width, Math.ceil(hi.x)),
    y1 = Math.min(g.w.c.height, Math.ceil(hi.y));
  if (x1 <= x0 || y1 <= y0) return;
  const dark = night ? darkness(g.w.c, time, c.x, c.y) : 0;
  const dir = Math.sin(
    (g.w.c.template === 6
      ? localDay(time, c.x / g.w.c.width) - 0.5
      : (time - 5) / 420) *
      Math.PI *
      2,
  );
  const nx = x1 - x0 + 16,
    ny = y1 - y0 + 8;
  const mask = new Uint8Array(nx * ny);
  const shores: number[] = [],
    fires: number[] = [],
    glints: number[] = [];
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const x = x0 + i - 8,
        y = y0 + j - 8;
      if (!g.w.inside(x, y)) continue;
      const m = g.w.read(x, y);
      if (m === 5 || m === 14)
        mask[j * nx + i] = (hash(x, y, g.w.c.seed) % 5) + 2;
      if (m === 6 || m === 7) mask[j * nx + i] = 7;
      if (m === 11 || m === 9) fires.push(x, y);
      if (
        water(m) &&
        j >= 8 &&
        i >= 8 &&
        i < nx - 8 &&
        hash(x, y, 56) % 6 === 0
      )
        glints.push(x, y);
      if (
        j >= 8 &&
        i >= 8 &&
        i < nx - 8 &&
        water(m) &&
        y > 0 &&
        !water(g.w.read(x, y - 1))
      )
        shores.push(x, y);
    }
  for (const town of g.towns)
    for (const b of town.houses) {
      const i = b.x - x0 + 8,
        j = b.y - y0 + 8;
      if (b.hp && i >= 0 && i < nx && j >= 0 && j < ny)
        mask[j * nx + i] = Math.min(8, 3 + b.level);
    }
  ctx.save();
  if (shores.length) {
    if (!mirror || mirror.width !== w || mirror.height !== h)
      mirror = new OffscreenCanvas(w, h);
    const src = mirror.getContext("2d")!;
    src.clearRect(0, 0, w, h);
    src.drawImage(ctx.canvas, 0, 0);
    const strip = Math.max(1, Math.round(z / 6));
    for (let i = 0; i < shores.length && i < 1800; i += 2) {
      const x = shores[i],
        y = shores[i + 1],
        p = c.worldToScreen(x, y);
      let depth = 1;
      while (depth < 7 && y + depth < y1 && water(g.w.read(x, y + depth)))
        depth++;
      const left = Math.round(p.x),
        width = Math.round(p.x + z) - left,
        top = Math.round(p.y);
      for (let k = strip; k < depth * z && top + k < h; k += strip) {
        const sy = top - Math.round(k * 1.28) - strip;
        if (sy < 0) break;
        const dx = ripple(y * 6 + k / strip, phase) * Math.max(1, strip / 2);
        ctx.globalAlpha = 0.57 / (1 + k / (z * 3));
        ctx.drawImage(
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
    ctx.globalAlpha = 1;
  }
  // Integrate transmitted sunlight along eight samples through the height mask.
  // Oblique rays travel further in haze near sunrise and sunset.
  const scale = z >= 10 ? 3 : 2,
    width = (nx - 16) * scale,
    height = (ny - 8) * scale;
  if (!light || light.width !== width || light.height !== height)
    light = new OffscreenCanvas(width, height);
  const l = light.getContext("2d")!,
    img = l.createImageData(width, height);
  const air = (1 - dark) * (sky === 1 || sky === 4 ? 0.28 : 1);
  const offsets = Array.from({ length: scale }, (_, sub) =>
    Array.from(
      { length: 8 },
      (_, i) => Math.floor((sub + 0.5) / scale + dir * (i + 1)) - (i + 1) * nx,
    ),
  );
  // Broken cloud cover projects narrow bands of warm haze. Coordinates
  // follow the world so the sunbeams do not stick to the camera.
  const shafts = Float32Array.from({ length: 128 }, (_, i) => {
    const noise = hash(i, 31, g.w.c.seed);
    return noise % 8 === 0 ? 1 : noise % 4 === 0 ? 0.42 : 0;
  });
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const pos = (Math.floor(j / scale) + 8) * nx + Math.floor(i / scale) + 8;
      const u =
        (x0 + i / scale + dir * (y0 + j / scale) + phase * 0.019) * 0.44;
      const f = u - Math.floor(u),
        n = Math.floor(u) & 127;
      const beam = (shafts[n] * (1 - f) + shafts[(n + 1) & 127] * f) ** 1.4;
      let visibility = 1,
        scatter = 0;
      for (let d = 0; d < 8; d++) {
        const obstruction = mask[pos + offsets[i % scale][d]];
        if (obstruction > d * (1.4 - 0.68 * Math.abs(dir))) visibility *= 0.47;
        scatter += visibility;
      }
      const k = 4 * (j * width + i);
      if (scatter < 5) {
        img.data[k] = 24;
        img.data[k + 1] = 39;
        img.data[k + 2] = 65;
        img.data[k + 3] = (5 - scatter) * 8 * air;
      } else {
        img.data[k] = 255;
        img.data[k + 1] = 225;
        img.data[k + 2] = 158;
        img.data[k + 3] =
          (scatter - 5) *
          (1 + 3 * Math.abs(dir) + beam * (7 + 10 * Math.abs(dir))) *
          air;
      }
    }
  l.putImageData(img, 0, 0);
  const a = c.worldToScreen(x0, y0),
    b = c.worldToScreen(x1, y1);
  ctx.drawImage(
    light,
    Math.round(a.x),
    Math.round(a.y),
    Math.round(b.x) - Math.round(a.x),
    Math.round(b.y) - Math.round(a.y),
  );
  ctx.globalCompositeOperation = "screen";
  ctx.fillStyle = "#ffeec2";
  for (let i = 0; i < glints.length && i < 3000; i += 2) {
    const x = glints[i],
      y = glints[i + 1],
      seed = hash(x, y, 91);
    const crest =
      Math.max(0, Math.sin(phase * 0.22 + (seed % 29) + y * 0.7)) ** 8;
    if (crest < 0.12) continue;
    const q = c.worldToScreen(x + 0.5, y + 0.5),
      unit = Math.max(1, Math.round(z / 8));
    const px = Math.round(q.x),
      py = Math.round(q.y);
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
