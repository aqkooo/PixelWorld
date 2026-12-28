import { bitmap, stamp, type Pen, type Context } from "./pixel";
import {
  projects,
  sites,
  projectStart,
  type Project,
} from "../sim/registry/projects";
const ink = "#252b3e",
  slate = "#48506a",
  grey = "#8495a4",
  quartz = "#c3d5d6",
  ice = "#f8f9db",
  brass = "#d8893d",
  gold = "#ffcb4e",
  brick = "#a4443c",
  rust = "#d36036",
  mud = "#72452e",
  wood = "#b87440",
  reed = "#f5ba67",
  blue = "#2f668b",
  glaze = "#49bccc",
  cyan = "#95f6ec",
  pine = "#246451",
  green = "#76ad3d",
  sprout = "#cde864",
  red = "#f34738";

function masonry(
  p: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  accent: string = quartz,
) {
  p.box(x, y, w, h, ink);
  p.box(x + 1, y + 1, w - 2, h - 2, accent);
  p.box(x + w - 5, y + 1, 4, h - 2, grey);
  p.box(x + 1, y + 1, w - 4, 1, ice);
  for (let j = 4; j < h - 1; j += 4) {
    p.box(x + 1, y + j, w - 2, 1, "#36354339");
    for (let i = 2 + (j % 8); i < w - 2; i += 7)
      p.box(x + i, y + j - 3, 1, 3, "#43435c33");
  }
  p.box(x, y + h - 3, w, 2, slate);
}
function gate(
  p: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  light: string,
) {
  p.box(x, y + 1, w, h - 1, ink);
  p.box(x + 1, y, w - 2, 1, ink);
  p.box(x + 1, y + 2, w - 2, h - 2, light);
  p.box(x + 1, y + 2, w - 2, 1, slate);
  p.box(x + Math.floor(w / 2), y + 1, 1, h - 1, ink);
}
function pitched(
  p: Pen,
  x: number,
  y: number,
  w: number,
  height: number,
  c: string = rust,
) {
  for (let j = 0; j < height; j++) {
    p.box(x - j, y + j, w + 2 * j, 2, ink);
    p.box(x - j + 1, y + j, w - 2 + 2 * j, 1, c);
    p.box(x - j + 1, y + j, 3, 1, reed);
    p.box(x + w + j - 4, y + j, 3, 1, "#3522376b");
    if (j % 3 === 2) p.box(x - j + 3, y + j, w + j * 2 - 6, 1, "#38273b52");
  }
  p.box(x, y - 1, w, 1, ink);
  p.box(x + 1, y, w - 2, 1, ice);
}
function stack(
  p: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  cap: string = brick,
) {
  p.box(x, y, w, h, ink);
  p.box(x + 1, y + 1, w - 2, h - 2, grey);
  p.box(x + 1, y + 1, 2, h - 2, quartz);
  p.box(x - 1, y, w + 2, 4, ink);
  p.box(x, y + 1, w, 2, cap);
}
function lightTower(
  p: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  lit: boolean,
  accent: string,
) {
  p.box(x, y, w, h, ink);
  p.box(x + 1, y + 1, w - 2, h - 2, slate);
  p.box(x + 1, y + 1, w - 6, h - 2, blue);
  p.box(x + 1, y + 1, 1, h - 2, quartz);
  for (let j = 3; j < h - 2; j += 4) {
    p.box(x + 2, y + j, w - 7, 2, lit ? (j % 3 === 0 ? glaze : gold) : glaze);
    p.box(x + w - 4, y + j, 2, 2, lit ? accent : grey);
    p.box(x + 3, y + j, Math.max(1, Math.floor(w / 5)), 1, ice);
  }
  p.box(x + 1, y + 1, w - 2, 2, accent);
}
function helicopter(p: Pen, frame: number) {
  p.box(13, 15, 16, 2, ink);
  p.line(27, 15, 28, 11, slate);
  p.box(28, 11, 3, 7, brick);
  p.box(11, 18, 1, 4, ink);
  p.box(17, 18, 1, 4, ink);
  p.box(8, 21, 13, 1, slate);
  p.oval(14, 16, 9, 4, ink);
  p.oval(14, 16, 8, 3, ice);
  p.box(7, 15, 5, 3, blue);
  p.box(9, 14, 3, 2, glaze);
  p.dot(11, 14, ice);
  p.box(15, 14, 2, 5, red);
  p.box(13, 16, 6, 1, red);
  p.box(13, 9, 2, 4, slate);
  const n = Math.round(2 + 10 * Math.abs(Math.cos(frame * 0.6)));
  p.box(14 - n, 8, n * 2, 2, ink);
  p.box(14 - n, 8, n, 1, quartz);
}
function rotor(p: Pen, x: number, y: number, size: number, frame: number) {
  p.box(x - 2, y, 4, 39 - y, ink);
  p.box(x - 1, y, 2, 38 - y, ice);
  for (let i = 0; i < 3; i++) {
    const a = (frame * Math.PI) / 12 + (i * Math.PI * 2) / 3;
    const u = Math.cos(a),
      v = Math.sin(a);
    for (let j = 1; j <= size; j++) {
      const xx = x + j * u,
        yy = y + j * v;
      p.box(xx - 1, yy - 1, 3, 3, slate);
      p.box(xx - 1, yy - 1, 2, 2, j >= size - 1 ? rust : ice);
    }
  }
  p.box(x - 2, y - 2, 4, 4, ink);
  p.box(x - 1, y - 1, 2, 2, ice);
}

