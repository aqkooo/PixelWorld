import type { Camera } from "./camera";
import { bitmap, type Pen, type Context } from "./pixel";

// Cartographic ornaments live outside the playable area. No opaque letterbox
// extends onto the islands, including on tall phone screens.
function rose(p: Pen) {
  const x = 28,
    y = 29;
  p.oval(x, y, 19, 19, "#45657b");
  p.oval(x, y, 18, 18, "#0e293e");
  p.oval(x, y, 13, 13, "#426075");
  p.oval(x, y, 12, 12, "#15334a");
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) {
      p.line(x, y, x + sx * 14, y + sy * 14, "#8a9b96");
      for (let j = 0; j < 22; j++) {
        const r = Math.floor(5 * (1 - j / 22));
        const c =
          sy < 0
            ? sx < 0
              ? "#ffde8a"
              : "#cb8f50"
            : sx < 0
              ? "#aac1c0"
              : "#71919d";
        p.line(x, y + sy * j, x + sx * r, y + sy * j, c);
        p.line(
          x + sx * j,
          y,
          x + sx * j,
          y + sy * r,
          sy < 0 ? "#b4d0cb" : "#779ca6",
        );
      }
    }
  p.oval(x, y, 4, 4, "#234059");
  p.oval(x, y, 2, 2, "#fbd480");
  p.rows(26, 0, { a: "#ffe4ae" }, [
    "a   a",
    "aa  a",
    "a a a",
    "a  aa",
    "a   a",
  ]);
}
export function atlasFrame(ctx: Context, c: Camera, grid: boolean) {
  const { w, h, z } = c;
  const o = c.worldToScreen(0, 0);
  const x = Math.round(o.x),
    y = Math.round(o.y),
    width = Math.round(o.x + c.c.width * z) - x,
    height = Math.round(o.y + c.c.height * z) - y;
  const right = x + width,
    bottom = y + height,
    earth = c.c.template === 6;
  if (x > 0 || y > 0 || right < w || bottom < h) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.rect(x, y, width, height);
    ctx.clip("evenodd");
    ctx.fillStyle = "#0b2236";
    ctx.fillRect(0, 0, w, h);
    const tick = Math.min(84, Math.max(36, Math.floor(Math.min(w, h) / 9)));
    ctx.fillStyle = "#173349";
    for (let i = (w % tick) >> 1; i < w; i += tick) ctx.fillRect(i, 0, 1, h);
    for (let j = (h % tick) >> 1; j < h; j += tick) ctx.fillRect(0, j, w, 1);
    ctx.fillStyle = "#365268";
    for (let i = (w % tick) >> 1; i < w; i += tick)
      for (let j = (h % tick) >> 1; j < h; j += tick) {
        ctx.fillRect(i - 2, j, 5, 1);
        ctx.fillRect(i, j - 2, 1, 5);
      }
    ctx.strokeStyle = "#1d4156";
    ctx.lineWidth = 12;
    ctx.strokeRect(x, y, width, height);
    ctx.strokeStyle = "#75919b";
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, width, height);
    ctx.fillStyle = "#9cb1b2";
    for (let a = x + width / 24; a < right; a += width / 24) {
      ctx.fillRect(Math.round(a), y - 4, 1, 4);
      ctx.fillRect(Math.round(a), bottom, 1, 4);
    }
    for (let a = y + height / 12; a < bottom; a += height / 12) {
      ctx.fillRect(x - 4, Math.round(a), 4, 1);
      ctx.fillRect(right, Math.round(a), 4, 1);
    }
    ctx.fillStyle = "#e8c181";
    for (const u of [x - 5, right - 3])
      for (const v of [y - 5, bottom - 3]) ctx.fillRect(u, v, 8, 8);
    const space = h - bottom,
      free = w - right;
    const left =
      free >= 76 ? right + Math.floor((free - 56) / 2) : Math.floor(w / 2) - 28;
    const top =
      free >= 76
        ? Math.round(h / 2) - 28
        : bottom + Math.max(14, Math.floor((space - 206) / 2));
    if ((free >= 76 || space > 251) && h > 380)
      ctx.drawImage(bitmap("navRose", 56, 56, rose), left, top);
    ctx.restore();
  }
  if (!grid) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();
  const earthStep =
    [0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 45, 90].find(
      (a) => (a * width) / 360 >= 95,
    ) ?? 90;
  const unit = earth ? earthStep : 2 ** Math.ceil(Math.log2(104 / z));
  const dx = earth ? (unit * width) / 360 : unit * z,
    dy = earth ? (unit * height) / 180 : unit * z;
  ctx.strokeStyle = "#fcf7d28a";
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 5]);
  ctx.font = "bold 11px monospace";
  ctx.fillStyle = "#fff6da";
  ctx.textAlign = "center";
  ctx.shadowColor = "#102236";
  ctx.shadowBlur = 3;
  for (
    let i = Math.max(0, Math.ceil(-x / dx));
    x + i * dx < Math.min(w, right);
    i++
  ) {
    const u = Math.round(x + i * dx) + 0.5;
    ctx.beginPath();
    ctx.moveTo(u, y);
    ctx.lineTo(u, bottom);
    ctx.stroke();
    const lon = Math.round((i * unit - 180) * 100) / 100;
    ctx.fillText(
      earth
        ? Math.abs(lon) + "°" + (lon < 0 ? "W" : lon > 0 ? "E" : "")
        : String(i * unit),
      u,
      Math.max(c.w > 720 ? 101 : 221, y + 17),
    );
  }
  ctx.textAlign = "left";
  for (
    let i = Math.max(0, Math.ceil(-y / dy));
    y + i * dy < Math.min(h, bottom);
    i++
  ) {
    const v = Math.round(y + i * dy) + 0.5;
    ctx.beginPath();
    ctx.moveTo(x, v);
    ctx.lineTo(right, v);
    ctx.stroke();
    const lat = Math.round((90 - i * unit) * 100) / 100;
    ctx.fillText(
      earth
        ? Math.abs(lat) + "°" + (lat < 0 ? "S" : lat > 0 ? "N" : "")
        : String(i * unit),
      Math.max(x + 10, 12),
      v - 4,
    );
  }
  ctx.restore();
}
