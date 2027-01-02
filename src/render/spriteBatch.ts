import { optics } from "./optics";
import { footprint } from "./footprint";
import { drawForecast } from "./forecast";
import { drawCamp, aidMarker } from "./relief";
import { drawWeatherEvents } from "./weatherEvents";
import { atlasFrame } from "./chart";
import { names } from "./labels";
import { corridors } from "./corridors";
import { air, observe, type ViewOptions } from "./atmosphere";
import { darkness } from "../sim/solar";
import { building } from "./architecture";
import { streets } from "./streets";
import { scaffold } from "./landmarks";
import { drawWork } from "./works";
import { drawCritters, drawPeople, drawTransport, marked } from "./life";
import { seasonAt } from "../sim/climate";
import { era } from "../sim/registry/eras";
import { landscape } from "./landscape";
import { ramparts, ruins, siegeBar } from "./ramparts";
import { inDanger, moodColors, moodOf } from "../sim/daily";
import { accessible, emblem, fillOf, hatching, hue } from "./heraldry";
import { drawTitans } from "./titans"
import { drawDragons, drawUndead } from "./monsters";
import { drawAnomalies, drawSpirits } from "./wonders";
import { drawPrayer } from "./temples";
import { drawHazards } from "./disasters";
import { Game, type Town } from "../sim/game";
import { Camera } from "./camera";
import { clamp } from "../sim/world/world";

