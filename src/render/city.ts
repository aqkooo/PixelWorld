import { bitmap, type Pen } from "./pixel";
import { hash } from "../sim/math/rng";
import type { dwelling } from "../sim/registry/dwellings";
const edge = "#282d42",
  ink = "#41465a",
  pale = "#fff5d5";
const facades = [
  ["#ffe1ad", "#e5ac82", "#a36b63", "#c5483b", "#fa7e4e"],
  ["#e0ebe4", "#abc4cf", "#5b7896", "#1c5a88", "#44acc6"],
  ["#ffdebd", "#deac97", "#965c64", "#9d365d", "#f78086"],
  ["#fcf1c8", "#e7ca96", "#9a7968", "#147561", "#60c883"],
  ["#ecede9", "#b3c7bc", "#586f78", "#bf5f24", "#ffbb54"],
];

export function roundhouse(
  p: Pen,
  kind: number,
  variant: number,
  lit: boolean,
) {
  // A circular clay base, reed thatch with irregular eaves and a smoke vent.
  const straw =
    variant === 2
      ? ["#80563b", "#b67839", "#dda542", "#ffe689"]
      : ["#7e4935", "#bc7333", "#efae53", "#ffdf8a"];
  p.oval(15, 27, 12, 3, edge);
  p.box(4, 18, 23, 10, edge);
  p.box(5, 19, 21, 9, kind === 10 ? "#a59a8d" : "#c5814a");
  p.box(6, 20, 13, 8, kind === 10 ? "#d8cdb8" : "#f4be77");
  for (const x of [6, 11, 18, 23]) p.box(x, 19, 1, 9, "#905436");
  p.box(12, 22, 6, 7, edge);
  p.box(13, 23, 3, 6, lit ? "#ffb345" : "#643736");
  p.box(18, 23, 1, 5, pale);
  p.box(20, 22, 3, 3, edge);
  if (lit) p.box(20, 22, 2, 2, "#ffda78");
  p.oval(15, 19, 13, 3, "#613735");
  for (let j = 0; j < 14; j++) {
    const r = Math.round(1 + j * 0.91);
    p.box(14 - r, 6 + j, 2 * r + 2, 2, "#633635");
    for (let k = -r + 1; k <= r; k++) {
      const index = (k < 0 ? 2 : 1) + (hash(k, j, variant) % 4 === 1 ? 1 : 0);
      p.box(14 + k, 6 + j, 1, 1 + Number(j > 11 && k % 2 === 0), straw[index]);
    }
  }
  p.box(12, 5, 6, 2, "#6f3c30");
  p.box(13, 4, 4, 1, "#edb562");
  p.box(10, 28, 9, 2, "#a67958");
  p.box(10, 28, 9, 1, "#e6c994");
}
function tree(p: Pen, x: number, y: number, season: number) {
  p.box(x, y - 3, 1, 4, "#795246");
  p.oval(x, y - 4, 2, 3, "#31544b");
  p.oval(
    x - 1,
    y - 5,
    2,
    2,
    ["#6aa43e", "#479d62", "#cc7134", "#8ab5b5"][season],
  );
  p.box(
    x - 2,
    y - 6,
    2,
    2,
    ["#b4db55", "#a1dc65", "#ffb438", "#fff9eb"][season],
  );
}
function rooftop(
  p: Pen,
  y: number,
  variant: number,
  lit: boolean,
  season: number,
) {
  p.box(3, y - 4, 23, 5, edge);
  p.box(4, y - 3, 21, 3, season === 3 ? "#d9edf0" : "#95a4a9");
  p.box(4, y - 3, 1, 3, "#687489");
  p.box(2, y - 1, 24, 2, "#e9ead8");
  p.box(20, y - 1, 7, 2, "#91a7a9");
  p.box(16, y - 7, 7, 5, ink);
  p.box(17, y - 6, 4, 4, "#9caeb0");
  p.box(16, y - 7, 7, 1, pale);
  p.box(17, y - 5, 3, 1, edge);
  if (variant === 1) {
    for (const x of [6, 10]) {
      p.box(x, y - 6, 4, 4, edge);
      p.box(x, y - 6, 3, 3, "#2e639e");
      p.box(x, y - 6, 3, 1, "#7dd1e9");
    }
  } else {
    p.box(9, y - 10, 1, 8, edge);
    p.box(6, y - 8, 7, 1, ink);
    p.dot(9, y - 10, lit ? "#ff5344" : "#dd5542");
    p.box(6, y - 5, 6, 3, "#73869a");
    p.box(6, y - 5, 6, 1, pale);
  }
}
function block(
  p: Pen,
  base: number,
  levels: number,
  color: number,
  variant: number,
  lit: boolean,
  season: number,
  brick: boolean,
  glass: boolean,
) {
  const [hi, wall, shadow, accent, stripe] = facades[color],
    roof = base - levels * 5 - 6;
  p.box(2, roof - 1, 25, base - roof + 2, edge);
  p.box(3, roof, 17, base - roof, wall);
  p.box(20, roof, 6, base - roof, shadow);
  p.box(3, roof, 2, base - roof, hi);
  p.box(18, roof, 2, base - roof, hi);
  if (glass) {
    p.box(4, roof, 15, base - roof, "#245687");
    p.box(20, roof, 6, base - roof, "#294366");
    p.box(9, roof, 1, base - roof, "#6fd0e5");
    p.box(16, roof, 1, base - roof, "#3688a7");
  }
  for (let floor = 0; floor < levels; floor++) {
    const y = roof + floor * 5 + 1;
    p.box(3, y + 3, 17, 1, glass ? "#305f87" : hi);
    p.box(20, y + 3, 6, 1, glass ? "#192d52" : "#718095");
    for (let col = 0; col < 4; col++) {
      const x = 5 + col * 4;
      const warm = lit && hash(floor, col, variant) % 4 !== 1;
      const reflection = glass && (floor + col + variant) % 5 < 2;
      p.box(x, y, 3, 3, edge);
      p.box(
        x,
        y + (glass ? 0 : 1),
        glass ? 3 : 2,
        glass ? 3 : 2,
        warm
          ? "#ffbc55"
          : lit
            ? "#35628a"
            : reflection
              ? "#80d7e6"
              : glass
                ? "#3e91b9"
                : "#6fabc5",
      );
      p.box(
        x,
        y + 1,
        2,
        1,
        warm ? "#fff69d" : lit ? "#74aab4" : reflection ? "#cbf8fa" : "#addeeb",
      );
    }
    p.box(22, y, 3, 3, "#273449");
    p.box(
      22,
      y + 1,
      2,
      2,
      lit && (floor + variant) % 3 === 0 ? "#f3b45a" : "#5183a0",
    );
    if (!glass) {
      if (brick) {
        p.box(4, y + 3, 13, 1, "#a9674b");
        p.dot(8, y, hi);
      } else {
        const x = variant === 2 ? 11 : 4;
        p.box(x, y + 2, 9, 2, accent);
        p.box(x, y + 2, 9, 1, stripe);
        if ((floor + variant) % 3 === 0) {
          p.box(x + 1, y + 1, 4, 1, "#62864b");
          p.dot(x + 2, y, pale);
        }
      }
    }
  }
  // Recessed lobby and small awning give a clear entrance at street level.
  p.box(4, base - 5, 15, 5, ink);
  p.box(11, base - 4, 3, 4, lit ? "#f9c56c" : "#87b8c4");
  p.box(5, base - 4, 4, 3, lit ? "#fff2a0" : "#8ad7e5");
  p.box(3, base - 6, 17, 2, accent);
  p.box(3, base - 6, 17, 1, stripe);
  p.box(9, base, 7, 1, "#cfcbad");
  p.box(20, base - 3, 5, 3, "#485a64");
  p.box(20, base - 4, 5, 1, "#708985");
  if (brick) {
    p.box(2, roof - 4, 25, 5, edge);
    p.box(4, roof - 5, 19, 5, "#984c40");
    p.box(4, roof - 5, 19, 2, "#d98054");
    p.box(7, roof - 9, 3, 6, "#7a4640");
    p.box(6, roof - 9, 5, 2, "#fac997");
    p.box(2, roof - 1, 25, 1, hi);
  } else rooftop(p, roof, variant, lit, season);
  if (variant !== 1) tree(p, 25, base, season);
  if (variant !== 2) tree(p, 3, base + 1, season);
}
export function residences(
  kind: number,
  style: ReturnType<typeof dwelling>,
  theme: number,
  variant: number,
  lit: boolean,
  season: number,
) {
  const brick = style === "brick",
    glass = style === "highrise" || (style === "apartments" && variant === 1);
  const levels =
    (brick ? 2 : kind === 10 ? 5 : kind === 9 ? 4 : 2) +
    (variant % 2) +
    (style === "highrise" ? 1 : 0);
  const color = brick
    ? 0
    : (theme + variant + (kind === 10 ? 1 : 0)) % facades.length;
  const h = levels * 5 + 19;
  return bitmap(
    ["homes", style, kind, color, variant, +lit, season].join("/"),
    30,
    h,
    (p) => block(p, h - 3, levels, color, variant, lit, season, brick, glass),
  );
}

