import type { Game } from "../sim/game";
import type { Camera } from "./camera";
import type { Context } from "./pixel";
import { relations } from "../sim/registry/tools";
export type Nameplate = {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
};
const plates: Nameplate[] = [];
const pins: Nameplate[] = [];
export function overTown(x: number, y: number, w: number, h: number) {
  const overlaps = (q: Nameplate) =>
    x < q.x + q.w + 3 &&
    x + w + 3 > q.x &&
    y < q.y + q.h + 3 &&
    y + h + 3 > q.y;
  return plates.some(overlaps) || pins.some(overlaps);
}
export const townAt = (x: number, y: number) =>
  plates.find((p) => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h)
    ?.id ??
  pins.find(
    (p) =>
      x >= p.x - 2 && y >= p.y - 2 && x < p.x + p.w + 2 && y < p.y + p.h + 2,
  )?.id;
export function names(
  ctx: Context,
  g: Game,
  c: Camera,
  layer: number,
  selected: number,
  english: boolean,
  enabled: boolean,
) {
  plates.length = 0;
  pins.length = 0;
  if (!enabled || (c.z > 17 && layer === 0) || (layer >= 4 && layer !== 8))
    return;
  const towns = g.towns
    .map((t, id) => ({
      t,
      id,
      score:
        t.pop + (id === selected ? 1e6 : g.nations[t.nation].star ? 1e5 : 0),
    }))
    .filter((v) => v.t.pop)
    .sort((a, b) => b.score - a.score);
  const small = c.z < 1.25 || c.w < 620;
  ctx.save();
  ctx.font = small
    ? '600 11px "Segoe UI", sans-serif'
    : 'bold 13px "Segoe UI", sans-serif';
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  // Reserve every visible map pin before laying out text. Small settlements
  // should never paint over a label already placed for a larger city.
  if (c.z < 2.6 || layer === 1 || layer === 2) {
    for (const { t, id } of towns) {
      const q = c.worldToScreen(t.x + 0.5, t.y + 0.5);
      if (q.x < 0 || q.x > c.w || q.y < 0 || q.y > c.h) continue;
      const x = Math.floor(q.x - 4),
        y = Math.floor(q.y - 4);
      pins.push({ id, x, y, w: 9, h: 9 });
    }
    for (let i = pins.length - 1; i >= 0; i--) {
      const { id, x, y } = pins[i];
      ctx.fillStyle = id === selected ? "#ffd977" : "#122537";
      ctx.fillRect(x - 1, y - 1, 11, 11);
      ctx.fillStyle = g.nations[g.towns[id].nation].color;
      ctx.fillRect(x + 1, y + 1, 7, 7);
      ctx.fillStyle = "#fffce7";
      ctx.fillRect(x + 2, y + 2, 3, 1);
    }
  }
  for (const { t, id } of towns) {
    const n = g.nations[t.nation];
    const q = c.worldToScreen(t.x + 0.5, t.y + 0.5);
    if (q.x < 0 || q.x > c.w || q.y < 0 || q.y > c.h + 60) continue;
    const active = id === selected;
    const text =
      (n.star ? "★ " : "") +
      (layer === 1 || layer === 2 ? n.name : t.name) +
      "  ·  " +
      t.pop +
      (layer === 2
        ? " · " +
          (english ? ["Neutral", "Trade", "Allied", "War"] : relations)[
            g.relation(g.towns[selected]?.nation ?? 0, t.nation)
          ]
        : "");
    const w = Math.ceil(ctx.measureText(text).width) + 31,
      h = small ? 20 : 24;
    const x = Math.max(3, Math.min(c.w - w - 3, Math.round(q.x - w * 0.5)));
    if (w + 6 > c.w) continue;
    const offset = Math.max(11, Math.min(110, c.z * 11.7));
    const y = [
      Math.round(q.y - h - offset),
      Math.round(q.y + (c.z < 2.6 ? 10 : Math.max(12, offset * 0.7))),
    ].find((v) => {
      const collides = (a: Nameplate) =>
        x < a.x + a.w + 5 &&
        x + w + 5 > a.x &&
        v < a.y + a.h + 4 &&
        v + h + 5 > a.y;
      return (
        v >= 2 &&
        v + h < c.h - 2 &&
        !plates.some(collides) &&
        !pins.some(collides)
      );
    });
    if (y === undefined) continue;
    plates.push({ x, y, w, h, id });
    ctx.fillStyle = "#10203763";
    ctx.beginPath();
    ctx.roundRect(x, y + 3, w, h, 6);
    ctx.fill();
    ctx.fillStyle = active ? "#162238" : "#16283bea";
    ctx.strokeStyle = active ? "#f9da7b" : "#f5edce99";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#222334";
    ctx.fillRect(x + 6, y + h / 2 - 7, 12, 13);
    ctx.fillStyle = n.color;
    ctx.fillRect(x + 7, y + h / 2 - 6, 10, 10);
    ctx.fillRect(x + 9, y + h / 2 + 4, 6, 2);
    ctx.fillRect(x + 11, y + h / 2 + 6, 2, 1);
    ctx.fillStyle = "#fff7d6";
    ctx.fillRect(x + 8, y + h / 2 - 5, 8, 1);
    ctx.fillRect(x + 11, y + h / 2 - 3, 2, 4);
    ctx.fillStyle = active ? "#ffda72" : "#fffde8";
    ctx.fillText(text, x + 23, y + h * 0.5);
  }
  ctx.restore();
}
