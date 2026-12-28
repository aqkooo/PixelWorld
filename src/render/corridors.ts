import type { Game } from "../sim/game";
import type { Camera } from "./camera";
import type { Context } from "./pixel";
import { station } from "../sim/registry/services";
import { has } from "../sim/community";
export const routeColors = [
  "#ffe09a",
  "#ff9361",
  "#faca43",
  "#f8ffff",
  "#85eefc",
];

export function corridors(
  ctx: Context,
  g: Game,
  c: Camera,
  trade: boolean,
  time: number,
) {
  if (!g.links.length || (!trade && c.z < 3)) return;
  const [lo, hi] = c.bounds(),
    margin = 4;
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "butt";
  for (const l of g.links) {
    const t = g.towns[l.from],
      b = g.towns[l.to];
    if (!t.pop || !b.pop) continue;
    if (!trade && (l.mode !== 1 || !has(t, station) || !has(b, station)))
      continue;
    // A long international route may pass entirely outside the viewport.
    const legs: [number, number, number][] = l.berths
      ? [
          [0, l.berths[0], 0],
          [l.berths[0], l.berths[1], 4],
          [l.berths[1], l.via.length - 1, 0],
        ]
      : [[0, l.via.length - 1, l.sea ? 4 : l.mode]];
    for (const [start, end, mode] of legs) {
      let drawing = false,
        visible = false;
      ctx.beginPath();
      for (let i = start + 1; i <= end; i++) {
        const a = l.via[i - 1],
          b = l.via[i];
        if (
          Math.max(a.x, b.x) < lo.x - margin ||
          Math.min(a.x, b.x) > hi.x + margin ||
          Math.max(a.y, b.y) < lo.y - margin ||
          Math.min(a.y, b.y) > hi.y + margin
        ) {
          drawing = false;
          continue;
        }
        if (!drawing) {
          const q = c.worldToScreen(a.x + 0.5, a.y + 0.5);
          ctx.moveTo(q.x, q.y);
          drawing = visible = true;
        }
        const q = c.worldToScreen(b.x + 0.5, b.y + 0.5);
        ctx.lineTo(q.x, q.y);
      }
      if (!visible) continue;
      const ink = (
        tint: string,
        width: number,
        dash: number[] = [],
        offset = 0,
      ) => {
        ctx.lineWidth = width;
        ctx.strokeStyle = tint;
        ctx.setLineDash(dash);
        ctx.lineDashOffset = offset;
        ctx.stroke();
      };
      if (trade) {
        const weight = l.volume >= 100 ? 3 : 2;
        ink("#14263ebf", weight + 2);
        ink(
          routeColors[mode],
          weight,
          l.mode === 3 ? [2, 5] : [7, 4],
          -time * 0.45,
        );
      } else {
        const s = c.z * 0.12;
        ink("#684335", 7 * s, [s * 1.75, s * 2.5]);
        ink("#353441", 5 * s);
        ink("#bfc4bb", 4 * s);
        ink("#4d4647", 2 * s);
      }
    }
    if (trade && l.berths && c.z >= 0.9) {
      for (const id of l.berths) {
        const b = l.via[id],
          q = c.worldToScreen(b.x + 0.5, b.y + 0.5);
        if (q.x < -5 || q.y < -5 || q.x > c.w + 5 || q.y > c.h + 5) continue;
        ctx.fillStyle = "#14263e";
        ctx.fillRect(Math.round(q.x) - 4, Math.round(q.y) - 4, 8, 8);
        ctx.fillStyle = routeColors[4];
        ctx.fillRect(Math.round(q.x) - 2, Math.round(q.y) - 2, 4, 4);
      }
    }
  }
  ctx.restore();
}