export function utilities(
  p: Pen,
  kind: number,
  lit: boolean,
  theme: number,
  season: number,
) {
  const [hi, wall, shadow, accent, stripe] = facades[theme % facades.length];
  const pane = lit ? "#ffdf7c" : "#7dd3e1";
  if (kind === 4) {
    for (const x of [7, 20]) p.box(x, 14, 3, 16, ink);
    p.line(8, 28, 21, 16, ink);
    p.line(8, 16, 21, 28, ink);
    p.box(5, 27, 20, 3, ink);
    p.box(4, 6, 22, 13, edge);
    p.box(5, 6, 20, 12, "#7298ac");
    p.box(6, 6, 12, 12, "#c1dadd");
    p.box(5, 10, 20, 3, accent);
    p.box(6, 10, 12, 2, stripe);
    p.oval(14, 6, 11, 3, edge);
    p.oval(14, 5, 10, 2, pale);
    p.box(10, 4, 8, 1, "#a0cce9");
  } else if (kind === 8) {
    p.box(1, 23, 28, 8, "#463c39");
    p.box(1, 23, 28, 2, "#e4bd85");
    p.box(6, 6, 3, 18, edge);
    p.box(6, 6, 2, 18, "#ec8531");
    p.box(1, 5, 27, 3, edge);
    p.box(2, 5, 25, 2, "#fbb642");
    p.line(6, 2, 22, 5, ink);
    p.box(6, 1, 2, 6, "#ef6940");
    p.box(22, 8, 1, 9, ink);
    p.box(19, 14, 7, 4, "#3f586a");
    for (const [i, color] of [accent, "#367f9d", "#bf5440"].entries()) {
      const x = 2 + i * 9;
      p.box(x, 18, 9, 6, edge);
      p.box(x, 18, 8, 5, color);
      p.box(x, 18, 8, 1, "#ffe5b1");
      for (let j = 1; j < 8; j += 2) p.box(x + j, 19, 1, 4, "#1408284a");
    }
  } else if (kind === 5) {
    // A central clock and colonnade below the national flag.
    p.box(2, 11, 26, 18, edge);
    p.box(3, 13, 24, 14, shadow);
    p.box(4, 12, 22, 15, wall);
    for (const x of [5, 9, 13, 17, 21]) {
      p.box(x, 14, 3, 11, edge);
      p.box(x, 15, 2, 9, pane);
      p.box(x, 19, 3, 1, ink);
      p.box(x - 1, 13, 1, 12, pale);
    }
    p.box(1, 11, 28, 2, hi);
    p.box(10, 5, 10, 21, edge);
    p.box(11, 6, 8, 19, hi);
    p.box(9, 5, 12, 2, accent);
    p.oval(14, 11, 3, 3, edge);
    p.oval(14, 11, 2, 2, pale);
    p.box(14, 9, 1, 3, ink);
    p.box(14, 11, 2, 1, ink);
    p.box(12, 17, 6, 9, ink);
    p.box(13, 18, 4, 8, pane);
    p.box(15, 18, 1, 8, ink);
    for (let j = 0; j < 3; j++)
      p.box(7 - j, 26 + j, 16 + 2 * j, 1, j % 2 ? shadow : hi);
    tree(p, 4, 28, season);
    tree(p, 26, 28, season);
  } else {
    const shop = kind === 7,
      police = kind === 6;
    p.box(1, 13, 28, 17, edge);
    p.box(2, 14, 26, 15, police ? "#7e9a94" : shadow);
    p.box(2, 14, 21, 15, police ? "#c3cac0" : wall);
    p.box(1, 10, 27, 6, ink);
    p.box(2, 11, 25, 4, police ? "#4d6d74" : accent);
    p.box(2, 11, 21, 1, police ? "#91bdb9" : stripe);
    for (const x of [4, 11, 18]) {
      p.box(x, 19, 6, 10, edge);
      if (shop) {
        p.box(x, 20, 5, 7, pane);
        p.box(x, 23, 5, 1, ink);
        p.box(x, 25, 1, 2, "#ed7e4c");
      } else {
        p.box(x, 20, 5, 9, "#707e8b");
        for (let j = 0; j < 4; j++) p.box(x, 20 + j * 2, 5, 1, "#aab2b7");
      }
    }
    if (shop) {
      for (let x = 1; x < 26; x += 3) p.box(x, 15, 3, 5, x % 2 ? stripe : pale);
      tree(p, 26, 29, season);
    } else if (police) {
      p.box(3, 8, 7, 8, ink);
      p.box(4, 9, 5, 5, pane);
      p.box(2, 7, 9, 2, "#436370");
    } else {
      p.box(4, 8, 8, 3, ink);
      p.box(5, 8, 7, 1, hi);
      p.box(21, 26, 6, 4, "#76513e");
      p.box(21, 26, 5, 3, "#e7a345");
    }
  }
}
