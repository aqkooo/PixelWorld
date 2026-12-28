// All pictures are small, original pixel drawings. We paint one atlas entry
// for each combination of species, season, growth and architecture in view.
export type Context = OffscreenCanvasRenderingContext2D;
const cache = new Map<string, OffscreenCanvas>();
export class Pen {
  constructor(public c: Context) {}
  box(x: number, y: number, w: number, h: number, color: string) {
    if (w <= 0 || h <= 0) return;
    this.c.fillStyle = color;
    this.c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  dot(x: number, y: number, color: string) {
    this.box(x, y, 1, 1, color);
  }
  oval(x: number, y: number, w: number, h: number, color: string) {
    for (let i = -h; i <= h; i++) {
      const dx = Math.floor((w + 0.45) * Math.sqrt(1 - (i / (h + 0.45)) ** 2));
      this.box(x - dx, y + i, dx * 2 + 1, 1, color);
    }
  }
  line(x: number, y: number, u: number, v: number, color: string) {
    const steps = Math.max(1, Math.abs(u - x), Math.abs(v - y));
    for (let i = 0; i <= steps; i++)
      this.dot(x + (i * (u - x)) / steps, y + (i * (v - y)) / steps, color);
  }
  rows(x: number, y: number, colors: Record<string, string>, rows: string[]) {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        const tone = colors[row[i]];
        if (tone) this.dot(x + i, y + j, tone);
      }
    });
  }
}
export function bitmap(
  id: string,
  w: number,
  h: number,
  paint: (p: Pen) => void,
) {
  let canvas = cache.get(id);
  if (canvas) return canvas;
  canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  paint(new Pen(ctx));
  if (cache.size >= 2400) cache.delete(cache.keys().next().value!);
  cache.set(id, canvas);
  return canvas;
}
export function stamp(
  ctx: Context,
  canvas: OffscreenCanvas,
  x: number,
  y: number,
  scale = 1,
) {
  const width = Math.round(canvas.width * scale),
    height = Math.round(canvas.height * scale);
  if (width < 1 || height < 1) return;
  ctx.drawImage(
    canvas,
    Math.round(x - width * 0.5),
    Math.round(y) - height,
    width,
    height,
  );
}
