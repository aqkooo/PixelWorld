// Bridge grain follows the finished timber or masonry.
import { texture } from "./grain";
import { index, key, samplePixel, type ChunkStore } from "../sim/world/world";
import { water } from "../sim/registry/materials";
import { hash } from "../sim/math/rng";
import { seasonAt } from "../sim/climate";
import type { Game } from "../sim/game";
import type { Camera } from "./camera";
import { oak, pine, palm, rock, undergrowth, acacia, crystal, toadstool } from "./flora";
import { type Context, Pen, stamp } from "./pixel";
import { beach, beachCell, flotsam, tideline, sea, seaside, shallows, swash } from "./coast";

const SIDE = 32,
  D = 8,
  DIM = SIDE * D;
const wet = (m: number) => water(m) || m === 24;
const rocky = (m: number) => m === 6 || m === 7 || m === 12 || m === 13;
const path = (m: number) => m === 16 || m === 17 || m === 24;
type Patch = {
  sheet: OffscreenCanvas;
  rev: number;
  season: number;
  sparkles: number[];
  waves: number[]; // x, y and the sides where the sea meets a beach
};
const cache = new Map<number, Patch>();
let current: ChunkStore | undefined;
function stampTree(
  ctx: Context,
  p: Pen,
  img: OffscreenCanvas,
  x: number,
  y: number,
  f: number,
) {
  const radius = Math.max(2, Math.round(img.width * 0.42 * f));
  p.oval(
    x + 3,
    y - 1,
    radius,
    Math.max(1, Math.floor(radius * 0.33)),
    "#1032234f",
  );
  p.oval(x + 1, y - 2, Math.round(radius * 0.58), 2, "#18273538");
  stamp(ctx, img, x, y, f);
}
function bank(
  p: Pen,
  x: number,
  y: number,
  a: number,
  b: number,
  light: boolean,
) {
  p.box(x, y, a, b, light ? "#dcfff0" : "#18667e");
}
function paintPatch(
  w: ChunkStore,
  left: number,
  top: number,
  season: number,
  rev: number,
  old?: Patch,
): Patch {
  const sheet = old?.sheet ?? new OffscreenCanvas(DIM, DIM);
  const ctx = sheet.getContext("2d")!,
    p = new Pen(ctx);
  const sparkles: number[] = [],
    waves: number[] = [];
  ctx.clearRect(0, 0, DIM, DIM);
  ctx.imageSmoothingEnabled = false;
  const x1 = Math.max(0, left - 3),
    x2 = Math.min(w.c.width, left + SIDE + 3),
    y1 = Math.max(0, top - 1),
    y2 = Math.min(w.c.height, top + SIDE + 5);
  for (let y = top; y < Math.min(top + SIDE, w.c.height); y++)
    for (let x = left; x < Math.min(left + SIDE, w.c.width); x++) {
      const m = w.read(x, y),
        r = hash(x, y, w.c.seed + 75),
        u = (x - left) * D,
        v = (y - top) * D;
      const i = u + ((r >>> 3) % 6),
        j = v + ((r >>> 9) % 6);
      if (m !== 24 && m !== 27) texture(ctx,m,r,u,v);
      if (water(m)) {
        const edge = sea(m) ? shallows(p, w, x, y, u, v) : 0;
        if (edge) waves.push(u, v, edge);
        const hard = (i: number, j: number) => {
          if (!w.inside(i, j)) return false;
          const side = w.read(i, j);
          return !wet(side) && !(edge && beach(side));
        };
        const l = hard(x - 1, y),
          right = hard(x + 1, y),
          up = hard(x, y - 1),
          down = hard(x, y + 1);
        if (up) {
          p.box(u, v, D, 2, m === 21 ? "#366e51" : "#af815b");
          bank(p, u, v + 2, D, 1, false);
          bank(p, u, v + 3, D, 1, true);
        }
        if (down) bank(p, u, v + D - 1, D, 1, true);
        if (l) bank(p, u, v, 1, D, true);
        if (right) bank(p, u + D - 1, v, 1, D, true);
        if (edge) continue;
        if ((r & 7) === 0 || up || down || l || right) sparkles.push(u, v, r);
        if (r % 5 === 0)
          p.box(
            i,
            j,
            Math.min(7, 3 + (r % 4)),
            1,
            m === 21 ? "#73d5d7" : "#a4e8f15b",
          );
        if (r % 13 === 3) p.box(i, j, 4, 1, "#19499141");
        if (m === 18) {
          p.box(i, j + 2, 4, 1, "#0e5570");
          p.box(i, j + 1, 2, 1, "#d5faf5");
        }
        if ((m === 2 || m === 21) && r % 113 === 0) {
          p.oval(u + 4, v + 4, 3, 1, "#269477");
          p.box(u + 2, v + 3, 4, 1, "#95dc65");
          p.dot(u + 5, v + 2, "#ffeabe");
        }
        continue;
      }
      if (m === 27) {
        const along = w.read(x + 1, y) === 27 || w.read(x - 1, y) === 27;
        const stone = (
          i: number,
          j: number,
          a: number,
          b: number,
          c: string,
        ) =>
          along ? p.box(u + i, v + j, a, b, c) : p.box(u + j, v + i, b, a, c);
        stone(0, 0, 8, 8, "#485867");
        stone(0, 1, 8, 4, "#969991");
        stone(0, 1, 8, 1, "#e8e7c4");
        stone(0, 5, 8, 1, "#bbad8d");
        stone(1, 1, 1, 4, "#6a736f");
        stone(6, 5, 1, 3, "#323f4c");
        if (r % 3 === 0) stone(4, 3, 2, 1, "#c4c08f");
        texture(ctx,m,r,u,v);
        continue;
      }
      if (m === 24) {
        const across = path(w.read(x - 1, y)) || path(w.read(x + 1, y));
        const piece = (
          a: number,
          b: number,
          c: number,
          d: number,
          color: string,
        ) =>
          across
            ? p.box(u + a, v + b, c, d, color)
            : p.box(u + b, v + a, d, c, color);
        piece(0, 0, 8, 8, "#66412d");
        piece(0, 1, 8, 5, "#b97741");
        for (let k = 0; k < 8; k += 3) piece(k, 1, 1, 5, "#74422c");
        piece(0, 0, 8, 1, "#f8bf71");
        piece(0, 6, 8, 1, "#f3ae60");
        piece(0, 0, 2, 2, "#603629");
        piece(0, 6, 2, 2, "#633f31");
        texture(ctx,m,r,u,v);
        continue;
      }
      if (m === 16 || m === 17) {
        if (m === 17) {
          p.box(u, v, D, 1, "#7b767466");
          p.box(u, v + 4, D, 1, "#7b767466");
          p.box(u + (y % 2) * 3, v, 1, 4, "#79757466");
          p.box(u + 5 - (y % 2) * 3, v + 4, 1, 4, "#79757466");
          p.box(u + 1, v + 1, 4, 1, "#efe4d26a");
        } else {
          p.box(i, j, 2, 1, "#ffe3a3");
          p.dot(i + 1, j + 1, "#a57146");
          if (!path(w.read(x, y + 1))) p.box(u, v + 7, D, 1, "#966541");
          if (!path(w.read(x, y - 1))) p.box(u, v, D, 1, "#ffe3a0");
        }
        continue;
      }
      if (m === 3 || m === 26) {
        const shore = seaside(w, x, y);
        if (shore) beachCell(p, x, y, u, v, m, shore, r);
        else if (water(w.read(x, y - 1))) p.box(u, v, 8, 2, "#dba65b");
        p.box(i, j, (r % 3) + 1, 1, "#ba763752");
        p.box(i, j - 1, (r % 3) + 1, 1, "#fff1bb97");
        if (r % 12 === 2) p.box(i + 1, j + 1, 2, 1, "#fff4d2");
        if (m === 26) {
          const ripple = Math.round(Math.sin(x * 0.48 + y * 0.32) * 2);
          p.box(u, v + 3 + ripple, 8, 1, "#ffe6a281");
          p.box(u + 1, v + 4 + ripple, 7, 1, "#92513066");
        }
        if (m === 3 && r % 103 === 5) {
          p.box(u + 1, v + 4, 5, 1, "#bd7748");
          p.box(u + 2, v + 2, 3, 2, "#ff9575");
          p.box(u + 3, v + 1, 1, 3, "#fff2cc");
        }
        continue;
      }
      if (rocky(m) || m === 19 || m === 23) {
        const ice = m === 7 || m === 23;
        p.box(i, j, 1 + (r % 5), 1, ice ? "#feffff9a" : "#f4dcc369");
        if (r % 3) p.box(i + 1, j + 1, 2, 1, ice ? "#7797b244" : "#372c434d");
        if (m === 23 && r % 9 === 2) {
          p.line(u, v + 1, u + 4, v + 2, "#7698b1");
          p.line(u + 4, v + 2, u + 2, v + 4, "#6798bb");
          p.line(u + 3, v + 5, u + 7, v + 6, "#eaffff");
        }
        if (rocky(m) && !rocky(w.read(x, y + 1)))
          p.box(u, v + 5, D, 3, "#372e456c");
        continue;
      }
      if (
        m === 4 ||
        m === 5 ||
        m === 15 ||
        m === 14 ||
        m === 25 ||
        m === 20 ||
        m === 29 ||
        m === 31 ||
        m === 22
      ) {
        const north = w.read(x, y - 1),
          south = w.read(x, y + 1);
        const shore = seaside(w, x, y);
        if (shore) {
          beachCell(p, x, y, u, v, m, shore, r);
          continue;
        }
        if (south === 3 || water(south)) {
          p.box(u, v + 6, D, 2, "#966737");
          p.box(u, v + 5, D, 1, "#456b38");
          p.box(u + (r % 5), v + 5, 3, 1, "#a4ce4c");
        }
        if (north === 3 || water(north)) p.box(u, v, 8, 1, "#e3e97e");
        if (rocky(north)) p.box(u, v, 8, 3, "#2834364d");
        if (r % 3 !== 0) p.box(i, j, (r % 2) + 1, 1, "#24462333");
        if (r % 2) p.box(i + 2, j - 1, 2, 1, "#f7ff9057");
        if (season === 3 && r % 7 < 2) p.box(u, v, 8, 8, "#e5f5fa34");
        if (season === 2 && m !== 5 && r % 5 < 3)
          p.box(u, v, 8, 8, "#efad3936");
      }
    }
  // Paint extra rows on all sides. Clipping the canvas joins the same tree or
  // mountain seamlessly across patch boundaries without growing the atlas.
  for (let y = y1; y < y2; y++)
    for (let x = x1; x < x2; x++) {
      const m = w.read(x, y),
        r = hash(x, y, 19221 + w.c.seed),
        u = (x - left) * D + 2 + ((r >>> 3) % 5),
        v = (y - top) * D + 5 + ((r >>> 11) % 4),
        variant = (r >>> 24) % 4;
      if (m === 5 || m === 14) {
        if (m === 14) stamp(ctx, undergrowth(14, variant), u, v, 0.94);
        if (r % 100 > 31) continue;
        const a = w.chunks.get(key(x, y)),
          t = a?.temperature[index(x, y)] ?? samplePixel(w.c, x, y).t;
        const f = 0.74 + (r % 6) * 0.065;
        const fir = t < 92 || (t < 153 && r % 8 < 3);
        const color =
          season === 2 && variant !== 0
            ? variant === 1
              ? 7
              : 3
            : season === 3 && t < 125
              ? 4
              : season === 0 && r % 14 === 3
                ? 5
                : t > 165
                  ? 6
                  : variant % 2;
        const tree = fir
          ? pine(variant, (season === 3 && t < 120) || t < 68)
          : t > 170 && r % 5 < 2
            ? palm(variant)
            : oak(variant, color);
        stampTree(ctx, p, tree, u, v, f);
      } else if (m === 6 || m === 7 || m === 12 || m === 13) {
        if (m === 12 || m === 13)
          stamp(ctx, rock(variant, false, false, m), u, v, 0.92);
        else if (
          r % 16 === 0 &&
          rocky(w.read(x - 1, y)) &&
          rocky(w.read(x + 1, y))
        ) {
          const snow = m === 7 || season === 3 || w.read(x, y - 1) === 7;
          stampTree(
            ctx,
            p,
            rock((r >>> 19) % 14, true, snow),
            u,
            v,
            0.7 + ((r >>> 12) % 7) * 0.065,
          );
        } else if (m !== 7 && r % 9 === 0)
          stamp(ctx, rock(variant, false, false), u, v, 0.85);
      } else if (
        m === 15 ||
        m === 25 ||
        (m === 22 && r % 3 === 0) ||
        (m === 26 && r % 149 === 0) ||
        (m === 20 && r % 8 === 0)
      ) {
        stamp(ctx, undergrowth(m, variant), u, v, m === 22 ? 0.96 : 0.81);
      } else if (m === 29) {
        if (r % 5 === 0) stampTree(ctx, p, toadstool(variant), u, v, 0.55 + ((r >>> 9) % 5) * 0.12);
        else if (r % 3 === 0) stamp(ctx, undergrowth(29, variant), u, v, 0.7);
      } else if (m === 30) {
        if (r % 3 === 0) stampTree(ctx, p, crystal(variant), u, v, 0.55 + ((r >>> 9) % 5) * 0.12);
      } else if (m === 31) {
        if (r % 131 === 7) stampTree(ctx, p, acacia(variant), u, v, 0.8 + ((r >>> 9) % 4) * 0.08);
        else if (r % 3 === 0) stamp(ctx, undergrowth(20, variant), u, v, 0.8);
      } else if (m === 4) {
        if (r % 19 === 0) stamp(ctx, undergrowth(4, variant), u, v, 0.6);
        else if (r % 157 === 6)
          stamp(ctx, rock(variant, false, false), u, v, 0.49);
        else if (r % 271 === 9)
          stampTree(ctx, p, oak(variant, season === 2 ? 7 : 0), u, v, 0.64);
      } else if (m === 3 && r % 79 === 0)
        stamp(ctx, rock(variant, false, false), u, v, 0.58);
      // The tide line comes last, over sand and thin turf alike.
      if (r % 9 === 2 && beach(m) && tideline(w, x, y)) stamp(ctx, flotsam((r >>> 14) % 6), u, v, 0.8);
    }
  return { sheet, rev, season, sparkles, waves };
}
const reach = [
  [0, 0],
  [-1, 0],
  [1, 0],
  [0, 1],
  [0, -1],
  [-1, 1],
  [1, 1],
  [-1, -1],
  [1, -1],
];
function revision(w: ChunkStore, x: number, y: number) {
  let rev = 0;
  // Which counter of which neighbour can reach into this patch.
  for (let k = 0; k < 9; k++) {
    const u = x + reach[k][0] * SIDE,
      v = y + reach[k][1] * SIDE;
    if (u < 0 || v < 0) continue;
    const a = w.chunks.get(key(u, v));
    if (a)
      rev += a.detailRevisions[(((v & 255) >> 5) * 8 + ((u & 255) >> 5)) * 9 + k];
  }
  return rev;
}
export function landscape(ctx: Context, g: Game, c: Camera, animated: boolean) {
  const { w, tick } = g;
  if (w !== current) {
    cache.clear();
    current = w;
  }
  const z = c.z;
  if (z < 3.1 || (c.w * c.h) / (z * z) > 153000) return;
  const [lo, hi] = c.bounds();
  const x0 = Math.max(0, Math.floor(lo.x / SIDE) * SIDE),
    y0 = Math.max(0, Math.floor(lo.y / SIDE) * SIDE);
  ctx.fillStyle = "#e0fff8bd";
  // Painting a patch takes milliseconds. Spread the work over several frames:
  // places without a drawing first, then those where something has changed.
  const start = performance.now();
  let fresh = 0,
    visible = 0;
  const late = () => performance.now() - start > 5;
  for (let y = y0; y < Math.min(hi.y, w.c.height); y += SIDE)
    for (let x = x0; x < Math.min(hi.x, w.c.width); x += SIDE) {
      if (!w.chunks.has(key(x, y))) continue;
      visible++;
      const id = y * 10000 + x,
        rev = revision(w, x, y),
        season = seasonAt(
          tick,
          w.c.template === 6 && y + SIDE / 2 > w.c.height * 0.5,
          g.laws.seasons,
        );
      let tile = cache.get(id);
      cache.delete(id);
      if (
        tile
          ? (tile.rev !== rev || tile.season !== season) && !fresh
          : !fresh || !late()
      ) {
        tile = paintPatch(w, x, y, season, rev, tile);
        fresh++;
      }
      if (!tile) continue;
      cache.set(id, tile);
      const q = c.worldToScreen(x, y),
        u = Math.round(q.x),
        v = Math.round(q.y);
      ctx.drawImage(
        tile.sheet,
        u,
        v,
        Math.round(q.x + SIDE * z) - u,
        Math.round(q.y + SIDE * z) - v,
      );
      if (!animated || z < 4) continue;
      if (z >= 5 && tile.waves.length) {
        swash(ctx, c, tile.waves, tick, x, y);
        ctx.fillStyle = "#e0fff8bd";
      }
      for (let i = 0; i < tile.sparkles.length; i += 3) {
        const a = tile.sparkles[i],
          b = tile.sparkles[i + 1],
          r = tile.sparkles[i + 2];
        const cycle = (tick + (r % 60)) % 60;
        if (cycle >= 9) continue;
        const px = Math.round(u + ((a + cycle * 0.47) * z) / D),
          py = Math.round(v + ((b + ((r >>> 8) % 6)) * z) / D);
        ctx.fillRect(
          px,
          py,
          Math.max(2, Math.round(((5 - Math.abs(4 - cycle)) * z) / D)),
          Math.max(1, Math.floor(z / 9)),
        );
        if (cycle === 4 && r % 3 === 1) ctx.fillRect(px + 1, py - 1, 1, 3);
      }
    }
  // Keep what is on screen and one ring around it, no more.
  const limit = Math.max(48, Math.ceil(visible * 1.6));
  while (cache.size > limit) cache.delete(cache.keys().next().value!);
}
