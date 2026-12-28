import type { Game } from "../sim/game";
import { colorOf, emblemOf, emblems, fillOf, ink } from "../sim/registry/heraldry";
import type { Camera } from "./camera";
import { bitmap, type Context } from "./pixel";

// Set once by the worker when the player turns the accessible palette on.
let safe = false;
export const accessible = () => safe;
export const setAccessible = (on: boolean) => (safe = on);
export const hue = (g: Game, id: number) => colorOf(g.nations[id], id, safe);

export function emblem(ctx: Context, g: Game, id: number, x: number, y: number, scale = 1) {
  const kind = emblemOf(g.nations[id], id),
    tone = ink(hue(g, id));
  const mark = bitmap("arms:" + kind + tone, 8, 7, (p) => p.rows(0, 0, { "#": tone }, emblems[kind].rows));
  ctx.drawImage(mark, x, y, 8 * scale, 7 * scale);
}

// Eight ways to hatch land. The tile keeps to the map, so it does not swim
// when the camera moves.
const hatch: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 8 < 2,
  (x) => x % 8 < 2,
  (x, y) => (x % 8 < 3 && y % 8 < 3),
  (x, y) => (x - y + 16) % 8 < 2,
  (_, y) => y % 8 < 2,
  (x, y) => x % 8 < 2 || y % 8 < 2,
  (x, y) => ((x >> 2) + (y >> 2)) % 2 === 0,
  (x, y) => (x + y) % 8 < 2 || (x - y + 16) % 8 < 2,
];
const patterns = new Map<number, CanvasPattern>();
export function hatching(ctx: Context, c: Camera, fill: number) {
  let pattern = patterns.get(fill);
  if (!pattern) {
    const tile = bitmap("hatch" + fill, 16, 16, (p) => {
      for (let y = 0; y < 16; y++)
        for (let x = 0; x < 16; x++) if (hatch[fill](x, y)) p.dot(x, y, "#101418");
    });
    pattern = ctx.createPattern(tile, "repeat")!;
    patterns.set(fill, pattern);
  }
  const o = c.worldToScreen(0, 0);
  pattern.setTransform(new DOMMatrix([1, 0, 0, 1, Math.round(o.x) % 16, Math.round(o.y) % 16]));
  return pattern;
}
export { fillOf };
