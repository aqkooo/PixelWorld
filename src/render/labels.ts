import { latin } from "../sim/latin";
import type { Game } from "../sim/game";
import type { Camera } from "./camera";
import type { Context } from "./pixel";
import { emblem, hue } from "./heraldry";
import { moodOf, moods } from "../sim/daily";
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
// Plates grow with the interface. Their places are kept in plate units.
let unit = 1;
export const townAt = (x: number, y: number) => plateAt(x / unit, y / unit);
const plateAt = (x: number, y: number) =>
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
  scale = 1,
) {
  unit = scale;
  plates.length = 0;
  pins.length = 0;
  if (!enabled || (c.z > 17 && layer === 0) || (layer >= 4 && layer !== 8 && layer !== 11 && layer !== 12))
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
  const W = c.w / scale,
    H = c.h / scale;
  const small = c.z < 1.25 || W < 620;
  const spot = (t: { x: number; y: number }) => {
    const q = c.worldToScreen(t.x + 0.5, t.y + 0.5);
    return { x: q.x / scale, y: q.y / scale };
  };
  ctx.save();
  ctx.scale(scale, scale);
  ctx.font = small
    ? '600 11px "Segoe UI", sans-serif'
    : 'bold 13px "Segoe UI", sans-serif';
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  // Reserve every visible map pin before laying out text. Small settlements
  // should never paint over a label already placed for a larger city.
  if (c.z < 2.6 || layer === 1 || layer === 2) {
    for (const { t, id } of towns) {
      const q = spot(t);
      if (q.x < 0 || q.x > W || q.y < 0 || q.y > H) continue;
      const x = Math.floor(q.x - 4),
        y = Math.floor(q.y - 4);
      pins.push({ id, x, y, w: 9, h: 9 });
    }
    for (let i = pins.length - 1; i >= 0; i--) {
      const { id, x, y } = pins[i];
      ctx.fillStyle = id === selected ? "#ffd15c" : "#22272a";
      ctx.fillRect(x - 1, y - 1, 11, 11);
      ctx.fillStyle = hue(g, g.towns[id].nation);
      ctx.fillRect(x + 1, y + 1, 7, 7);
      ctx.fillStyle = "#fffce7";
      ctx.fillRect(x + 2, y + 2, 3, 1);
    }
  }
  for (const { t, id } of towns) {
    const n = g.nations[t.nation];
    const q = spot(t);
    if (q.x < 0 || q.x > W || q.y < 0 || q.y > H + 60) continue;
    const active = id === selected;
    const text =
      (n.star ? "★ " : "") +
      (english ? latin(layer === 1 || layer === 2 ? n.name : t.name) : layer === 1 || layer === 2 ? n.name : t.name) +
      "  ·  " +
      t.pop +
      (layer === 2
        ? " · " +
          (english ? ["Neutral", "Trade", "Allied", "War"] : relations)[
            g.relation(g.towns[selected]?.nation ?? 0, t.nation)
          ]
        : layer === 11 && t.tongue !== undefined
          ? " · " + (english ? latin(g.tongues[t.tongue].name) : g.tongues[t.tongue].name)
          : layer === 12
            ? " · " + moods[moodOf(t.cheer ?? 60)][+english]
            : "");
    const w = Math.ceil(ctx.measureText(text).width) + 31,
      h = small ? 20 : 24;
    const x = Math.max(3, Math.min(W - w - 3, Math.round(q.x - w * 0.5)));
    if (w + 6 > W) continue;
    const offset = Math.max(11, Math.min(110, c.z * 11.7) / scale);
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
        v + h < H - 2 &&
        !plates.some(collides) &&
        !pins.some(collides)
      );
    });
    if (y === undefined) continue;
    plates.push({ x, y, w, h, id });
    // The same notched plate as the interface slots, on whole pixels.
    ctx.fillStyle = active ? "#ffd15c" : "#837b60";
    ctx.fillRect(x + 2, y, w - 4, h);
    ctx.fillRect(x, y + 2, w, h - 4);
    ctx.fillStyle = "#22272a";
    ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
    ctx.fillStyle = "#15171a";
    ctx.fillRect(x + 6, y + h / 2 - 7, 12, 13);
    ctx.fillStyle = hue(g, t.nation);
    ctx.fillRect(x + 7, y + h / 2 - 6, 10, 10);
    ctx.fillRect(x + 9, y + h / 2 + 4, 6, 2);
    ctx.fillRect(x + 11, y + h / 2 + 6, 2, 1);
    emblem(ctx, g, t.nation, x + 8, y + h / 2 - 5);
    ctx.fillStyle = active ? "#ffda72" : "#fffde8";
    ctx.fillText(text, x + 23, y + h * 0.5);
  }
  ctx.restore();
}