export const tongueColor = (id: number) => "hsl(" + ((id * 67 + 30) % 360) + " 70% " + (52 + (id % 3) * 9) + "%)";
type Context = OffscreenCanvasRenderingContext2D;
export function sprites(
  ctx: Context,
  g: Game,
  c: Camera,
  layer: number,
  tool: string,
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
  forecast = false,
) {
  const { z, w, h } = c,
    { tick } = g;
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = false;
  const weather = observe(g, c);
  const phase = options.motion ? time : 0;
  const lampAt = (x: number, y: number) =>
    layer === 0 &&
    options.night &&
    darkness(g.w.c, time, x + 0.5, y + 0.5) > 0.3;
  const rect = (x: number, y: number, a: number, b: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.ceil(a), Math.ceil(b));
  };
  if (layer === 0 && options.detail) landscape(ctx, g, c, options.motion);
  if (layer === 1 || layer === 2 || layer === 11 || layer === 12)
    for (const [id, i] of g.borders) {
      const t = g.towns[i],
        q = c.worldToScreen((id % 2048) * 8, Math.floor(id / 2048) * 8);
      if (q.x < -8 * z || q.y < -8 * z || q.x > w || q.y > h || !t.pop)
        continue;
      const color =
        layer === 2
          ? ["#d5cfbe", "#ffcf66", "#74ffd5", "#ff5050"][
              g.relation(g.towns[selected]?.nation ?? 0, t.nation)
            ]
          : layer === 11
            ? t.tongue === undefined ? "#8f8a7c" : tongueColor(t.tongue)
            : layer === 12
              ? moodColors[moodOf(t.cheer ?? 60)]
              : hue(g, t.nation);
      ctx.globalAlpha = accessible() ? 0.5 : 0.32;
      rect(q.x, q.y, z * 8, z * 8, color);
      if (accessible()) {
        // A neutral land stays bare, war is the densest net.
        const fill = layer === 2
          ? [-1, 2, 4, 7][g.relation(g.towns[selected]?.nation ?? 0, t.nation)]
          : layer === 11 ? (t.tongue === undefined ? -1 : fillOf(t.tongue)) : layer === 12 ? [7, 5, -1, 4, 2][moodOf(t.cheer ?? 60)] : fillOf(t.nation);
        if (fill >= 0) {
          ctx.globalAlpha = 0.55;
          ctx.fillStyle = hatching(ctx, c, fill);
          ctx.fillRect(Math.round(q.x), Math.round(q.y), Math.ceil(z * 8), Math.ceil(z * 8));
        }
      }
      ctx.globalAlpha = 1;
      for (const off of [-1, 1, -2048, 2048]) {
        const other = g.borders.get(id + off);
        if (other === undefined || (layer === 11 ? g.towns[other].tongue !== t.tongue : layer === 12 ? other !== i : g.towns[other].nation !== t.nation))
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
  const skyline: { y: number; draw: () => void }[] = [];
  const sieges: Town[] = [];
  if (z >= 1.5 && (layer < 4 || layer === 8)) ruins(ctx, g, c, skyline);
  for (const [id, t] of g.towns.entries()) {
    if (!t.pop) continue;
    const n = g.nations[t.nation],
      lit = lampAt(t.x, t.y),
      q = c.worldToScreen(t.x, t.y);
    if (t.camp && (layer < 4 || layer === 8))
      drawCamp(ctx, c, t.camp, phase, lit);
    if (q.x < -36 * z || q.y < -36 * z || q.x > w + 36 * z || q.y > h + 36 * z)
      continue;
    if (layer === 3) {
      ctx.fillStyle = "#ff882b55";
      ctx.beginPath();
      ctx.arc(q.x, q.y, Math.min(130, Math.sqrt(t.pop) * 4), 0, 7);
      ctx.fill();
    }
    if (z < 1.5 || (layer >= 4 && layer !== 8)) continue;
    const age = era(n.knowledge);
    if (t.wall) {
      const alarm = inDanger(g, t, id);
      if (alarm) sieges.push(t);
      ramparts(ctx, g, c, t, hue(g, t.nation), alarm, skyline);
    }
    if (layer === 0 && options.detail) streets(ctx, g, c, t, lit, age);
    const season = seasonAt(
      tick,
      g.w.c.template === 6 && t.y > g.w.c.height * 0.5,
      g.laws.seasons,
    );
    for (const b of t.works ?? []) {
      const { x, y } = c.worldToScreen(b.x + 0.5, b.y + 0.5);
      if (x > -90 && x < w + 90 && y > -25 && y < h + 232)
        skyline.push({ y, draw: () => drawWork(ctx, t, b, age, x, y, z, phase, season) });
    }
    const ordered = t.project ? [...t.houses, t.project] : t.houses;
    for (const b of ordered) {
      const { x, y } = c.worldToScreen(b.x + 0.5, b.y + 0.5);
      if ("work" in b) {
        skyline.push({
          y,
          draw: () => scaffold(ctx, b, x, y, z, phase, season),
        });
        continue;
      }
      if (x < -90 || x > w + 90 || y < -25 || y > h + 232 || b.hp <= 0)
        continue;
      skyline.push({
        y,
        draw: () =>
          building(ctx, t, b, age, hue(g, t.nation), x, y, z, phase, lit, season),
      });
    }
  }
  if (layer < 4 || layer === 8) {
    skyline.sort((a, b) => a.y - b.y);
    let index = 0;
    const drawTo = (baseline: number) => {
      while (index < skyline.length && skyline[index].y <= baseline)
        skyline[index++].draw();
    };
    if (layer === 0) drawCritters(ctx, g, c, phase);
    drawPeople(ctx, g, c, time, options.motion, person, drawTo);
    drawTo(Infinity);
    if (g.undead.length) drawUndead(ctx, g, c, time, options.motion);
  }
  for (const a of g.trips) {
    const { x, y } = c.worldToScreen(a.x + 0.5, a.y + 0.5);
    if (x < -90 || x > w + 90 || y < -90 || y > h + 90) continue;
    if (z >= 1.25) drawTransport(ctx, g, c, a, phase, lampAt(a.x, a.y));
    else if (layer === 8) rect(x - 2, y - 2, 4, 4, "#ffd46b");
    if (a.aid) aidMarker(ctx, x, y, clamp(z / 8, 0.32, 3.2));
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
      const realm = g.towns[a.source].nation,
        color = hue(g, realm);
      for (let j = 0; j < Math.min(9, a.power); j++) {
        const u = x + ((j % 3) - 1) * 4 * s,
          v = y + (Math.floor(j / 3) - 1) * 4 * s;
        rect(u, v, 2 * s, 3 * s, color);
        rect(u, v - s, 2 * s, s, "#cdd6db");
        rect(u + 2 * s, v - 2 * s, s, 4 * s, "#745432");
        if (a.round || a.siege) rect(u + (tick % 7) * s, v - 2 * s, s * 2, s, "#ffdb68");
      }
      rect(x, y - 11 * s, s, 9 * s, "#543a34");
      if (s >= 2) {
        // The banner carries the arms of the realm.
        const k = Math.max(1, Math.round(s * 0.6));
        rect(x, y - 11 * s, 10 * k, 9 * k, color);
        emblem(ctx, g, realm, Math.round(x) + k, Math.round(y - 11 * s) + k, k);
      } else rect(x, y - 11 * s, 5 * s, 3 * s, color);
      if (a.retreat) {
        // A white pennant: these soldiers are on their way home.
        rect(x - 1, y - 16 * s - 1, 6 * s + 2, 3 * s + 2, "#17191a");
        rect(x, y - 16 * s, 6 * s, 3 * s, "#f4f1e6");
        rect(x, y - 16 * s, s, 6 * s, "#543a34");
      }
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
  if (layer === 0 && options.detail) optics(ctx,g,c,phase,time,options.night,weather.sky);
  if (layer === 0) air(ctx, g, c, time, weather, options);
  if (g.anomalies.length) drawAnomalies(ctx, g, c, time, options.motion);
  if (g.spirits.length && layer === 0) drawSpirits(ctx, g, c, time, options.motion);
  for (const t of sieges) siegeBar(ctx, c, t);
  if (forecast) drawForecast(ctx, g, c);
  if (z >= 1.25 && layer < 4)
    for (const t of g.towns) {
      if (!t.prayer || !t.pop) continue;
      const q = c.worldToScreen(t.x + 0.5, t.y + 0.5);
      if (q.x > -60 && q.y > -60 && q.x < w + 60 && q.y < h + 160)
        drawPrayer(ctx, t.prayer.wish, q.x, q.y, z, time);
    }
  atlasFrame(ctx, c, options.grid);
  names(ctx, g, c, layer, selected, english, options.labels, options.scale);
  drawWeatherEvents(ctx, g, c, time, options.motion);
  drawTitans(ctx,g,c,options.motion)
  if (g.dragons.length) drawDragons(ctx, g, c, time, options.motion);
  drawHazards(ctx, g, c, time, options.motion, options.flashes);
  for (const a of g.effects) {
    const q = c.worldToScreen(a.x, a.y),
      t = 11 - a.end + tick;
    if (a.id === 6) {
      // Something rare came into the world.
      for (let i = 0; i < 12; i++) {
        const d = (i % 3) * 2 + t * 0.6;
        rect(q.x + Math.cos(i * 0.52) * d * s, q.y - 6 * s + Math.sin(i * 0.52) * d * s, s, s, i % 2 ? "#fff2a0" : "#ffc93c");
      }
      continue;
    }
    if (a.id === 5) {
      // Dust where people were set down.
      for (let i = 0; i < 10; i++)
        rect(q.x + Math.cos(i * 0.63) * t * s * 1.2, q.y + Math.sin(i * 0.63) * t * s * 0.6, s * 1.5, s * 1.5, i % 2 ? "#e9dcbc" : "#c9b48a");
      continue;
    }
    if (a.id === 4) {
      // A blow: a few short sparks, so that the fighters stay in sight.
      if (t < 6)
        for (let i = 0; i < 6; i++)
          rect(
            q.x + z / 2 + Math.cos(i * 1.05 + a.x) * t * s * 0.9,
            q.y - 4 * s + Math.sin(i * 1.05 + a.x) * t * s * 0.7,
            Math.max(1, s * (1.1 - t * 0.12)),
            Math.max(1, s * (1.1 - t * 0.12)),
            i % 2 ? "#fff4c0" : "#ffb53a",
          );
      continue;
    }
    for (let i = 0; i < 16; i++)
      rect(
        q.x + Math.cos(i * 2) * t * s * 2,
        q.y + Math.sin(i * 2) * t * s * 2,
        2 * s,
        2 * s,
        a.id === 3 ? "#7bdbfc" : a.id ? "#fff" : "#ffbe38",
      );
    if (a.id === 2)
      // Without flashes the strike is a calm line instead of a white column.
      for (let i = 0; i < Math.min(q.y, h); i += 6)
        rect(q.x + Math.sin(i) * 4, i, options.flashes ? 4 : 2, 7, options.flashes ? "white" : "#8fb6d8");
  }
  if (g.avatar && !g.avatar.fallen) {
    // Drawn last, so that night and smoke never hide the player's own body.
    const p = marked,
      u = Math.max(2, Math.round(z / 6)),
      top = Math.round(p.y - 24 * p.h - 6 * u - (Math.floor(time / 4) % 2) * u);
    for (let k = 0; k < 4; k++) {
      const half = Math.max(1, 4 - k);
      rect(p.x - (half + 0.5) * u, top + k * u - 1, (2 * half + 1) * u, u + 2, "#2a1a10");
    }
    for (let k = 0; k < 3; k++)
      rect(p.x - (2.5 - k) * u, top + k * u, (5 - 2 * k) * u, u, k ? "#f0a92e" : "#ffe27a");
  }
  if (cursor) footprint(ctx, g, c, mx, my, tool, r, square);
}