// Bottom centre is the street address. Different silhouettes keep each
// landmark recognisable in daytime, power cuts and the night palette.
const animatedSites = new Set<number>([
  sites.airlift,
  sites.robotics,
  sites.radar,
  sites.foundry,
]);
export function landmark(kind: number, lit: boolean, season: number, tick = 0) {
  const frame =
    kind === sites.wind
      ? Math.floor(tick / 1.5) % 8
      : animatedSites.has(kind)
        ? Math.floor(tick / 3) % 8
        : 0;
  const crop = kind === sites.terraces ? season : 0;
  return bitmap(
    ["landmark", kind, Number(lit), crop, frame].join("/"),
    36,
    42,
    (p) => {
      const lamp = lit ? gold : blue;
      p.box(3, 37, 31, 3, "#25343d88");
      p.box(6, 40, 25, 1, "#21354255");
      switch (kind) {
        case sites.smokehouse: {
          for (const x of [7, 25]) {
            p.box(x, 17, 3, 22, mud);
            p.box(x, 18, 1, 20, wood);
          }
          p.box(5, 19, 24, 3, mud);
          p.box(6, 19, 22, 1, reed);
          for (let k = 0; k < 4; k++) {
            const x = 11 + k * 4,
              y = 24 + (k % 2);
            p.line(x, 21, x, y, ink);
            p.oval(x, y + 2, 1, 3, brick);
            p.box(x - 1, y, 1, 4, rust);
            p.dot(x, y, ice);
          }
          pitched(p, 12, 10, 11, 8, wood);
          p.oval(17, 37, 7, 2, slate);
          p.box(12, 35, 10, 3, brick);
          p.box(15, 32, 4, 5, rust);
          p.box(17, 34, 3, 3, gold);
          for (let k = 0; k < 3; k++)
            p.oval(19 + k * 2, 8 - 3 * k, 2 + k, 2, "#faf5db77");
          break;
        }
        case sites.terraces: {
          const grass = [sprout, green, gold, ice][crop];
          for (let i = 0; i < 4; i++) {
            const x = 9 - i * 2,
              y = 14 + 6 * i,
              w = 17 + 4 * i;
            p.box(x, y, w, 7, ink);
            p.box(x + 1, y + 1, w - 2, 5, mud);
            p.box(x + 1, y + 1, w - 2, 2, grass);
            for (let j = x + 2; j < x + w - 3; j += 4) {
              p.box(j, y - 2, 2, 4, pine);
              p.box(j + 1, y - 3 + (i % 2), 2, 3, grass);
              p.box(j, y + 4, 3, 1, wood);
            }
            p.box(x + w - 5, y, 2, 6, glaze);
            p.box(x + w - 5, y, 1, 2, cyan);
          }
          break;
        }
        case sites.foundry: {
          stack(p, 21, 7, 7, 27, brass);
          stack(p, 11, 12, 6, 19, wood);
          p.oval(16, 29, 12, 9, ink);
          p.oval(16, 29, 11, 8, brick);
          p.box(5, 28, 23, 10, ink);
          p.box(6, 29, 21, 8, wood);
          p.box(8, 26, 14, 12, slate);
          p.box(10, 28, 10, 9, brick);
          p.box(11, 30, 8, 7, rust);
          p.box(12, 33 - (frame % 3), 6, 4 + (frame % 3), gold);
          p.box(13, 34, 3, 2, ice);
          for (const x of [3, 23, 28]) {
            p.box(x, 37, 5, 3, mud);
            p.box(x, 37, 4, 1, reed);
          }
          break;
        }
        case sites.quarry: {
          for (let i = 0; i < 4; i++)
            masonry(p, 5 + i * 2, 27 - i * 4, 18 - i * 2, 12);
          p.box(22, 7, 4, 32, ink);
          p.box(23, 7, 2, 31, wood);
          p.line(9, 9, 24, 23, mud);
          p.line(10, 9, 24, 22, wood);
          p.box(5, 6, 26, 4, ink);
          p.box(6, 7, 24, 2, reed);
          p.box(7, 10, 1, 12, ink);
          p.box(14, 10, 1, 12, ink);
          masonry(p, 6, 21, 10, 6, ice);
          masonry(p, 18, 32, 15, 7);
          break;
        }
        case sites.aqueduct: {
          for (let i = 0; i < 3; i++) {
            const x = 2 + i * 9;
            masonry(p, x, 14, 6, 25, reed);
            for (let j = 0; j < 3; j++)
              p.box(x + 5 + j, 18, 7 - j * 2, 6 - j * 2, grey);
          }
          masonry(p, 29, 14, 5, 25, reed);
          p.box(1, 11, 34, 9, ink);
          p.box(2, 12, 32, 7, reed);
          p.box(2, 13, 32, 3, blue);
          p.box(3, 13, 29, 2, glaze);
          p.box(6, 13, 8, 1, cyan);
          p.box(3, 37, 30, 2, blue);
          p.box(5, 37, 23, 1, cyan);
          break;
        }
        case sites.fortress: {
          masonry(p, 5, 20, 26, 19);
          masonry(p, 11, 10, 14, 27);
          for (const x of [3, 24]) {
            masonry(p, x, 16, 9, 23);
            p.box(x - 1, 15, 11, 5, slate);
            for (let j = 0; j < 3; j++) p.box(x + j * 3 - 1, 13, 2, 5, quartz);
            gate(p, x + 2, 22, 4, 6, lamp);
          }
          gate(p, 13, 25, 10, 14, mud);
          p.box(15, 33, 6, 1, reed);
          for (const x of [11, 16, 21]) p.box(x, 7, 3, 5, quartz);
          p.box(16, 1, 1, 9, ink);
          p.box(17, 1, 8, 4, red);
          p.box(18, 2, 2, 2, gold);
          break;
        }
        case sites.press: {
          masonry(p, 5, 19, 26, 20, reed);
          pitched(p, 11, 11, 14, 9, pine);
          gate(p, 8, 26, 7, 13, mud);
          p.box(16, 23, 17, 12, ink);
          p.box(17, 24, 7, 9, ice);
          p.box(25, 24, 7, 9, quartz);
          for (const y of [26, 28, 30]) {
            p.box(18, y, 5, 1, slate);
            p.box(26, y, 4, 1, slate);
          }
          p.box(19, 34, 11, 1, brass);
          break;
        }
        case sites.observatory: {
          p.oval(16, 23, 13, 14, ink);
          p.oval(16, 23, 12, 13, blue);
          p.oval(13, 18, 6, 7, glaze);
          p.box(13, 9, 6, 15, ink);
          p.box(12, 11, 1, 13, cyan);
          p.box(20, 12, 1, 12, quartz);
          for (let j = 0; j < 13; j++) {
            p.box(15 + j, 16 - j, 5, 6, ink);
            p.box(16 + j, 17 - j, 3, 4, brass);
            p.dot(16 + j, 17 - j, ice);
          }
          p.box(26, 3, 5, 6, ink);
          p.box(27, 4, 3, 4, cyan);
          masonry(p, 3, 23, 28, 16, quartz);
          for (const x of [6, 14, 22]) gate(p, x, 28, 5, 9, lamp);
          break;
        }
        case sites.hoist: {
          stack(p, 25, 5, 6, 32, red);
          for (const x of [8, 18]) {
            p.box(x, 8, 3, 30, ink);
            p.box(x + 1, 9, 1, 28, brass);
          }
          for (const y of [12, 19, 26]) {
            p.line(9, y, 19, y + 7, slate);
            p.line(19, y, 9, y + 7, ink);
          }
          p.oval(14, 10, 7, 7, ink);
          p.oval(14, 10, 5, 5, wood);
          p.oval(14, 10, 4, 4, slate);
          p.box(9, 9, 11, 2, gold);
          p.box(13, 5, 2, 11, reed);
          p.box(3, 15, 6, 2, ink);
          masonry(p, 4, 29, 24, 10, brick);
          gate(p, 9, 31, 11, 8, ink);
          break;
        }
        case sites.workshop: {
          masonry(p, 4, 19, 28, 20, slate);
          pitched(p, 11, 11, 14, 8, blue);
          stack(p, 6, 6, 4, 15, quartz);
          for (const x of [6, 23]) gate(p, x, 25, 6, 10, lamp);
          p.box(12, 19, 11, 17, ink);
          for (let j = 0; j < 6; j++) {
            p.box(17 - Math.floor(j / 2), 21 + j, 5, 1, gold);
            p.box(16 - Math.floor(j / 2), 27 + j, 4, 1, reed);
          }
          break;
        }
        case sites.silo: {
          for (const [x, y] of [
            [5, 14],
            [21, 15],
            [13, 7],
          ]) {
            masonry(p, x, y, 10, 39 - y, ice);
            p.box(x + 1, y + 3, 8, 4, brass);
            p.box(x + 1, y + 4, 6, 1, gold);
            pitched(p, x + 3, y - 4, 4, 4, brick);
            for (let j = y + 10; j < 37; j += 3) p.box(x + 5, j, 3, 1, slate);
          }
          break;
        }
        case sites.airlift: {
          masonry(p, 4, 25, 28, 14);
          p.box(2, 23, 32, 4, slate);
          p.box(3, 23, 30, 1, ice);
          for (const x of [6, 23]) gate(p, x, 29, 6, 7, lamp);
          p.box(16, 28, 3, 8, red);
          p.box(13, 31, 9, 3, red);
          helicopter(p, frame);
          break;
        }
        case sites.radar: {
          masonry(p, 8, 29, 20, 10);
          p.box(16, 16, 5, 14, slate);
          p.box(17, 18, 2, 12, quartz);
          p.oval(16, 16, 12, 9, ink);
          p.oval(16, 16, 11, 8, quartz);
          p.oval(14, 13, 10, 7, ice);
          p.oval(14, 13, 8, 5, grey);
          p.line(11, 4, 17, 15, ink);
          p.line(12, 4, 23, 10, slate);
          p.line(10, 4, 6, 15, slate);
          p.box(9, 2, 4, 4, frame < 4 ? red : brick);
          p.box(10, 31, 12, 3, lamp);
          break;
        }
        case sites.lab: {
          lightTower(p, 3, 17, 15, 22, lit, cyan);
          lightTower(p, 16, 7, 15, 32, lit, cyan);
          p.box(9, 20, 16, 14, ink);
          p.box(11, 22, 12, 10, pine);
          p.box(14, 24, 6, 6, glaze);
          for (let k = 0; k < 4; k++) {
            p.box(12 + k * 3, 19, 1, 4, gold);
            p.box(12 + k * 3, 31, 1, 4, gold);
          }
          break;
        }
        case sites.exchange: {
          lightTower(p, 6, 4, 16, 35, lit, gold);
          lightTower(p, 19, 13, 11, 26, lit, quartz);
          p.box(2, 20, 32, 13, ink);
          for (let j = 0; j < 8; j++) {
            const h = [4, 7, 3, 2, 6, 4, 7, 9][j];
            p.box(6 + j * 3, 31 - h, 2, h, [2, 3, 5].includes(j) ? red : cyan);
          }
          break;
        }
        case sites.wind: {
          p.oval(17, 37, 16, 3, pine);
          p.oval(15, 36, 13, 2, green);
          rotor(p, 26, 22, 8, frame + 2);
          rotor(p, 13, 14, 11, frame);
          break;
        }
        case sites.robotics: {
          lightTower(p, 9, 4, 18, 33, lit, "#bf90f6");
          masonry(p, 3, 25, 29, 14, ice);
          p.box(6, 27, 23, 8, ink);
          for (const x of [9, 22]) {
            p.box(x, 29, 4, 3, cyan);
            p.dot(x, 29, ice);
          }
          for (const dir of [-1, 1]) {
            const x = dir === -1 ? 4 : 31,
              y = 15 + Math.round(3 * Math.sin((frame * Math.PI) / 4));
            p.box(x - 2, y, 4, 27 - y, slate);
            p.oval(x, y, 3, 3, ink);
            p.oval(x, y, 2, 2, gold);
            p.line(x, y, x + 6 * dir * -1, y - 7, quartz);
            p.box(x - 1 - 6 * dir, y - 8, 3, 3, glaze);
          }
          break;
        }
      }
    },
  );
}
export function scaffold(
  ctx: Context,
  site: Project,
  x: number,
  y: number,
  z: number,
  time: number,
  season: number,
) {
  const { steps } = projects[site.id],
    fraction = site.work / steps;
  const scale = Math.min(4, z / 8),
    base = y + 4 * scale;
  const stage = bitmap(
    "site/" + site.id + "/" + site.work + "/" + (site.id === 1 ? season : 0),
    36,
    42,
    (p) => {
      const picture = landmark(projectStart + site.id, false, season);
      const h = 5 + Math.floor(33 * fraction);
      p.c.drawImage(picture, 0, 42 - h, 36, h, 0, 42 - h, 36, h);
      const top = 42 - h - 3;
      for (const a of [4, 28]) {
        p.box(a, top, 3, 40 - top, mud);
        p.box(a, top, 1, 40 - top, reed);
        for (let b = top; b < 38; b += 6) p.box(a - 1, b, 5, 1, ink);
      }
      for (const j of [top, top + 7])
        if (j < 39) {
          p.box(1, j, 33, 3, ink);
          p.box(2, j, 31, 1, wood);
        }
      p.line(6, top, 28, 39, wood);
      p.line(5, 39, 29, top, mud);
      p.box(11, 37, 12, 3, slate);
      p.box(9, 34, 8, 3, quartz);
    },
  );
  stamp(ctx, stage, x, base, scale);
  if (z < 4) return;
  const t = Math.floor(x),
    b = Math.floor(base - 45 * scale);
  ctx.fillStyle = ink;
  ctx.fillRect(t - 16, b, 32, 6);
  ctx.fillStyle = gold;
  ctx.fillRect(t - 15, b + 1, Math.max(1, Math.floor(30 * fraction)), 4);
  ctx.fillStyle = ice;
  ctx.fillRect(t - 15 + (Math.floor(time / 2) % 29), b + 1, 1, 4);
}
