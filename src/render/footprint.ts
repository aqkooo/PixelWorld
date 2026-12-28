import { settlers } from "../sim/registry/races";
import type { Game } from "../sim/game";
import type { Camera } from "./camera";
import {
  brushInfo,
  frontRadius,
  surgeTool,
  targets,
} from "../sim/registry/brushes";
import { nearestWater } from "../sim/waterCycle";
import { water } from "../sim/registry/materials";
import { fauna } from "../sim/registry/fleet";
import { habitat } from "../sim/wildlife";
import { campLocation } from "../sim/relief";

export function footprint(
  ctx: OffscreenCanvasRenderingContext2D,
  g: Game,
  c: Camera,
  mx: number,
  my: number,
  tool: string,
  size: number,
  square: boolean,
) {
  const pos = c.screenToWorld(mx, my);
  let x = Math.floor(pos.x),
    y = Math.floor(pos.y);
  if (!g.w.inside(x, y)) return;
  const { reach, id, shape } = brushInfo(tool, size);
  let valid = true;
  const camp = tool === "Полевой лагерь" ? campLocation(g, x, y) : undefined;
  if (camp) valid = typeof camp !== "string";
  if (surgeTool(tool)) {
    const p = nearestWater(g.w, x, y);
    if (p === undefined) valid = false;
    else {
      x = p % 10000;
      y = Math.floor(p / 10000);
    }
  } else if (tool === "Человек" || settlers.includes(tool)) valid = g.walk(x, y);
  else if (tool === "Исток") valid = !water(g.w.read(x, y));
  else if (tool === "Мост") valid = water(g.w.read(x, y)) || size > 0;
  else if (fauna.includes(tool)) valid = habitat(g, tool, x, y);
  const { z } = c,
    at = c.worldToScreen(x + 0.5, y + 0.5);
  ctx.save();
  const point = (
    px: number,
    py: number,
    range: number,
    ink: string,
    dashed = false,
    diamond = false,
  ) => {
    const radius = Math.max(2, (range + 0.5) * z);
    if (
      px + radius < 0 ||
      px - radius > c.w ||
      py + radius < 0 ||
      py - radius > c.h
    )
      return;
    ctx.beginPath();
    if (diamond) {
      ctx.moveTo(px, py - radius);
      ctx.lineTo(px + radius, py);
      ctx.lineTo(px, py + radius);
      ctx.lineTo(px - radius, py);
      ctx.closePath();
    } else if ((shape && square) || !range)
      ctx.rect(px - radius, py - radius, 2 * radius, 2 * radius);
    else ctx.arc(px, py, radius, 0, 2 * Math.PI);
    if (!dashed && range > 0) {
      ctx.fillStyle = ink + "12";
      ctx.fill();
    }
    ctx.setLineDash(dashed ? [6, 5] : []);
    ctx.strokeStyle = "#0a1e36b5";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  };
  if (!valid) {
    point(at.x, at.y, 0, "#ff7f72");
    ctx.strokeStyle = "#ff695d";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(at.x - 6, at.y - 6);
    ctx.lineTo(at.x + 6, at.y + 6);
    ctx.moveTo(at.x + 6, at.y - 6);
    ctx.lineTo(at.x - 6, at.y + 6);
    ctx.stroke();
    ctx.restore();
    return;
  }
  if (camp && typeof camp !== "string") {
    const to = c.worldToScreen(camp.x + 0.5, camp.y + 0.5);
    ctx.strokeStyle = "#9afce3";
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(at.x, at.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    point(at.x, at.y, 4, "#8cf6da", true);
    point(to.x, to.y, 0, "#85ffd8", false, true);
  }
  if (id >= 0) {
    if (id === 3) point(at.x, at.y, reach * 2, "#d7bbff", true);
    for (const t of targets(c.c.width, c.c.height, id, x, y, reach)) {
      const q = c.worldToScreen(t.x + 0.5, t.y + 0.5);
      point(q.x, q.y, reach, id >= 6 ? "#86ffd6" : "#ffaa79");
    }
  } else if (surgeTool(tool)) point(at.x, at.y, reach, "#93e8ff", false, true);
  else {
    if (
      ["Дождь", "Гроза", "Засуха"].includes(tool) &&
      reach < frontRadius(size)
    )
      point(at.x, at.y, frontRadius(size), "#9ce6ff", true);
    point(at.x, at.y, reach, "#fffbe4");
  }
  if (reach > 0) {
    ctx.fillStyle = "#0d2034";
    ctx.fillRect(at.x - 2, at.y - 2, 5, 5);
    ctx.fillStyle = "#fff8db";
    ctx.fillRect(at.x - 1, at.y - 1, 3, 3);
  }
  ctx.restore();
}
