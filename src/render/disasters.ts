import { hash } from "../sim/math/rng";
import { clamp } from "../sim/world/world";
import { overTown } from "./labels";
import { groupsOf, type Hazard } from "../sim/registry/disasters";
import { bitmap, type Context, Pen } from "./pixel";
import type { Game } from "../sim/game";
import type { Camera } from "./camera";
function plume(frame: number, atomic: boolean) {
  const u = frame / 22;
  return bitmap("plume" + frame + "." + Number(atomic), 112, 102, (p) => {
    const top = 89 - Math.round((atomic ? 65 : 39) * (1 - (1 - u) ** 3));
    const colors =
      u < 0.27
        ? ["#ba461e", "#f57f19", "#ffb720", "#fffa74", "#ffffdf"]
        : u < 0.56
          ? ["#723742", "#d05126", "#ef7625", "#ffb41d", "#fff4a6"]
          : ["#44394f", "#65525c", "#a86a57", "#ed8c35", "#ffdc83"];
    function cloud(x: number, y: number, r: number, shade = 0) {
      const color = (level: number) => colors[Math.max(0, level - shade)];
      p.oval(x, y, r, Math.ceil(r * 0.74), color(0));
      p.oval(x, y - 1, r - 1, Math.ceil(r * 0.69), color(1));
      p.oval(x - 1, y - 2, Math.round(r * 0.76), Math.ceil(r * 0.52), color(2));
      p.oval(x - 2, y - 3, Math.round(r * 0.53), Math.ceil(r * 0.41), color(3));
      p.oval(x - 2, y - 4, Math.round(r * 0.29), Math.ceil(r * 0.24), color(4));
    }
    for (let i = 0; i < 26; i++) {
      const a = i * 0.91,
        rad = 43 * Math.min(1, u * 3.3);
      cloud(
        Math.round(56 + Math.cos(a) * rad),
        Math.round(89 + Math.sin(a) * 6),
        3 + (i % 6),
        1,
      );
    }
    const column = atomic ? 10 : 7;
    for (let i = 0; i < column; i++) {
      const y = Math.round(89 + ((top - 89) * i) / column),
        d = hash(171, i, 5);
      cloud(
        56 + (d % 7) - 3,
        y,
        6 + Math.floor((1 - u) * 8) + ((d >> 4) & 3),
        u > 0.6 ? 1 : 0,
      );
    }
    if (atomic && u > 0.17) {
      const y = top + Math.round((89 - top) * 0.38);
      for (let i = 0; i < 21; i++)
        p.oval(
          Math.round(56 + Math.sin(i * 0.3) * 23),
          Math.round(y + Math.cos(i * 0.3) * 3),
          4,
          2,
          colors[(i % 3) + 1],
        );
    }
    const size = (atomic ? 36 : 23) * Math.min(1, 0.18 + u * 2.25);
    for (let i = 0; i < 29; i++) {
      const a = i * 2.4,
        rand = hash(i, 9, 2);
      const x = Math.round(
        56 + Math.cos(a) * size * (((rand % 28) + 70) / 100),
      );
      const y = Math.round(top + Math.sin(a) * size * 0.24 - (i % 4));
      cloud(
        x,
        y,
        Math.floor((8 + (rand % 10)) * (0.35 + 0.65 * Math.min(1, u * 3))),
        i % 5 === 0 ? 1 : 0,
      );
    }
    cloud(
      54,
      top - 3,
      Math.round(8 + Math.min(1, u * 3) * 11),
      u > 0.68 ? 1 : 0,
    );
  });
}
function singularity(ctx: Context, r: number, t: number, growth: number) {
  const p = new Pen(ctx);
  const radius = Math.min(218, r * Math.max(0.2, growth));
  ctx.save();
  ctx.rotate(-0.23);
  const corona = ctx.createRadialGradient(0, 0, radius * 0.22, 0, 0, radius);
  corona.addColorStop(0, "#fff6d4");
  corona.addColorStop(0.08, "#f376ab");
  corona.addColorStop(0.28, "#8e4be9bd");
  corona.addColorStop(1, "#31228300");
  ctx.fillStyle = corona;
  ctx.fillRect(-radius, -radius, 2 * radius, 2 * radius);
  for (let half = -1; half <= 1; half += 2) {
    if (half === 1) {
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.36, 0, Math.PI * 2);
      ctx.fillStyle = "#060313";
      ctx.fill();
      ctx.lineWidth = Math.max(1, radius * 0.026);
      ctx.strokeStyle = "#fff0ba";
      ctx.stroke();
    }
    const s = Math.max(1, radius / 64);
    for (let j = 0; j < 210; j++) {
      const k = (j % 41) / 41;
      const a = j * 2.4 + t * (0.18 + k * 0.2),
        d = radius * (0.45 + k * 0.65);
      if (half * Math.sin(a) < 0) continue;
      const x = Math.cos(a) * d,
        y = Math.sin(a) * d * (half === 1 ? 0.23 : 0.39);
      const color =
        k < 0.22
          ? "#fffadd"
          : k < 0.45
            ? "#ffac53"
            : k < 0.72
              ? "#ec669a"
              : "#8387ecb5";
      p.box(x, y, s * (k < 0.6 ? 5 : 3), s * 1.55, color);
    }
  }
  ctx.restore();
}
function inbound(
  ctx: Context,
  id: number,
  t: number,
  progress: number,
  alt: number,
) {
  const p = new Pen(ctx);
  ctx.save();
  ctx.translate(id === 1 || id === 2 ? 0 : -alt * 0.68, -alt);
  if (id !== 1 && id !== 2) ctx.rotate(-0.6);
  const meteor = id === 4 || id === 5;
  if (id === 0 || meteor) {
    for (let i = 21; i >= 1; i--) {
      const s = i / 21;
      const x = Math.round(Math.sin(i * 4 + t) * 3 * s),
        y = -i * 4;
      const w = Math.round((meteor ? 8 : 5) * (1 - s) + 1);
      p.box(
        x - w,
        y,
        w * 2,
        5,
        s > 0.62 ? "#9a828577" : s > 0.31 ? "#ed562a" : "#ffbc33",
      );
      if (i < 8) p.box(x - 2, y, 5, 5, "#ffffbf");
      if (i % 3 === 0) p.dot(x - w * 2, y, "#f9d564");
    }
  }
  if (meteor) {
    p.oval(0, 0, 10, 10, "#ff8f26");
    p.oval(0, 1, 8, 8, "#fff0a4");
    p.oval(0, 1, 7, 6, "#733329");
    p.oval(-2, -1, 4, 4, "#da5d25");
    p.box(3, -2, 3, 3, "#311e31");
    p.box(-4, 3, 2, 2, "#f9bc51");
  } else if (id === 0) {
    p.box(-4, -13, 9, 22, "#602e41");
    p.box(-3, -13, 7, 21, "#faedd7");
    p.box(1, -12, 3, 19, "#9fbdc7");
    p.box(-4, -11, 9, 4, "#e94735");
    p.box(-2, 1, 5, 2, "#394759");
    for (let j = 0; j < 6; j++) {
      p.box(-4 + j * 0.63, 7 + j, 9 - j * 1.31, 1, "#eb513a");
      p.box(-8 + j, -14 + j, 17 - j * 2, 1, "#c95243");
    }
  } else {
    ctx.rotate(Math.sin(progress * 6) * 0.27);
    const r = id === 2 ? 11 : 8;
    p.box(-r + 2, -r - 7, 2 * r - 4, 5, "#375271");
    p.oval(0, 1, r, r + 2, "#16213a");
    p.oval(-1, 0, r - 2, r, "#445070");
    p.box(-r + 1, 1, r * 2 - 1, 3, id === 2 ? "#ffbc35" : "#e0623c");
    p.box(-r + 3, -5, 3, 4, "#a4c8e6");
  }
  ctx.restore();
}
export function drawHazards(
  ctx: OffscreenCanvasRenderingContext2D,
  g: Game,
  c: Camera,
  time = g.tick,
  motion = true,
  timers = true,
  english = false,
) {
  if (!g.hazards.length) return;
  ctx.save();
  const tau = Math.PI * 2;
  for (const h of g.hazards) {
    const { x, y } = c.worldToScreen(h.x + 0.5, h.y + 0.5),
      r = Math.max(9, c.z * h.r),
      t = time - h.hit,
      progress = (time - h.start) / (h.hit - h.start),
      help = h.id >= 6,
      hole = h.id === 3;
    const color = help
      ? "#51ffcc"
      : hole
        ? "#d6a1ff"
        : h.id === 2
          ? "#ff8052"
          : "#ffdf74";
    ctx.save();
    ctx.translate(x, y);
    const circle = (radius: number, fill?: string) => {
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, tau);
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      } else ctx.stroke();
    };
    ctx.lineWidth = 2;
    ctx.strokeStyle = color;
    if (t < 0) {
      ctx.setLineDash([6, 5]);
      circle(r);
      if (hole) {
        ctx.save();
        ctx.setLineDash([2, 7]);
        ctx.strokeStyle = "#f5caffb0";
        circle(2 * r);
        ctx.restore();
      }
      ctx.setLineDash([]);
      if (help || hole) {
        for (let i = 0; i < 22; i++) {
          const a = i * 2.4 + progress * 5,
            k = (i * 0.38 + progress) % 1,
            d = r * (hole ? 2 * (1 - k) : k);
          const u = d * Math.cos(a),
            v = d * Math.sin(a);
          ctx.fillStyle = i % 2 ? color : "#fff";
          ctx.fillRect(u - 3, v - 1, 6, 2);
          if (help) ctx.fillRect(u - 1, v - 3, 2, 6);
        }
        if (hole)
          singularity(ctx, r, motion ? time : 0, 0.36 + progress * 0.64);
      } else {
        const altitude =
          (1 - progress) * Math.min(480, c.h * 0.56, Math.max(65, y - 64));
        inbound(ctx, h.id, motion ? time : 0, progress, altitude);
      }
    } else if (!help) {
      ctx.globalAlpha = Math.min(1, (h.end - g.tick) / 15);
      const d = (r * Math.max(0, h.ring)) / h.r;
      circle(d, color + "44");
      circle(d);
      for (let j = 0; j < 34; j++) {
        const a = j * 2.4,
          k = d * (0.55 + (j % 5) * 0.12);
        ctx.fillStyle = j % 3 ? color : "#fff";
        ctx.fillRect(Math.cos(a) * k, Math.sin(a) * k - t * 0.65, 3, 3);
      }
      if (hole) singularity(ctx, r, motion ? time : 0, 1 - t / 28);
      else {
        ctx.imageSmoothingEnabled = false;
        const giant = h.id === 2;
        const size = Math.min(
          c.h * 0.65,
          giant ? 450 : 245,
          Math.max(giant ? 77 : 34, r * (giant ? 1.03 : 1.63)),
        );
        if (t < 5 && motion) {
          const hot = ctx.createRadialGradient(0, 0, 0, 0, 0, 1.2 * size);
          hot.addColorStop(0, "#fffedda0");
          hot.addColorStop(0.4, "#ffd76b85");
          hot.addColorStop(1, "#f9861c00");
          ctx.fillStyle = hot;
          ctx.fillRect(-size * 1.2, -size * 1.2, size * 2.4, size * 2.4);
        }
        const cloud = plume(Math.min(22, Math.floor(t)), giant);
        ctx.drawImage(
          cloud,
          Math.round(-size * 0.55),
          Math.round(-size * 0.89),
          Math.round(size * 1.1),
          Math.round(size),
        );
      }
    }
    ctx.restore();
  }
  if (timers) countdowns(ctx, c, g.hazards, time, english);
  ctx.restore();
}

