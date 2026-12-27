import type { Game } from "../sim/game";
import type { Camera } from "./camera";
export function drawHazards(
  ctx: OffscreenCanvasRenderingContext2D,
  g: Game,
  c: Camera,
) {
  if (!g.hazards.length) return;
  ctx.save();
  const tau = Math.PI * 2;
  for (const h of g.hazards) {
    const { x, y } = c.worldToScreen(h.x + 0.5, h.y + 0.5),
      r = Math.max(9, c.z * h.r),
      t = g.tick - h.hit,
      progress = (g.tick - h.start) / (h.hit - h.start),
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
        if (hole) {
          circle(r * 0.36, "#ae59ff77");
          circle(r * 0.29, "#090618");
          circle(r * 0.3);
        }
      } else {
        const altitude = (1 - progress) * Math.min(480, c.h * 0.56);
        ctx.save();
        ctx.translate(h.id === 1 ? 0 : -altitude * 0.68, -altitude);
        if (h.id !== 1) ctx.rotate(-0.6);
        for (let i = 1; i < 15; i++) {
          ctx.fillStyle = i < 4 ? "#ffb52d" : "#e7d9c277";
          ctx.fillRect(Math.sin(i + g.tick) * 2 - 2, -4 * i, 4, 4);
        }
        if (h.id === 0) {
          ctx.fillStyle = "#ff6546";
          ctx.fillRect(-6, -9, 12, 5);
          ctx.fillStyle = "#fff";
          ctx.fillRect(-3, -9, 6, 14);
          ctx.fillStyle = "#ff6546";
          ctx.fillRect(-2, 5, 4, 4);
        } else {
          circle(h.id === 2 ? 11 : 7, h.id >= 4 ? "#ff883f" : "#182034");
          circle(7);
        }
        ctx.restore();
      }
      ctx.fillStyle = "#111b2bee";
      ctx.fillRect(-16, -r - 20, 32, 17);
      ctx.fillStyle = color;
      ctx.textAlign = "center";
      ctx.font = "bold 12px monospace";
      ctx.fillText((-t / 10).toFixed(1), 0, -r - 7);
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
      if (h.id === 2) {
        ctx.fillStyle = "#ffc66d99";
        ctx.fillRect(-d * 0.09, -d * 0.58, d * 0.18, d * 0.59);
        ctx.translate(0, -d * 0.57);
        ctx.scale(1, 0.44);
        circle(d * 0.54, "#ffb45bbb");
      }
    }
    ctx.restore();
  }
  ctx.restore();
}
