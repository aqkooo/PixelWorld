import { glow as pixelGlow } from "./optics";
import { drawMist } from "./wonders";
import type { Game } from "../sim/game";
import { climate, type Weather } from "../sim/climate";
import { hash } from "../sim/math/rng";
import { clamp } from "../sim/world/world";
import { darkness, inclination, nightShade, solarAngle } from "../sim/solar";
import type { Camera } from "./camera";
import { bitmap, stamp, type Context } from "./pixel";

export type ViewOptions = {
  motion: boolean;
  night: boolean;
  labels: boolean;
  clouds: boolean;
  detail: boolean;
  pauseHazards: boolean;
  grid: boolean;
  flashes: boolean;
  palette: boolean;
  scale: number;
};
export const defaultView: ViewOptions = {
  motion: true,
  night: true,
  labels: true,
  clouds: true,
  detail: true,
  pauseHazards: false,
  grid: false,
  flashes: true,
  palette: false,
  scale: 1,
};
export function observe(g: Game, c: Camera) {
  return climate(
    g.w,
    g.tick,
    g.laws,
    g.fronts,
    clamp(Math.floor(c.x), 0, g.w.c.width - 1),
    clamp(Math.floor(c.y), 0, g.w.c.height - 1),
  );
}
// Rasterise the moving day-night boundary once per quarter tick, independently
// of the size and zoom of the map. Only the light field is interpolated.
let veil: OffscreenCanvas | undefined,
  sunset: ImageData | undefined,
  lastSun = -1;
