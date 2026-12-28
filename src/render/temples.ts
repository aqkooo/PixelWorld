import { bitmap, type Context, type Pen } from "./pixel";

const ink = "#2a2430",
  gold = "#f2bf4a",
  pale = "#fff1c4";
function sun(p: Pen, x: number, y: number) {
  p.oval(x, y, 3, 3, ink);
  p.oval(x, y, 2, 2, gold);
  p.dot(x - 1, y - 1, pale);
  for (const [a, b] of [[0, -4], [4, 0], [-4, 0]]) p.dot(x + a, y + b, gold);
}
export function shrine(race: number, lit: boolean) {
  return bitmap("temple/" + race + "/" + +lit, 36, 42, (p) => {
    if (race === 1) {
      // A ring of white arches around a glowing sapling.
      p.oval(18, 37, 15, 4, ink);
      p.oval(18, 36, 14, 3, "#cdd3c0");
      p.oval(18, 35, 11, 2, "#6fb86a");
      for (const x of [4, 10, 23, 29]) {
        p.box(x - 1, 17, 5, 20, ink);
        p.box(x, 18, 3, 18, "#eef0e2");
        p.box(x + 2, 18, 1, 18, "#a9b4a6");
      }
      for (const [x, w] of [[3, 11], [22, 11]]) {
        p.box(x, 13, w, 5, ink);
        p.box(x + 1, 14, w - 2, 2, "#fbfaf0");
        p.box(x + 1, 16, w - 2, 1, gold);
      }
      p.box(16, 22, 4, 14, ink);
      p.box(17, 22, 2, 14, "#c9a36a");
      p.oval(18, 14, 9, 8, ink);
      p.oval(18, 14, 8, 7, "#3f9c86");
      p.oval(17, 12, 6, 5, "#7fdcb0");
      p.oval(16, 10, 3, 2, "#dcffe0");
      for (const [x, y] of [[12, 15], [22, 11], [20, 18], [15, 19]]) p.box(x, y, 2, 2, lit ? pale : gold);
      return;
    }
    if (race === 2) {
      // Stepped mountain with an eternal forge on top.
      for (let i = 0; i < 4; i++) {
        const w = 32 - i * 7,
          x = 18 - (w >> 1),
          y = 33 - i * 7;
        p.box(x - 1, y - 1, w + 2, 9, ink);
        p.box(x, y, w, 7, "#83878f");
        p.box(x, y, w, 1, i % 2 ? gold : "#c5c8c8");
        p.box(x + w - 4, y + 1, 4, 6, "#5f636d");
        for (let k = 3; k < w - 4; k += 6) p.box(x + k, y + 3, 1, 4, "#6d717b");
      }
      p.box(14, 28, 8, 12, ink);
      p.box(15, 29, 6, 11, lit ? "#ffb34a" : "#3b2a2a");
      p.box(15, 29, 6, 1, gold);
      p.box(14, 4, 8, 8, ink);
      p.box(15, 8, 6, 3, "#8c4a2c");
      p.box(15, 5, 6, 4, "#ff8a2b");
      p.box(17, 3, 2, 4, "#ffe27a");
      return;
    }
    if (race === 3) {
      // Carved totem between two fires.
      p.oval(18, 38, 15, 3, ink);
      p.oval(18, 37, 14, 2, "#7a6a55");
      p.box(12, 6, 12, 33, ink);
      p.box(13, 7, 10, 31, "#8a5836");
      p.box(13, 7, 3, 31, "#b57a48");
      for (const y of [9, 19, 29]) {
        p.box(14, y, 3, 2, "#f3e3bd");
        p.box(19, y, 3, 2, "#f3e3bd");
        p.dot(15, y, "#c8342c");
        p.dot(20, y, "#c8342c");
        p.box(15, y + 4, 6, 2, ink);
        p.box(16, y + 4, 1, 1, "#f3e3bd");
        p.box(19, y + 4, 1, 1, "#f3e3bd");
        p.box(12, y + 7, 12, 1, "#5a3422");
      }
      for (const s of [-1, 1]) {
        p.line(18 + s * 6, 9, 18 + s * 12, 5, "#efe3c2");
        p.line(18 + s * 12, 5, 18 + s * 12, 1, "#efe3c2");
        p.box(18 + s * 12 - 2, 33, 5, 5, ink);
        p.box(18 + s * 12 - 1, 34, 3, 3, "#6b4a35");
        p.box(18 + s * 12 - 1, 29, 3, 5, lit ? "#ffb14d" : "#ff8a2b");
        p.dot(18 + s * 12, 28, "#ffe76a");
      }
      return;
    }
    // Columns, a pediment and the sign of the sun.
    p.box(2, 36, 32, 5, ink);
    p.box(3, 37, 30, 1, "#f5ead0");
    p.box(3, 38, 30, 2, "#cdbf9e");
    p.box(5, 20, 26, 17, ink);
    p.box(6, 21, 24, 15, lit ? "#a86a35" : "#594438");
    for (const x of [6, 12, 21, 27]) {
      p.box(x - 1, 20, 5, 17, ink);
      p.box(x, 20, 3, 16, "#fff6df");
      p.box(x + 2, 20, 1, 16, "#c9b996");
    }
    p.box(15, 26, 6, 10, ink);
    p.box(16, 27, 4, 9, lit ? "#ffe27a" : "#7c4a2e");
    p.box(3, 17, 30, 4, ink);
    p.box(4, 18, 28, 1, "#fff6df");
    p.box(4, 19, 28, 1, gold);
    for (let i = 0; i < 8; i++) {
      p.box(4 + i * 2 - 1, 16 - i, 30 - i * 4, 1, ink);
      p.box(4 + i * 2, 16 - i, 28 - i * 4, 1, i % 3 === 2 ? "#e2a03a" : "#d5732f");
      p.box(4 + i * 2, 16 - i, 2, 1, "#ffb765");
    }
    sun(p, 18, 6);
  });
}
export function books(lit: boolean, race = 0) {
  return bitmap("library/" + race + "/" + +lit, 38, 34, (p) => {
    const roof = ["#4b6fa5", "#3f9c86", "#7d7466", "#8b4a32"][race],
      top = ["#7fa3d4", "#7fdcb0", "#b3a98f", "#c4764c"][race];
    p.box(2, 29, 34, 4, ink);
    p.box(3, 30, 32, 1, "#efe6cd");
    p.box(3, 31, 32, 1, "#b8ab8c");
    p.box(4, 13, 30, 17, ink);
    p.box(5, 14, 28, 15, "#e8d8b4");
    p.box(5, 14, 28, 1, "#fff3d6");
    p.box(29, 14, 4, 15, "#c4ae84");
    // Tall windows with shelves behind the glass.
    for (const x of [7, 25]) {
      p.box(x - 1, 16, 7, 11, ink);
      p.box(x, 17, 5, 9, lit ? "#ffd977" : "#5d7f96");
      for (const y of [19, 22, 25]) p.box(x, y, 5, 1, "#6b4630");
      for (const [dx, y, c] of [[0, 18, "#c8342c"], [2, 18, "#2f7d38"], [4, 21, "#c8342c"], [1, 21, "#8449c6"], [3, 24, "#2c6cc8"], [0, 24, gold]] as const) p.dot(x + dx, y, c);
    }
    p.box(15, 18, 8, 12, ink);
    p.box(16, 19, 6, 11, lit ? "#c98a45" : "#7a4a2f");
    p.box(18, 19, 1, 11, "#4a2a1c");
    p.dot(20, 25, gold);
    for (let i = 0; i < 9; i++) {
      p.box(3 + i, 12 - i, 32 - i * 2, 1, ink);
      p.box(4 + i, 12 - i, 30 - i * 2, 1, i % 3 ? roof : top);
    }
    p.box(12, 2, 14, 2, ink);
    // An open book over the door.
    p.box(13, 7, 12, 6, ink);
    p.box(14, 8, 5, 4, "#fffbe8");
    p.box(20, 8, 4, 4, "#fffbe8");
    p.box(15, 9, 3, 1, "#8f8a78");
    p.box(20, 9, 3, 1, "#8f8a78");
  });
}
export function statue(race: number, variant: number) {
  return bitmap("monument/" + race + "/" + variant, 24, 40, (p) => {
    const stone = "#b9bcb4",
      shade = "#7f857f",
      light = "#e6e8dd";
    p.oval(12, 37, 11, 2, "#00000044");
    p.box(3, 32, 18, 6, ink);
    p.box(4, 33, 16, 4, shade);
    p.box(4, 33, 16, 1, light);
    p.box(5, 27, 14, 6, ink);
    p.box(6, 28, 12, 4, stone);
    p.box(8, 29, 8, 2, gold);
    if (variant === 0) {
      // An obelisk with a gilded tip.
      for (let i = 0; i < 22; i++) {
        const w = 8 - (i >> 3);
        p.box(12 - (w >> 1) - 1, 26 - i, w + 2, 1, ink);
        p.box(12 - (w >> 1), 26 - i, w, 1, i > 17 ? gold : stone);
        p.box(12 + (w >> 1) - 1, 26 - i, 1, 1, i > 17 ? "#a86b1e" : shade);
        p.dot(12 - (w >> 1), 26 - i, light);
      }
      return;
    }
    // A figure with a raised blade.
    p.box(8, 14, 8, 13, ink);
    p.box(9, 15, 6, 11, stone);
    p.box(9, 15, 2, 11, light);
    p.box(13, 15, 2, 11, shade);
    p.box(9, 7, 7, 7, ink);
    p.box(10, 8, 5, 5, stone);
    p.box(10, 8, 2, 4, light);
    if (race === 3) p.box(10, 5, 1, 3, light);
    if (race === 1) p.box(8, 9, 2, 1, stone);
    p.box(15, 10, 4, 7, ink);
    p.box(16, 11, 2, 5, stone);
    p.box(17, 0, 3, 11, ink);
    p.box(18, 1, 1, 9, gold);
    p.box(16, 9, 5, 2, ink);
  });
}
const glyphs: string[][] = [
  ["..bbb..", ".bbbbb.", "bbbbbbb", ".......", ".c.c.c.", "c.c.c.."],
  ["..g....", ".......", "..rr.rr", ".rrrrrr", "..rrrr.", "...rr.."],
  ["...y...", ".y.y.y.", "..yyy..", "yyyyyyy", "..yyy..", ".y.y.y."],
  ["....yy.", "...yy..", "..yyyy.", "....y..", "...y...", "..y...."],
  ["....yy.", "...yy..", "..yyyy.", "....y..", "...y...", "..y...."],
  [".....gg", "ww..gg.", ".wwwww.", "..wwww.", "..ww...", ".w....."],
];
const tones: Record<string, string> = { b: "#5a7fa8", c: "#55b4ee", r: "#d8442f", g: "#4aa35a", y: "#e09a1e", w: "#7d8790" };
export function drawPrayer(ctx: Context, wish: number, x: number, y: number, z: number, time: number) {
  const s = Math.max(1, Math.min(4, Math.round(z / 5)));
  const plate = bitmap("prayer/" + wish, 13, 15, (p) => {
    p.box(1, 0, 11, 12, ink);
    p.box(0, 1, 13, 10, ink);
    p.box(1, 1, 11, 10, "#fff6df");
    p.box(5, 11, 4, 2, ink);
    p.box(6, 11, 2, 2, "#fff6df");
    p.box(6, 13, 1, 1, ink);
    p.rows(3, 3, tones, glyphs[wish] ?? glyphs[0]);
  });
  const bob = Math.floor(time / 6) % 2;
  ctx.drawImage(plate, Math.round(x - 6.5 * s), Math.round(y - (34 + bob) * s - z * 1.5), 13 * s, 15 * s);
}
