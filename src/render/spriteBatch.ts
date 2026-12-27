import { drawHazards } from "./disasters";
import { Game } from "../sim/game";
import { Camera } from "./camera";
import { clamp } from "../sim/world/world";
import { relations } from "../sim/registry/tools";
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
) {
  const { z, w, h } = c,
    { p, tick } = g;
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = false;
  const [lo, hi] = c.bounds();
  const rect = (x: number, y: number, a: number, b: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.ceil(a), Math.ceil(b));
  };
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
  if (layer === 8) {
    ctx.strokeStyle = "#ffe49d";
    ctx.setLineDash([4, 5]);
    for (const a of g.trips) {
      const b = g.towns[a.target],
        t = g.towns[a.source];
      if (!b) continue;
      const u = c.worldToScreen(t.x, t.y),
        v = c.worldToScreen(b.x, b.y);
      ctx.beginPath();
      ctx.moveTo(u.x, u.y);
      ctx.lineTo(v.x, v.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  if (z >= 5) {
    for (
      let y = Math.max(0, Math.floor(lo.y));
      y < Math.min(g.w.c.height, hi.y);
      y++
    )
      for (
        let x = Math.max(0, Math.floor(lo.x));
        x < Math.min(g.w.c.width, hi.x);
        x++
      ) {
        if ((x * 7 + y * 5) % 3 !== 0 || g.w.read(x, y) !== 5) continue;
        const q = c.worldToScreen(x, y);
        rect(q.x + z * 0.35, q.y, z * 0.3, z, "#714b33");
        rect(q.x - z * 0.2, q.y - z * 0.6, z * 1.4, z, "#165246");
        rect(q.x, q.y - z, z, 0.9 * z, "#37824c");
        rect(q.x + 0.2 * z, q.y - 1.3 * z, 0.5 * z, 0.6 * z, "#81ba54");
      }
  }
  const s = clamp(z / 3, 1, 7);
  for (const t of g.towns) {
    if (!t.pop) continue;
    const n = g.nations[t.nation],
      q = c.worldToScreen(t.x, t.y);
    if (layer === 3) {
      ctx.globalAlpha = 0.38;
      ctx.fillStyle = "#ff822b";
      ctx.beginPath();
      ctx.arc(q.x, q.y, Math.min(120, Math.sqrt(t.pop) * 4), 0, 7);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (z >= 2)
      for (const b of t.houses) {
        const { x, y } = c.worldToScreen(b.x, b.y);
        if (x < -80 || x > w + 80 || y < -80 || y > h + 80) continue;
        if (b.kind >= 11) {
          const k = b.kind - 11;
          const block = (
            i: number,
            j: number,
            u: number,
            v: number,
            color: string,
          ) => rect(x + i * s, y + j * s, u * s, v * s, color);
          const metal = "#43516b",
            white = "#e4e6db",
            lit = t.economy.power ? "#ffdc73" : "#506178";
          block(-5, 0, 11, 2, "#233646");
          if (k === 7) {
            block(-1, -4, 2, 5, metal);
            for (let i = -5; i < 5; i += 3)
              for (let j = -6; j < 0; j += 3) {
                block(i, j, 3, 3, "#8dd3eb");
                block(i, j, 2, 2, "#305caa");
              }
          } else if (k === 4) {
            block(-2, -8, 4, 8, white);
            block(-1, -11, 2, 3, "#e65844");
            block(-3, -3, 6, 3, "#ca5032");
            block(-1, -7, 2, 2, metal);
          } else if (k === 6) {
            block(0, -10, 1, 11, metal);
            block(-2, -6, 5, 1, white);
            block(-1, -11, 3, 2, tick % 12 < 6 ? "#ff5753" : white);
          } else {
            const h = k === 8 ? 12 : k === 3 ? 9 : 6;
            block(-5, -h, 10, h, metal);
            block(
              -4,
              -h,
              8,
              h,
              [
                "#af6c53",
                "#788391",
                "#c49657",
                "#a5c9cc",
                "#fff",
                "#7b7fba",
                "#fff",
                "#fff",
                "#2b5480",
              ][k],
            );
            block(-5, -h - 1, 10, 2, white);
            for (let i = -3; i <= 3; i += 3)
              for (let j = 2; j < h; j += 3)
                block(i, -j, 2, 1, k === 8 && t.economy.ai ? "#58fff4" : lit);
            if (k < 2) {
              block(2, -11, 2, 6, "#804640");
              block(2, -10, 2, 1, white);
              if (t.economy.smog > 4)
                block(
                  2 + (tick % 7) * 0.4,
                  -12 - (tick % 7),
                  2,
                  2,
                  "#cbd1ce99",
                );
            }
            if (k === 3) block(-6, -10, 12, 2, "#3f7491");
          }
          continue;
        }
        if (b.kind === 10 && g.nations[t.nation].knowledge >= 900) {
          rect(x - 3 * s, y - 10 * s, 7 * s, 12 * s, "#495b73");
          rect(x - 3 * s, y - 11 * s, 7 * s, s, "#d4dce0");
          for (let j = 2; j < 10; j += 3)
            for (let i = -2; i < 4; i += 3)
              rect(
                x + i * s,
                y - j * s,
                2 * s,
                s,
                t.economy.power ? "#ffe38a" : "#92a9bb",
              );
          continue;
        }
        if (!b.kind) {
          rect(x - 2 * s, y, 4 * s, 2 * s, "#693e31");
          rect(x - s, y - 3 * s, s * 2, s * 3, "#f94622");
          rect(x, y - (3 + (tick % 2)) * s, s, s * 3, "#ffdc66");
          continue;
        }
        if (b.kind === 2) {
          rect(x - 4 * s, y - 4 * s, 8 * s, 6 * s, "#915535");
          for (let i = -3; i < 4; i += 2)
            rect(x + i * s, y - 4 * s, s, s * 5, "#ffcf4d");
          continue;
        }
        rect(x - 4 * s, y - 4 * s, 8 * s, 6 * s, "#473942");
        rect(
          x - 3 * s,
          y - 4 * s,
          6 * s,
          5 * s,
          b.level === 3 ? "#ccc6ae" : "#f5d18d",
        );
        for (let j = 0; j < 4; j++)
          rect(
            x - (4 - j) * s,
            y - (4 + j) * s,
            (9 - j * 2) * s,
            s,
            t.culture === 0
              ? "#b04436"
              : t.culture === 1
                ? "#3f6884"
                : "#81508a",
          );
        rect(x - s, y - s, 2 * s, 3 * s, "#623e30");
        rect(x + 2 * s, y - 3 * s, s, s, "#fffb94");
        if (b.kind >= 5) rect(x, y - 9 * s, 3 * s, 2 * s, n.color);
      }
    if (z < 2 || layer === 1 || layer === 2) {
      rect(q.x - 3, q.y - 5, 7, 9, "#192337");
      rect(q.x - 2, q.y - 4, 5, 7, n.color);
      ctx.font = "bold 12px monospace";
      ctx.textAlign = "center";
      const label =
        (n.star ? "★ " : "") +
        t.name +
        " · " +
        t.pop +
        (layer === 2
          ? " " +
            (english ? ["Neutral", "Trade", "Alliance", "War"] : relations)[
              g.relation(g.towns[selected]?.nation ?? 0, t.nation)
            ]
          : "");
      const width = ctx.measureText(label).width + 12;
      rect(q.x - width / 2, q.y - 28, width, 19, "#102433e8");
      ctx.fillStyle = n.color;
      ctx.fillText(label, q.x, q.y - 14);
    }
  }
  const batches = new Map<string, Path2D>();
  const batch = (x: number, y: number, w: number, h: number, color: string) => {
    let path = batches.get(color);
    if (!path) {
      path = new Path2D();
      batches.set(color, path);
    }
    path.rect(Math.round(x), Math.round(y), Math.ceil(w), Math.ceil(h));
  };
  if (z >= 1.5)
    for (let i = 0; i < p.count; i++) {
      if (
        !p.hp[i] ||
        p.x[i] < lo.x ||
        p.x[i] > hi.x ||
        p.y[i] < lo.y ||
        p.y[i] > hi.y
      )
        continue;
      const { x, y } = c.worldToScreen(p.x[i] + 0.5, p.y[i] + 0.5),
        color = g.nations[g.towns[p.town[i]].nation].color;
      batch(x - s, y - s, 2 * s, 2 * s, "#202331");
      batch(x - s, y - 3 * s, 2 * s, 2 * s, p.sick[i] ? "#88b35d" : color);
      batch(x - s, y - 5 * s, s * 2, s * 2, "#ffcf95");
      batch(x - s, y - 6 * s, s * 2, s, "#543534");
      batch(x + (tick % 6 < 3 ? -s : 0), y, s, s, "#482e29");
      if (z > 6)
        batch(
          x + s,
          y - 3 * s,
          s,
          s * 2,
          ["#ffd96c", "#936336", "#c5cad3"][p.job[i] % 3],
        );
      if (p.stars.includes(i)) batch(x - s, y - 8 * s, 2 * s, s, "#ffff55");
    }
  for (const [color, path] of batches) {
    ctx.fillStyle = color;
    ctx.fill(path);
  }
  for (const a of [...g.animals, ...g.trips]) {
    const { x, y } = c.worldToScreen(a.x, a.y),
      boat =
        a.kind.includes("Флот") || a.kind === "Корабль" || a.kind === "Рыбаки";
    if ("mode" in a && a.mode) {
      if (a.mode === 3) {
        rect(x - 6 * s, y - s, 12 * s, 2 * s, "#f4f6ec");
        rect(x - s, y - 5 * s, 2 * s, 10 * s, "#ebf1ed");
        rect(x - 5 * s, y - 2 * s, s, 4 * s, "#eb5441");
      } else {
        rect(
          x - 4 * s,
          y - 2 * s,
          8 * s,
          4 * s,
          a.mode === 1 ? "#264b60" : "#ffbc4e",
        );
        rect(x + 2 * s, y - s, 2 * s, s, "#beeaea");
        for (const i of [-3, 2])
          rect(x + i * s, y + s, 2 * s, 2 * s, "#1e2734");
        if (a.mode === 1) rect(x - 10 * s, y - 2 * s, 5 * s, 4 * s, "#933e35");
      }
      continue;
    }
    rect(
      x - 2 * s,
      y,
      4 * s,
      2 * s,
      boat
        ? "#6c3827"
        : a.kind.includes("Армия")
          ? "#f34330"
          : a.kind === "Волк"
            ? "#384355"
            : a.kind === "Олень"
              ? "#ce8549"
              : "#fff8d2",
    );
    rect(x + s, y - 2 * s, s * 2, s * 2, boat ? "#fff5bd" : "#533c34");
    if ("source" in a && a.kind.includes("Армия")) {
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
    if (boat) rect(x - s, y - 5 * s, 2 * s, 5 * s, "#fefbf0");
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
  drawHazards(ctx, g, c);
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
      for (let i = 0; i < q.y; i += 6)
        rect(q.x + Math.sin(i) * 4, i, 4, 7, "white");
  }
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
