// Reproducible rendering load, opened with #perf. It draws the same frames of
// the same worlds every time, so two builds can be compared on one device.
import { Game } from "../sim/game";
import { demo } from "../sim/scenarios";
import { stress } from "../sim/stress";
import { Camera } from "../render/camera";
import { beginStep } from "../render/life";
import { defaultView } from "../render/atmosphere";
import { CanvasRenderer, terrain } from "../render/canvas2dRenderer";
import { GLRenderer } from "../render/webgl2Renderer";
import { sprites } from "../render/spriteBatch";

type Shot = [name: string, world: number, w: number, h: number, zoom: number, pan: number];
const shots: Shot[] = [
  ["телефон, посёлок", 0, 412, 820, 6.7, 0],
  ["телефон, вблизи", 0, 412, 820, 14, 0],
  ["телефон, долина", 0, 412, 820, 3.4, 0],
  ["телефон, движение", 0, 412, 820, 6.7, 3],
  ["телефон, весь мир", 0, 412, 820, 0, 0],
  ["телефон, 400 жителей", 1, 412, 820, 8, 0],
  ["компьютер, посёлок", 0, 1440, 900, 10, 0],
];
export async function perf(tell: (line: string) => void) {
  const valley = new Game({ width: 512, height: 512, seed: 192, template: 7 });
  demo(valley);
  let start = performance.now();
  for (let i = 0; i < 2500; i++) valley.step();
  tell("2500 шагов долины: " + (performance.now() - start).toFixed(0) + " мс");
  const crowd = stress();
  start = performance.now();
  for (let i = 0; i < 100; i++) crowd.step();
  tell("100 шагов, 20 000 жителей: " + (performance.now() - start).toFixed(0) + " мс");
  const worlds = [valley, crowd];
  for (const [name, world, w, h, zoom, pan] of shots) {
    await new Promise((r) => setTimeout(r, 30));
    const g = worlds[world];
    const base = new OffscreenCanvas(w, h);
    const gl = base.getContext("webgl2", { alpha: false, antialias: false });
    const r = gl ? new GLRenderer(gl) : new CanvasRenderer(base.getContext("2d")!);
    const ctx = new OffscreenCanvas(w, h).getContext("2d")!;
    const c = new Camera(g.w.c);
    c.w = w;
    c.h = h;
    c.fit();
    const t = g.towns[0];
    if (zoom) {
      c.z = zoom;
      c.x = t.x;
      c.y = t.y;
    }
    const times: number[] = [];
    let debt = 0;
    for (let i = 0; i < 70; i++) {
      debt += 0.167;
      if (debt >= 1) {
        debt--;
        beginStep(g);
        g.step();
      }
      if (pan) c.pan(i % 40 < 20 ? pan : -pan, 0);
      const from = performance.now();
      terrain(r, g.w, c, i * 17, 0);
      sprites(ctx, g, c, 0, "Инспектор", 0, 0, 0, false, -1, false, defaultView, -1, g.tick + debt, false);
      ctx.getImageData(0, 0, 1, 1);
      gl?.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      if (i >= 10) times.push(performance.now() - from);
    }
    times.sort((a, b) => a - b);
    tell(
      name +
        ": средний кадр " +
        (times.reduce((a, b) => a + b) / times.length).toFixed(1) +
        " мс, худший " +
        times[times.length - 1].toFixed(1) +
        " мс",
    );
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  }
  tell("Готово");
}
