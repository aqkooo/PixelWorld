import type { Game, Town } from "../sim/game";
import { index, key } from "../sim/world/world";
import { hash } from "../sim/math/rng";
import type { Camera } from "./camera";
import { bitmap, type Context, stamp } from "./pixel";

// Road mask bits run clockwise from north. Paint only existing pavement,
// so closing a street in the sandbox also erases its markings and lights.
function asphalt(mask: number, marked: boolean) {
  return bitmap("tar/" + mask + "/" + Number(marked), 12, 12, (p) => {
    const sidewalk = "#c4bba5",
      road = "#666774";
    p.box(0, 0, 12, 12, sidewalk);
    p.box(0, 0, 12, 1, "#e4ddc1");
    p.box(0, 11, 12, 1, "#7e7771");
    p.box(1, 1, 10, 10, road);
    if (mask & 1) p.box(1, 0, 10, 2, road);
    else p.box(1, 1, 10, 1, "#85838a");
    if (mask & 2) p.box(10, 1, 2, 10, road);
    else p.box(10, 1, 1, 10, "#504e5b");
    if (mask & 4) p.box(1, 10, 10, 2, road);
    else p.box(1, 10, 10, 1, "#535563");
    if (mask & 8) p.box(0, 1, 2, 10, road);
    else p.box(1, 1, 1, 10, "#99959a");
    if (!marked) return;
    if (mask === 10) p.box(3, 5, 6, 1, "#efdab0");
    else if (mask === 5) p.box(5, 3, 1, 6, "#efdab0");
    else if ([7, 11, 13, 14, 15].includes(mask)) {
      for (let x = 2; x <= 9; x += 2) {
        if (mask & 1) p.box(x, 0, 1, 3, "#e8e6ce");
        if (mask & 8) p.box(0, x, 3, 1, "#e8e6ce");
      }
    }
  });
}

function lamp(lit: boolean) {
  return bitmap("lamp/" + Number(lit), 7, 11, (p) => {
    p.box(1, 10, 4, 1, "#414459");
    p.box(2, 2, 1, 8, "#262d44");
    p.box(3, 3, 1, 7, "#797585");
    p.box(2, 1, 4, 1, "#1c3448");
    p.box(4, 2, 3, 2, lit ? "#ffba43" : "#90979a");
    p.box(4, 2, 2, 1, lit ? "#fffbd0" : "#ffe4ac");
  });
}

export function streets(
  ctx: Context,
  g: Game,
  c: Camera,
  t: Town,
  lit: boolean,
  age: number,
) {
  const z = c.z;
  if (age < 8 || z < 3.3) return;
  const [lo, hi] = c.bounds();
  const x0 = Math.max(0, t.x - 26, Math.floor(lo.x) - 1),
    x1 = Math.min(g.w.c.width - 1, t.x + 26, Math.ceil(hi.x)),
    y0 = Math.max(0, t.y - 26, Math.floor(lo.y) - 1),
    y1 = Math.min(g.w.c.height - 1, t.y + 26, Math.ceil(hi.y) + 1);
  const mat = (x: number, y: number) =>
    g.w.chunks.get(key(x, y))?.material[index(x, y)];
  const street = (x: number, y: number) => {
    const m = mat(x, y);
    return +(m === 17 || m === 24);
  };
  const lights = lit && t.economy.power > 0;
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      if (mat(x, y) !== 17) continue;
      const mask =
        street(x, y - 1) +
        street(x + 1, y) * 2 +
        street(x, y + 1) * 4 +
        street(x - 1, y) * 8;
      if (!mask) continue;
      const q = c.worldToScreen(x, y),
        u = Math.round(q.x),
        v = Math.round(q.y);
      ctx.drawImage(
        asphalt(mask, age >= 10),
        u,
        v,
        Math.round(q.x + z) - u,
        Math.round(q.y + z) - v,
      );
      if (age >= 9 && z >= 6 && mask === 10 && hash(x, y, 17) % 6 === 0)
        stamp(ctx, lamp(lights), q.x + z * 0.45, q.y + z, Math.min(3, z / 9));
    }
  if (z < 5) return;
  // Patios with a step to the front door. Never cover rivers or fields.
  for (const b of t.houses) {
    if (
      b.hp <= 0 ||
      b.kind === 2 ||
      b.kind === 8 ||
      b.kind === 20 ||
      b.kind >= 26
    )
      continue;
    const q = c.worldToScreen(b.x + 0.5, b.y + 0.5);
    if (q.x < -2 * z || q.x > c.w + 2 * z || q.y < 0 || q.y > c.h + z) continue;
    const flat = mat(b.x, b.y);
    if (
      flat === undefined ||
      ![3, 4, 5, 8, 14, 15, 16, 17, 20, 22, 25, 26].includes(flat)
    )
      continue;
    const plaza = b.kind === 0 || b.kind === 5;
    const full = plaza ? 1.48 : 1.21;
    ctx.fillStyle = "#544a4d77";
    ctx.fillRect(
      Math.round(q.x - full * z),
      Math.round(q.y - 0.48 * z),
      Math.round(full * 2 * z),
      Math.round(1.04 * z),
    );
    ctx.fillStyle = plaza ? "#dac6a1" : "#acac9c";
    ctx.fillRect(
      Math.round(q.x - full * z),
      Math.round(q.y - 0.52 * z),
      Math.round(full * 2 * z),
      Math.round(0.91 * z),
    );
    ctx.fillStyle = "#e5d9c3";
    ctx.fillRect(
      Math.round(q.x - z * 0.4),
      Math.round(q.y + 0.32 * z),
      Math.round(0.8 * z),
      Math.round(0.21 * z),
    );
  }
}
