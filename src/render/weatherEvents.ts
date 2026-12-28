import type { Game } from "../sim/game";
import type { Camera } from "./camera";
import { hash } from "../sim/math/rng";
import { type Context, Pen } from "./pixel";
import { clamp } from "../sim/world/world";
import { floodwater } from "../sim/waterCycle";

export function drawWeatherEvents(
  ctx: Context,
  g: Game,
  c: Camera,
  time: number,
  motion: boolean,
) {
  if (!g.surges.length && !g.cyclones.length) return;
  ctx.save();
  const p = new Pen(ctx),
    phase = motion ? time : 0;
  for (const wave of g.surges) {
    const center = c.worldToScreen(wave.x + 0.5, wave.y + 0.5);
    const range = (wave.r + 2) * c.z;
    if (
      center.x + range < 0 ||
      center.y + range < 0 ||
      center.x - range > c.w ||
      center.y - range > c.h
    )
      continue;
    const remaining = wave.wet.length
      ? wave.wet[wave.wet.length - 1][2] - g.tick
      : 12;
    ctx.globalAlpha = Math.min(1, remaining / 12);
    const z = c.z,
      s = clamp(z / 7, 0.8, 3);
    for (let i = wave.head; i < wave.queue.length; i++) {
      const id = wave.queue[i],
        x = id % 10000,
        y = Math.floor(id / 10000);
      const q = c.worldToScreen(x, y);
      if (q.x < -z || q.x > c.w || q.y < -z || q.y > c.h) continue;
      const v = Math.sin(id + phase * 0.7);
      p.box(q.x, q.y, z + 1, z + 1, "#aefaff57");
      p.box(q.x, q.y + z * 0.5 + v * s, z * 0.85 + 1, s * 2, "#e8ffff");
      if (wave.tsunami) {
        p.box(q.x + s, q.y + z * 0.45 - s * 3 - v * 2, s * 2, s * 2, "#aaffff");
        p.box(q.x, q.y + z * 0.6 + s * 2 + v * s, z, s, "#197cab");
      }
    }
    if (z < 2) continue;
    for (let i = 0; i < wave.wet.length; i += 4) {
      const [id, _, end] = wave.wet[i],
        x = id % 10000,
        y = Math.floor(id / 10000);
      const q = c.worldToScreen(x + 0.5, y + 0.5);
      if (
        q.x < 0 ||
        q.x > c.w ||
        q.y < 0 ||
        q.y > c.h ||
        g.w.read(x, y) !== floodwater
      )
        continue;
      const d = (end + id * 3 - phase) % 11;
      p.box(
        q.x + Math.sin(d * 0.7) * s,
        q.y,
        3 * s,
        s,
        d > 1 ? "#d7ffffa1" : "#297bbdcf",
      );
    }
  }
  for (const a of g.cyclones) {
    const { x, y } = c.worldToScreen(a.x + 0.5, a.y + 0.5);
    const z = clamp(c.z, 1.7, 20),
      s = clamp(z / 6, 1, 4),
      r = z * a.r;
    if (x + r * 2 < 0 || x - r * 2 > c.w || y + r < 0 || y - r * 4 > c.h)
      continue;
    const fade = Math.min(1, (a.end - g.tick) / 12, (g.tick - a.start + 2) / 7);
    const height = Math.min(c.h * 0.38, r * 3.4 + 24);
    ctx.globalAlpha = fade;
    p.oval(
      Math.round(x),
      Math.round(y),
      Math.ceil(r * 1.24),
      Math.ceil(r * 0.28),
      "#1d304b77",
    );
    for (let j = 0; j < 24; j++) {
      const k = j / 23;
      const radius = Math.ceil((0.12 + Math.pow(k, 2) * 0.96) * r + 2 * s);
      const x0 = Math.round(x + r * k * 0.39 * Math.sin(phase * 0.19 + 4 * k));
      const y0 = Math.round(y - k * height);
      const thickness = Math.ceil(s * 1.5 + height / 42);
      p.oval(x0, y0, radius, thickness, j % 3 ? "#748599c9" : "#53637ee0");
      p.box(x0 - radius * 0.95, y0 - 2 * s, radius * 0.8, s * 1.5, "#c4d9ddbd");
      for (let i = 0; i < 3; i++) {
        const angle = phase * 0.62 + j * 0.18 + i * 2.12;
        if (Math.sin(angle) < -0.4) continue;
        p.box(
          x0 + Math.cos(angle) * radius * 0.78,
          y0 + Math.sin(angle) * s * 1.6,
          Math.max(2, radius * 0.27),
          s,
          i === 0 ? "#f0faff" : "#a9c0cd",
        );
      }
    }
    for (let j = 0; j < 39; j++) {
      const seed = hash(j, 88, a.start),
        k = (seed % 101) / 101,
        angle = j + phase * (0.35 + k * 0.22);
      const u = x + Math.sin(angle) * r * (0.5 + k),
        v = y - k * k * height + Math.cos(angle) * r * 0.26;
      p.box(
        u,
        v,
        2 * s,
        s,
        ["#d3ddc9", "#514838", "#a4844b", "#49654e"][j % 4],
      );
    }
  }
  ctx.restore();
}
