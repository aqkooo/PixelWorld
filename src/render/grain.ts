import { hash } from "../sim/math/rng";
import { materials, water } from "../sim/registry/materials";
import type { Context } from "./pixel";

export const variants = 36;
// Transparent relief decals leave biome and moisture visible underneath.
export function grain(m: number, v: number) {
  const rgba = new Uint8ClampedArray(256);
  const wet = water(m),
    mineral = [6, 7, 12, 13, 19, 23].includes(m),
    blades = [4, 5, 14, 15, 20, 22, 25].includes(m),
    hot = m === 9 || m === 11;
  const high = wet
    ? 0xa8fff1
    : hot
      ? 0xffda75
      : m === 13
        ? 0xffdc68
        : mineral
          ? 0xe1ecf4
          : blades
            ? 0xe4ec99
            : 0xffe4ad;
  const low = wet ? 0x103756 : hot ? 0x681e29 : blades ? 0x163e35 : 0x392739;
  function mark(x: number, y: number, lit: boolean, alpha: number) {
    const k = ((y & 7) * 8 + (x & 7)) * 4,
      c = lit ? high : low;
    rgba[k] = c >> 16;
    rgba[k + 1] = (c >> 8) & 255;
    rgba[k + 2] = c & 255;
    rgba[k + 3] = alpha;
  }
  for (let i = 0; i < (blades ? 4 : 3); i++) {
    const n = hash(m, v, i + 51),
      x = n & 7,
      y = (n >> 6) & 7,
      a = 21 + ((n >> 12) & 15);
    if (wet || m === 26 || m === 24) {
      for (let j = 0; j < 2 + (n % 4); j++) {
        mark(x + j, y, true, a);
        mark(x + j + 1, y + 1, false, a - 6);
      }
    } else if (blades || hot) {
      const lean = n & 128 ? 1 : -1;
      mark(x, y, false, a + 13);
      mark(x + 1, y, false, a);
      mark(x, y - 1, true, a);
      mark(x + lean, y - 2, true, a + 6);
    } else if (mineral || m === 17 || m === 27) {
      for (let j = 0; j < 2 + (n % 3); j++) {
        const k = y + ((j * ((n >> 10) & 3)) >> 2);
        mark(x + j, k, true, a + 14);
        mark(x + j, k + 1, false, a + 17);
      }
    } else {
      mark(x, y, false, a + 6);
      mark(x - 1, y - 1, true, a + 14);
      mark(x + ((n >> 15) & 3), y - 2, true, a);
    }
  }
  return rgba;
}
let sheet: OffscreenCanvas | undefined;
export function texture(
  ctx: Context,
  m: number,
  r: number,
  u: number,
  v: number,
) {
  if (!sheet) {
    sheet = new OffscreenCanvas(8 * variants, 8 * materials.length);
    const brush = sheet.getContext("2d")!;
    for (const mat of materials)
      for (let i = 0; i < variants; i++)
        brush.putImageData(
          new ImageData(grain(mat.id, i), 8),
          8 * i,
          8 * mat.id,
        );
  }
  ctx.drawImage(sheet, 8 * (r % variants), 8 * m, 8, 8, u, v, 8, 8);
}

const channel = (black: number, white: number, gamma: number) =>
  Uint8ClampedArray.from(
    { length: 256 },
    (_, i) => black + (white - black) * (i / 255) ** gamma,
  );
const red = channel(8, 255, 1.045),
  green = channel(14, 248, 1.13),
  blue = channel(25, 237, 1.04);
export function grade(rgb: number) {
  const r = rgb >> 16,
    g = (rgb >> 8) & 255,
    b = rgb & 255;
  const foliage = Math.max(0, g - Math.max(r, b));
  return (
    (Math.max(0, red[r] - (foliage >> 3)) << 16) |
    (green[g] << 8) |
    Math.min(255, blue[b] + (foliage >> 3))
  );
}
