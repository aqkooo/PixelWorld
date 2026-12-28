import { drawWeatherEvents } from "./weatherEvents";
import { atlasFrame } from "./chart";
import { names } from "./labels";
import { corridors } from "./corridors";
import { air, observe, twilight, type ViewOptions } from "./atmosphere";
import { building } from "./architecture";
import { scaffold } from "./landmarks";
import { drawCritters, drawPeople, drawTransport } from "./life";
import { seasonAt } from "../sim/climate";
import { era } from "../sim/registry/eras";
import { landscape } from "./landscape";
import { drawHazards } from "./disasters";
import { Game } from "../sim/game";
import { Camera } from "./camera";
import { clamp } from "../sim/world/world";

type Context = OffscreenCanvasRenderingContext2D;
export function sprites(
  ctx: Context,
  g: Game,
  c: Camera,
  layer: number,
  mx: number,
  my: number,
  r: number,
  square: boolean,
  selected: number,
  english: boolean,
  options: ViewOptions,
  person: number,
  time: number,
  cursor: boolean,
) {
  const { z, w, h } = c,
    { tick } = g;
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = false;
  const weather = observe(g, c);
  const phase = options.motion ? time : 0,
    lit = options.night && twilight(time) > 0.3;
  const rect = (x: number, y: number, a: number, b: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.ceil(a), Math.ceil(b));
  };
  if (layer === 0 && options.detail) landscape(ctx, g, c, options.motion);
  if (layer === 1 || layer === 2)
    for (const [id, i] of g.borders) {
      const t = g.towns[i],
        n = g.nations[t.nation],
        q = c.worldToScreen((id % 2048) * 8, Math.floor(id / 2048) * 8);
      if (q.x < -8 * z || q.y < -8 * z || q.x > w || q.y > h || !t.pop)
        continue;
      const color =
        layer === 2
          ? ["#d5cfbe", "#ffcf66", "#74ffd5", "#ff5050"][
              g.relation(g.towns[selected]?.nation ?? 0, t.nation)
            ]
          : n.color;
      ctx.globalAlpha = 0.32;
      rect(q.x, q.y, z * 8, z * 8, color);
      ctx.globalAlpha = 1;
      for (const off of [-1, 1, -2048, 2048]) {
        const other = g.borders.get(id + off);
        if (other === undefined || g.towns[other].nation !== t.nation)
          rect(
            q.x + (off === 1 ? 8 * z : 0),
            q.y + (off === 2048 ? 8 * z : 0),
            Math.abs(off) === 1 ? 2 : 8 * z,
            Math.abs(off) === 1 ? 8 * z : 2,
            color,
          );
      }
    }
  if (layer === 0 || layer === 8) corridors(ctx, g, c, layer === 8, phase);
  const s = clamp(z / 3, 1, 7);
  for (const t of g.towns) {
    if (!t.pop) continue;
    const n = g.nations[t.nation],
      q = c.worldToScreen(t.x, t.y);
    if (q.x < -36 * z || q.y < -36 * z || q.x > w + 36 * z || q.y > h + 36 * z)
      continue;
    if (layer === 3) {
      ctx.fillStyle = "#ff882b55";
      ctx.beginPath();
      ctx.arc(q.x, q.y, Math.min(130, Math.sqrt(t.pop) * 4), 0, 7);
      ctx.fill();
    }
    if (z < 1.5 || (layer >= 4 && layer !== 8)) continue;
    const season = seasonAt(
      tick,
      g.w.c.template === 6 && t.y > g.w.c.height * 0.5,
      g.laws.seasons,
    );
    const ordered = t.project ? [...t.houses, t.project] : [...t.houses];
    ordered.sort((a, b) => a.y - b.y);
    for (const b of ordered) {
      const { x, y } = c.worldToScreen(b.x + 0.5, b.y + 0.5);
      if ("work" in b) {
        scaffold(ctx, b, x, y, z, phase, season);
        continue;
      }
      if (x < -90 || x > w + 90 || y < -25 || y > h + 180 || b.hp <= 0)
        continue;
      building(
        ctx,
        t,
        b,
        era(n.knowledge),
        n.color,
        x,
        y,
        z,
        phase,
        lit,
        season,
      );
    }
  }
  if (layer < 4 || layer === 8) {
    drawPeople(ctx, g, c, time, options.motion, person);
    if (layer === 0) drawCritters(ctx, g, c, phase);
  }
  for (const a of g.trips) {
    const { x, y } = c.worldToScreen(a.x + 0.5, a.y + 0.5);
    if (x < -90 || x > w + 90 || y < -90 || y > h + 90) continue;
    if (z >= 1.25) drawTransport(ctx, g, c, a, phase);
    else if (layer === 8) rect(x - 2, y - 2, 4, 4, "#ffd46b");
    if (z >= 0.8 && a.kind.includes("Армия")) {
      if (a.round && (a.weapon ?? 0) >= 1) {
        for (let j = 0; j < 3; j++) {
          const d = (tick + j * 4) % 12;
          rect(
            x + (d - 8) * s,
            y - (4 + Math.sin(d / 4) * 5) * s,
            3 * s,
            s,
            "#fff2a8",
          );
        }
      }
      const color = g.nations[g.towns[a.source].nation].color;
      for (let j = 0; j < Math.min(9, a.power); j++) {
        const u = x + ((j % 3) - 1) * 4 * s,
          v = y + (Math.floor(j / 3) - 1) * 4 * s;
        rect(u, v, 2 * s, 3 * s, color);
        rect(u, v - s, 2 * s, s, "#cdd6db");
        rect(u + 2 * s, v - 2 * s, s, 4 * s, "#745432");
        if (a.round) rect(u + (tick % 7) * s, v - 2 * s, s * 2, s, "#ffdb68");
      }
      rect(x, y - 11 * s, s, 9 * s, "#543a34");
      rect(x, y - 11 * s, 5 * s, 3 * s, color);
    }
  }
  if (z >= 1) {
    let left = 250;
    for (const id of g.w.fires) {
      if (!left--) break;
      const q = c.worldToScreen(id % 10000, Math.floor(id / 10000)),
        dy = (tick + id) % 12;
      rect(
        q.x + Math.sin(dy) * s,
        q.y - dy * s,
        2 * s,
        s,
        dy < 4 ? "#ffdf64" : "#ced2bf66",
      );
    }
  }
  if (layer === 0) air(ctx, g, c, time, weather, options);
  atlasFrame(ctx, c, options.grid);
  names(ctx, g, c, layer, selected, english, options.labels);
  drawWeatherEvents(ctx, g, c, time, options.motion);
  drawHazards(ctx, g, c, time, options.motion);
  for (const a of g.effects) {
    const q = c.worldToScreen(a.x, a.y),
      t = 11 - a.end + tick;
    for (let i = 0; i < 16; i++)
      rect(
        q.x + Math.cos(i * 2) * t * s * 2,
        q.y + Math.sin(i * 2) * t * s * 2,
        2 * s,
        2 * s,
        a.id === 3 ? "#7bdbfc" : a.id ? "#fff" : "#ffbe38",
      );
    if (a.id === 2)
      for (let i = 0; i < Math.min(q.y, h); i += 6)
        rect(q.x + Math.sin(i) * 4, i, 4, 7, "white");
  }
  if (!cursor) return;
  const q = c.screenToWorld(mx, my),
    b = c.worldToScreen(Math.floor(q.x) + 0.5, Math.floor(q.y) + 0.5),
    radius = Math.max(2, (r + 0.5) * z);
  ctx.strokeStyle = "#fffbe4";
  ctx.beginPath();
  if (square || !r)
    ctx.rect(b.x - radius, b.y - radius, radius * 2, radius * 2);
  else ctx.arc(b.x, b.y, radius, 0, Math.PI * 2);
  ctx.stroke();
}
