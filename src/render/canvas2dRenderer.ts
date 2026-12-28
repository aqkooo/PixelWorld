import { Chunk, ChunkStore } from "../sim/world/world";
import { pixels, regions } from "./surface";
import { Camera } from "./camera";
export interface WorldRenderer {
  start(time: number): void;
  tile(
    a: Chunk,
    x: number,
    y: number,
    w: number,
    h: number,
    layer: number,
  ): void;
}
export class CanvasRenderer implements WorldRenderer {
  cache = new WeakMap<Chunk, { layer: number; c: OffscreenCanvas }>();
  constructor(public ctx: OffscreenCanvasRenderingContext2D) {}
  start() {
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.fillStyle = "#0b253a";
    this.ctx.fillRect(0, 0, this.ctx.canvas.width, this.ctx.canvas.height);
  }
  tile(a: Chunk, x: number, y: number, w: number, h: number, layer: number) {
    let entry = this.cache.get(a);
    if (!entry || entry.layer !== layer || a.dirtyRender) {
      const c = entry?.c ?? new OffscreenCanvas(256, 256);
      for (const rect of regions(a, !entry || entry.layer !== layer))
        c.getContext("2d")!.putImageData(
          new ImageData(pixels(a, layer, rect), rect.width),
          rect.x,
          rect.y,
        );
      entry = { c, layer };
      this.cache.set(a, entry);
      a.rendered();
    }
    this.ctx.drawImage(entry.c, 0, 0, a.width, a.height, x, y, w, h);
  }
}
export function terrain(
  r: WorldRenderer,
  w: ChunkStore,
  c: Camera,
  time: number,
  layer: number,
) {
  r.start(time);
  const draw = (a: Chunk, stride: number) => {
    const q = c.worldToScreen(a.x, a.y),
      end = c.worldToScreen(
        Math.min(w.c.width, a.x + a.width * stride),
        Math.min(w.c.height, a.y + a.height * stride),
      );
    r.tile(
      a,
      Math.round(q.x),
      Math.round(q.y),
      Math.round(end.x) - Math.round(q.x),
      Math.round(end.y) - Math.round(q.y),
      layer,
    );
  };
  const [l, h] = c.bounds();
  let stride = 1;
  while (
    c.z * stride < 0.78 ||
    (c.w * c.h) / (c.z * c.z * stride * stride) > 256 * 256 * 30
  )
    stride *= 2;
  // The overview only shows where the detailed ground is not ready yet.
  let ready = stride === 1 || stride < w.step;
  const size = stride * 256;
  for (let y = Math.max(0, Math.floor(l.y / size)); ready && y * size <= Math.min(w.c.height - 1, h.y); y++)
    for (let x = Math.max(0, Math.floor(l.x / size)); ready && x * size <= Math.min(w.c.width - 1, h.x); x++)
      ready = stride > 1 ? w.lod.has(w.lodKey(x * size, y * size, stride)) : w.chunks.has(y * 40 + x);
  if (!ready) draw(w.overview, w.step);
  if (stride >= w.step && stride > 1) return;
  if (stride > 1) {
    let count = 1;
    for (
      let y = Math.max(0, Math.floor(l.y / size) * size);
      y < Math.min(w.c.height, h.y);
      y += size
    )
      for (
        let x = Math.max(0, Math.floor(l.x / size) * size);
        x < Math.min(w.c.width, h.x);
        x += size
      ) {
        if (!w.lod.has(w.lodKey(x, y, stride)) && count-- <= 0) continue;
        draw(w.detail(x, y, stride), stride);
      }
    return;
  }
  let budget = 1;
  for (
    let y = Math.max(0, l.y >> 8);
    y <= Math.min((w.c.height - 1) >> 8, h.y >> 8);
    y++
  )
    for (
      let x = Math.max(0, l.x >> 8);
      x <= Math.min((w.c.width - 1) >> 8, h.x >> 8);
      x++
    ) {
      const a = w.chunks.get(y * 40 + x);
      if (!a && budget-- <= 0) continue;
      draw(w.getOrCreateChunk(x, y), 1);
    }
}
