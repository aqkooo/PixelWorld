import type { Game } from "../sim/game";
import { threats } from "../sim/forecast";
import type { Camera } from "./camera";
import type { Context } from "./pixel";

export function drawForecast(
  ctx: Context,
  g: Game,
  c: Camera,
  mx: number,
  my: number,
  english: boolean,
) {
  const { z, w, h } = c;
  const q = c.screenToWorld(mx, my),
    here = Math.floor(q.y) * 10000 + Math.floor(q.x);
  let eta = Infinity;
  ctx.save();
  for (const a of threats(g)) {
    if (!a.flood && !a.track) continue;
    const center = c.worldToScreen(a.x, a.y),
      pad = (a.range + 1) * z;
    if (
      center.x + pad < 0 ||
      center.y + pad < 0 ||
      center.x - pad > w ||
      center.y - pad > h
    )
      continue;
    if (a.flood) {
      const flood = a.flood;
      eta = Math.min(eta, flood.get(here) ?? Infinity);
      ctx.beginPath();
      for (const [id, dt] of flood) {
        if (!dt) continue;
        const u = id % 10000,
          v = Math.floor(id / 10000);
        const at = c.worldToScreen(u, v),
          x = Math.round(at.x),
          y = Math.round(at.y);
        if (x < -z || y < -z || x > w || y > h) continue;
        const right = Math.round(at.x + z),
          bottom = Math.round(at.y + z);
        ctx.fillStyle = dt <= 8 ? "#ffa44a80" : "#20d7fe50";
        ctx.fillRect(x, y, Math.max(1, right - x), Math.max(1, bottom - y));
        if (z >= 6 && ((u + v) & 1) === 0) {
          ctx.fillStyle = dt <= 8 ? "#ffe0a1" : "#afffff";
          ctx.fillRect(x + (right - x) / 2 - 1, y + (bottom - y) / 2 - 1, 2, 2);
        }
        if (z < 0.65) continue;
        if (!flood.has(id - 10000)) {
          ctx.moveTo(x, y);
          ctx.lineTo(right, y);
        }
        if (!flood.has(id + 10000)) {
          ctx.moveTo(x, bottom);
          ctx.lineTo(right, bottom);
        }
        if (!u || !flood.has(id - 1)) {
          ctx.moveTo(x, y);
          ctx.lineTo(x, bottom);
        }
        if (u === 9999 || !flood.has(id + 1)) {
          ctx.moveTo(right, y);
          ctx.lineTo(right, bottom);
        }
      }
      ctx.lineWidth = z >= 5 ? 3 : 2;
      ctx.strokeStyle = "#10394cba";
      ctx.stroke();
      ctx.lineWidth = z >= 5 ? 1.65 : 1;
      ctx.strokeStyle = "#94ffff";
      ctx.stroke();
    } else if (a.track) {
      ctx.save();
      ctx.beginPath();
      for (const p of a.track) {
        const q = c.worldToScreen(p.x + 0.5, p.y + 0.5);
        ctx.lineTo(q.x, q.y);
      }
      ctx.lineJoin = ctx.lineCap = "round";
      ctx.lineWidth = Math.max(4, 2 * z * a.r);
      ctx.strokeStyle = "#fff3b73c";
      ctx.stroke();
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#332254c9";
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 7]);
      ctx.strokeStyle = "#fff8d4";
      ctx.stroke();
      const tail = a.track[a.track.length - 1],
        before = a.track[Math.max(a.track.length - 6, 0)];
      const p = c.worldToScreen(tail.x + 0.5, tail.y + 0.5);
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(tail.y - before.y, tail.x - before.x));
      ctx.fillStyle = "#fff2b0";
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(-7, -6);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-7, 6);
      ctx.fill();
      ctx.restore();
    }
  }
  if (
    mx >= 0 &&
    my >= 0 &&
    eta < Infinity &&
    g.w.inside(Math.floor(q.x), Math.floor(q.y))
  ) {
    const text = !eta
      ? english
        ? "Flooded"
        : "Под водой"
      : english
        ? "Flood in " + eta + " ticks"
        : "До воды · " + eta + " такт.";
    ctx.font = "bold 12px system-ui";
    const len = ctx.measureText(text).width + 16;
    const x = Math.max(4, Math.min(mx + 15, w - len - 6)),
      y = my < 42 ? my + 15 : my - 34;
    ctx.fillStyle = "#102337ee";
    ctx.fillRect(x, y, len, 24);
    ctx.fillStyle = eta <= 8 ? "#ffcb91" : "#94ffff";
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText(text, x + 8, y + 12);
  }
  ctx.restore();
}