function globeLight(time: number) {
  const frame = Math.floor(time * 4);
  const cols = 224,
    rows = 112;
  veil ??= new OffscreenCanvas(cols, rows);
  if (lastSun === frame) return veil;
  const ctx = veil.getContext("2d")!;
  sunset ??= ctx.createImageData(cols, rows);
  const data = sunset.data,
    tilt = inclination(frame / 4);
  const meridians = Float64Array.from({ length: cols }, (_, x) =>
    solarAngle(frame / 4, (x + 0.5) / cols),
  );
  let offset = 0;
  for (let row = 0; row < rows; row++) {
    const lat = Math.PI * (0.5 - (row + 0.5) / rows);
    const a = Math.sin(lat) * Math.sin(tilt),
      b = Math.cos(lat) * Math.cos(tilt);
    for (let x = 0; x < cols; x++) {
      const d = nightShade(a + b * meridians[x]),
        glow = 4 * d * (1 - d);
      const amber = glow * 0.22 * (1 - d * 0.55),
        blue = 0.56 * d;
      const alpha = amber + blue;
      const ratio = alpha > 0 ? amber / alpha : 0;
      data[offset++] = 15 + 238 * ratio;
      data[offset++] = 24 + 93 * ratio;
      data[offset++] = 76 - 31 * ratio;
      data[offset++] = alpha * 255;
    }
  }
  ctx.putImageData(sunset, 0, 0);
  lastSun = frame;
  return veil;
}
function lights(ctx: Context, g: Game, c: Camera, time: number) {
  const { w, h, z } = c;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const town of g.towns) {
    if (!town.pop) continue;
    const modern = g.nations[town.nation].knowledge >= 900;
    const lit = !modern || town.economy.power > 0;
    const night = darkness(g.w.c, time, town.x + 0.5, town.y + 0.5);
    if (night <= 0.31) continue;
    const center = c.worldToScreen(town.x + 0.5, town.y + 0.5),
      margin = 32 * z + 22;
    if (
      center.x < -margin ||
      center.x > w + margin ||
      center.y < -margin ||
      center.y > h + margin
    )
      continue;
    const glow = (x: number, y: number, r: number, power: number) => {
      pixelGlow(ctx,x,y,r,(night - 0.31)*power*1.85);
    };
    if (z < 1.5) {
      if (!lit) continue;
      glow(
        center.x,
        center.y,
        Math.max(4, Math.min(24, z * (modern ? 18 : 8))),
        modern ? 0.85 : 0.44,
      );
    }
    for (const b of town.houses) {
      if (b.hp <= 0 || !lit || [2, 4, 13, 18, 20, 26].includes(b.kind))
        continue;
      const q = c.worldToScreen(b.x + 0.5, b.y - 0.2),
        radius = Math.min(65, 2.34 * z);
      if (
        q.x < -radius ||
        q.x > w + radius ||
        q.y < -radius ||
        q.y > h + radius
      )
        continue;
      if (z < 1.5) {
        if (!modern && b.kind !== 0 && b.kind !== 5) continue;
        ctx.fillStyle = "rgba(255,209,117," + (night - 0.31) * 1.18 + ")";
        const size = z < 0.38 ? 1 : 2;
        ctx.fillRect(Math.round(q.x), Math.round(q.y), size, size);
      } else if (
        [0, 5, 7, 10, 11, 19, 23].includes(b.kind) ||
        (modern && [1, 9].includes(b.kind))
      ) {
        glow(q.x, q.y, radius, modern ? 0.51 : 0.61);
      }
    }
  }
  ctx.restore();
}
function cloud(n: number, shadow: boolean) {
  return bitmap("cloud" + n + Number(shadow), 83, 34, (p) => {
    const c = shadow ? "#173b52" : "#b3d6de";
    for (let i = 0; i < 9; i++) {
      const r = hash(i, n, 4),
        x = 10 + i * 8;
      const h = 5 + Math.floor(Math.sin(i * 0.39) * (5 + (r % 6)));
      p.oval(x, 24 - h * 0.35, 9, h, c);
    }
    p.box(7, 24, 64, 6, c);
    if (!shadow) {
      for (let i = 0; i < 8; i++) {
        const r = hash(i, n, 4),
          h = 5 + Math.floor(Math.sin(i * 0.39) * (5 + (r % 6)));
        p.oval(10 + i * 8, 23 - h * 0.4, 8, h, "#e3f3e9");
        p.oval(9 + i * 8, 21 - h * 0.6, 6, Math.max(3, h * 0.62), "#fffced");
      }
      p.box(6, 27, 66, 2, "#d8ede9");
      p.box(1, 30, 16, 1, "#dfeee7");
    }
  });
}
function precipitation(
  ctx: Context,
  c: Camera,
  t: number,
  weather: Weather,
  kind: number,
  x: number,
  y: number,
  w: number,
  h: number,
  flashes: boolean,
) {
  if (kind !== 1 && kind !== 3 && kind !== 4) return;
  const snow = kind === 3;
  const n = Math.min(600, Math.floor((w * h) / (snow ? 4100 : 2700)) + 18);
  ctx.fillStyle = snow ? "#ffffffe3" : "#c0e9fcad";
  for (let i = 0; i < n; i++) {
    const r = hash(i, 123, 37),
      speed = 1 + (r % 4) * 0.16;
    const u =
      x +
      ((((r % 3079) * w) / 3079 +
        w +
        weather.wind * ((t * speed * (snow ? 1.6 : 4)) % w)) %
        w);
    const v = y + ((((r >>> 9) % h) + t * speed * (snow ? 3 : 21)) % h);
    if (snow) {
      const s = 2 + ((r >>> 11) % 3);
      ctx.fillRect(
        Math.round(u + Math.sin(i + t * 0.15) * 4),
        Math.round(v),
        s,
        s,
      );
    } else {
      ctx.fillRect(Math.round(u), Math.round(v), 1, 5);
      ctx.fillRect(Math.round(u) + weather.wind, Math.round(v) + 5, 1, 5);
    }
  }
  if (kind === 4 && flashes && t % 42 < 2) {
    ctx.fillStyle = "#ecf9ff2a";
    ctx.fillRect(0, 0, c.w, c.h);
  }
}
export function air(
  ctx: Context,
  g: Game,
  c: Camera,
  time: number,
  weather: Weather,
  options: ViewOptions,
) {
  const dark = options.night ? darkness(g.w.c, time, c.x, c.y) : 0;
  const { w, h, z } = c;
  const topLeft = c.worldToScreen(0, 0);
  ctx.save();
  ctx.beginPath();
  ctx.rect(topLeft.x, topLeft.y, g.w.c.width * z, g.w.c.height * z);
  ctx.clip();
  if (options.night && g.w.c.template === 6) {
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(
      globeLight(time),
      topLeft.x,
      topLeft.y,
      g.w.c.width * z,
      g.w.c.height * z,
    );
    ctx.imageSmoothingEnabled = false;
  } else if (dark > 0.01) {
    ctx.fillStyle = "rgba(255,134,61," + Math.sin(dark * Math.PI) * 0.2 + ")";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(23,32,89," + dark * 0.48 + ")";
    ctx.fillRect(0, 0, w, h);
  }
  if (z >= 1.1 && options.clouds) {
    const t = options.motion ? time : 0;
    const amount =
      weather.sky === 4
        ? 10
        : weather.sky === 1
          ? 7
          : weather.sky === 2
            ? 1
            : 4;
    for (let i = 0; i < amount; i++) {
      const r = hash(i, 4, g.w.c.seed),
        s = Math.min(3, Math.max(1, z * 0.25)) * (1 + (r % 5) * 0.11);
      const u =
        (((((r % 5000) + t * (0.32 + (r % 7) * 0.11) - c.x * z * 0.62) %
          (w + 600)) +
          w +
          600) %
          (w + 600)) -
        300;
      const v =
        ((((((r >>> 12) % 2337) -
          c.y * z * 0.67 +
          10 * Math.sin(t * 0.017 + i)) %
          (h + 300)) +
          h +
          300) %
          (h + 300)) -
        100;
      ctx.globalAlpha = weather.sky === 1 ? 0.16 : 0.095;
      stamp(ctx, cloud(i % 4, true), u + 20 * s, v + 13 * s, s * 1.22);
      if (z < 5 || weather.sky === 4 || i === 0 || i === 2) {
        ctx.globalAlpha = (weather.sky === 4 ? 0.32 : 0.58) * (1 - dark * 0.45);
        stamp(ctx, cloud(i % 4, false), u, v, s);
      }
    }
    ctx.globalAlpha = 1;
  }
  if (z >= 1) {
    const local = g.fronts.some(
      (f) => (c.x - f.x) ** 2 + (c.y - f.y) ** 2 <= f.r ** 2,
    );
    if (weather.sky && !local) {
      ctx.fillStyle =
        weather.sky === 2
          ? "#eea9321b"
          : weather.sky === 3
            ? "#f2f7fe29"
            : "#24335a33";
      ctx.fillRect(0, 0, w, h);
      if (options.motion)
        precipitation(ctx, c, time, weather, weather.sky, 0, 0, w, h, options.flashes);
    }
    for (const f of g.fronts) {
      const q = c.worldToScreen(f.x, f.y),
        r = z * f.r;
      if (q.x < -r || q.x > w + r || q.y < -r || q.y > h + r) continue;
      ctx.save();
      ctx.beginPath();
      ctx.arc(q.x, q.y, r, 0, 7);
      ctx.clip();
      ctx.fillStyle = f.kind === 2 ? "#ffae272a" : "#36568233";
      ctx.fillRect(q.x - r, q.y - r, 2 * r, 2 * r);
      if (options.motion)
        precipitation(
          ctx,
          c,
          time,
          weather,
          f.kind,
          q.x - r,
          q.y - r,
          r * 2,
          r * 2,
          options.flashes,
        );
      ctx.restore();
    }
  }
  // Mist lies over damp land at dawn, and everywhere in an age of mists.
  if (options.clouds && z >= 1.1) {
    const dawn = dark > 0.05 && dark < 0.6 && !weather.sky && weather.wet > 120 && weather.degrees < 12;
    const thick = g.w.age === 4 ? 1 : dawn ? 0.55 : 0;
    if (thick) drawMist(ctx, c, options.motion ? time : 0, thick);
  }
  // Ages of ash and sun tint the light evenly.
  const tint = g.w.age === 7 ? "#3b343022" : g.w.age === 1 ? "#ffb23c12" : g.w.age === 6 ? "#b06cf00f" : g.w.age === 2 ? "#cfe9ff1a" : "";
  if (tint) {
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, w, h);
  }
  if (options.night) lights(ctx, g, c, time);
  ctx.restore();
}