function countdowns(
  ctx: Context,
  c: Camera,
  hazards: Hazard[],
  time: number,
  english: boolean,
) {
  const short = c.h < 590,
    small = c.w < 720;
  const top = short ? 78 : small ? 225 : 106;
  const bottom = Math.max(top + 24, c.h - (short ? 130 : small ? 198 : 220));
  const used: { x: number; y: number; w: number }[] = [];
  const countdowns = groupsOf(hazards)
    .map((group) => group.filter((h) => h.hit > time))
    .filter((group) => group.length)
    .sort((a, b) => a[0].hit - b[0].hit);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = 'bold 11px "Segoe UI", sans-serif';
  for (const group of countdowns) {
    const target = group.find((p) => {
      const q = c.worldToScreen(p.x + 0.5, p.y + 0.5),
        r = Math.max(9, p.r * c.z);
      return q.x >= -r && q.x <= c.w + r && q.y >= -r && q.y <= c.h + r;
    });
    if (!target) continue;
    const { x, y } = c.worldToScreen(target.x + 0.5, target.y + 0.5);
    const text =
      (target.id === 5 ? "×" + group.length + " · " : "") +
      Math.ceil(target.hit - time) +
      (english ? " ticks" : " такт.");
    const w = Math.ceil(ctx.measureText(text).width) + 16;
    const u = Math.round(clamp(x, 5 + w / 2, c.w - w / 2 - 5));
    const anchor = clamp(y - c.z * target.r - 24, top, bottom);
    const v = [0, 26, -26, 52, -52, 78, -78]
      .map((d) => Math.round(anchor + d))
      .find(
        (d) =>
          d >= top &&
          d <= bottom &&
          !used.some(
            (a) =>
              Math.abs(a.x - u) < (w + a.w) / 2 + 4 && Math.abs(d - a.y) < 25,
          ) &&
          !overTown(u - w / 2, d - 11, w, 22),
      );
    if (v === undefined) continue;
    used.push({ x: u, y: v, w });
    const color =
      target.id >= 6
        ? "#78ffd5"
        : target.id === 3
          ? "#e0adff"
          : target.id === 2
            ? "#ff956d"
            : "#ffdb77";
    ctx.fillStyle = "#111c2dfa";
    ctx.beginPath();
    ctx.roundRect(u - w / 2, v - 11, w, 22, 5);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.fillRect(
      Math.round(u - w / 2) + 4,
      v + 8,
      Math.ceil(((w - 8) * (target.hit - time)) / (target.hit - target.start)),
      2,
    );
    ctx.fillText(text, u, v - 1);
  }
}
