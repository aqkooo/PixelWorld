import { bitmap, stamp, type Context } from "./pixel";
import type { Camera } from "./camera";
import type { Camp } from "../sim/relief";

// Front ridge, sunlit awning, folded flap, lantern and stacked crates.
// The white diamond on the turquoise flag also marks supply vehicles.
export function tent(frame = 0, lit = false) {
  return bitmap("relief/" + frame + "/" + Number(lit), 40, 37, (p) => {
    const ink = "#242c40",
      turquoise = "#24c3ac",
      canvas = "#fff2c8";
    p.oval(20, 32, 19, 4, "#17284174");
    p.oval(19, 30, 15, 4, "#9d774e");
    p.line(32, 4, 32, 30, ink);
    p.line(31, 3, 31, 29, "#e7b979");
    p.box(30, 2, 3, 2, "#ffeea5");
    for (let i = 0; i < 11; i++) {
      const y = 4 + (i < 6 ? frame : 0);
      p.box(20 + i, y, 1, 8, ink);
    }
    p.box(21, 5 + frame, 6, 6, turquoise);
    p.box(26, 5, 5, 6, "#229685");
    p.box(24, 6 + frame, 2, 4, "#fff9d7");
    p.box(23, 7 + frame, 4, 2, "#fff9d7");
    p.line(3, 31, 12, 12, ink);
    p.line(37, 31, 26, 12, ink);
    p.box(6, 23, 27, 8, ink);
    p.box(7, 24, 24, 6, "#d99d58");
    p.box(12, 11, 15, 1, ink);
    for (let j = 0; j < 16; j++) {
      const w = Math.round(j * 0.64),
        x = 13 - w;
      p.box(x - 1, 12 + j, 15 + w * 2, 2, ink);
      p.box(
        x,
        12 + j,
        13 + w * 2,
        1,
        j === 14 ? "#bb7449" : j < 10 ? canvas : "#f7d797",
      );
      p.box(x, 12 + j, 1 + w * 2, 1, j < 14 ? "#e6b975" : "#c88347");
      p.dot(x + w * 2, 12 + j, ink);
      if (j < 14)
        p.box(x + w * 2 + 2, 12 + j, 2, 1, j < 8 ? "#27ad9f" : "#248b85");
      if (j < 14)
        p.box(x + w * 2 + 10, 12 + j, 1, 1, j < 10 ? "#edcb89" : "#d9ad72");
    }
    p.box(8, 24, 10, 7, ink);
    p.box(10, 21, 6, 5, ink);
    p.box(10, 25, 5, 5, lit ? "#ffb34d" : "#554352");
    p.box(12, 21, 2, 4, lit ? "#ffde76" : "#725057");
    p.box(7, 22, 2, 8, canvas);
    p.box(17, 22, 2, 8, canvas);
    p.box(20, 28, 11, 2, "#598071");
    for (const [x, y] of [
      [24, 27],
      [31, 29],
      [27, 23],
    ]) {
      p.box(x, y, 8, 6, ink);
      p.box(x + 1, y + 1, 6, 4, "#c8793c");
      p.box(x + 1, y + 1, 6, 1, "#ffe08a");
      p.box(x + 3, y + 1, 1, 4, "#68463f");
    }
    p.box(3, 27, 3, 6, ink);
    p.box(3, 27, 3, 3, lit ? "#ffb132" : "#bb6f36");
    p.dot(4, 28, "#fff6b3");
  });
}
export function drawCamp(
  ctx: Context,
  c: Camera,
  camp: Camp,
  time: number,
  lit: boolean,
) {
  const { x, y } = c.worldToScreen(camp.x + 0.5, camp.y + 0.5);
  const size = Math.max(0.32, Math.min(3.5, c.z / 10));
  if (x < -100 || y < -50 || x > c.w + 100 || y > c.h + 150) return;
  if (c.z < 1.5) {
    ctx.fillStyle = "#1b304b";
    ctx.fillRect(Math.round(x) - 4, Math.round(y) - 5, 9, 9);
    ctx.fillStyle = "#5cf7d7";
    ctx.fillRect(Math.round(x) - 3, Math.round(y) - 4, 7, 7);
    ctx.fillStyle = "#183247";
    ctx.fillRect(Math.round(x) - 1, Math.round(y) - 2, 3, 3);
    return;
  }
  stamp(ctx, tent(Math.floor(time / 4) % 2, lit), x, y + size * 5, size);
}
export function aidMarker(ctx: Context, x: number, y: number, size: number) {
  const x0 = Math.round(x),
    y0 = Math.round(y - 19 * size),
    s = Math.max(1, Math.round(size));
  ctx.fillStyle = "#193544";
  ctx.fillRect(x0 - 4 * s, y0 - 4 * s, 9 * s, 9 * s);
  ctx.fillStyle = "#13b79e";
  ctx.fillRect(x0 - 3 * s, y0 - 3 * s, 7 * s, 7 * s);
  ctx.fillStyle = "#fff8db";
  for (let j = -2; j <= 2; j++)
    ctx.fillRect(
      x0 + (-2 + Math.abs(j)) * s,
      y0 + j * s,
      (5 - 2 * Math.abs(j)) * s,
      s,
    );
}
