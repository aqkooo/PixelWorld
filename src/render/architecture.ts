import { bitmap, Pen, stamp, type Context } from "./pixel";
import { residences, roundhouse, utilities } from "./city";
import { dwelling } from "../sim/registry/dwellings";
import { landmark } from "./landmarks";
import { shrine, books, statue } from "./temples";
import { library, monument } from "../sim/registry/culture";
import { temple } from "../sim/registry/faith";
import { folk, folkKinds } from "./folk";
import { projectStart } from "../sim/registry/projects";
import type { Town, House } from "../sim/game";
import { hash } from "../sim/math/rng";
import {
  watchtower,
  clinic,
  school,
  firehouse,
  station,
  park,
} from "../sim/registry/services";

const ink = "#362c36",
  timber = "#72452f",
  oak = "#a9693e",
  cream = "#ffe6ad",
  chalk = "#fff4cb";
const tiles = [
  ["#612f35", "#a24230", "#db6536", "#ffab5c"],
  ["#283453", "#305486", "#3986a8", "#72c3d7"],
  ["#50314e", "#773c62", "#b95975", "#ee8f89"],
  ["#674132", "#a46a37", "#de9c41", "#ffd574"],
  ["#193c42", "#266452", "#379975", "#92cf79"],
];
function roof(
  p: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  colors: string[],
  dormer = false,
) {
  const [shadow, base, light, rim] = colors;
  for (let j = 0; j < h; j++) {
    const slope = Math.floor(j * 0.67),
      len = w - 2 * slope,
      v = y - j;
    p.box(x + slope, v, len, 1, ink);
    p.box(
      x + slope + 1,
      v,
      len - 2,
      1,
      j === 0 ? shadow : j % 3 === 0 ? base : light,
    );
    p.box(
      x + w - slope - 1 - Math.ceil(j * 0.65),
      v,
      Math.ceil(j * 0.65),
      1,
      shadow,
    );
    if (j > 0) {
      p.box(x + slope + 1, v, 2, 1, rim);
      if (j % 3) p.dot(x + slope + 4 + (j % 5), v, base);
    }
  }
  p.box(x + h * 0.65 - 1, y - h, w - h * 1.3 + 2, 1, shadow);
  p.box(x + h * 0.65, y - h + 1, w - h * 1.3, 1, rim);
  if (dormer) {
    p.box(x + 6, y - 4, 5, 5, timber);
    p.box(x + 7, y - 4, 3, 4, cream);
    p.box(x + 8, y - 3, 1, 2, ink);
    p.box(x + 6, y - 5, 5, 1, ink);
    p.box(x + 7, y - 6, 3, 1, base);
    p.dot(x + 8, y - 7, rim);
  }
}
function windowAt(p: Pen, x: number, y: number, lit: boolean) {
  p.box(x - 1, y - 1, 5, 6, timber);
  p.box(x, y, 3, 4, ink);
  p.box(x, y, 2, 3, lit ? "#ffca45" : "#56849a");
  p.box(x, y, 2, 1, lit ? "#fff6b0" : "#b3ded6");
  p.box(x - 1, y + 4, 5, 1, oak);
}
function cottage(
  p: Pen,
  kind: number,
  variant: number,
  theme: number,
  lit: boolean,
) {
  const stone = kind === 10 || kind === 5 || kind === 6;
  const colors = tiles[kind === 3 ? 3 : theme],
    hall = kind === 5;
  const h = hall ? 17 : kind === 10 ? 13 : kind === 3 ? 10 : 9;
  const y = 29 - h;
  p.box(4, y, 22, h + 1, ink);
  p.box(5, y, 14, h, stone ? "#eddfbe" : cream);
  p.box(19, y, 6, h, stone ? "#ab9c92" : "#c78e53");
  for (let i = 0; i < h; i += 3) {
    p.box(5, y + i, 14, 1, stone ? "#d6cbb4" : "#efbc77");
    p.box(19, y + i, 6, 1, stone ? "#938581" : "#ae603c");
    if (stone) p.dot(6 + (i % 7), y + i + 1, "#c2b39e");
  }
  for (const x of [5, 18, 24]) p.box(x, y, 1, h, stone ? "#766c65" : timber);
  p.box(5, y, 20, 2, stone ? "#a69379" : "#af6f42");
  p.box(5, 28, 20, 1, stone ? "#756b63" : timber);
  p.box(10, 22, 5, 8, ink);
  p.box(11, 23, 3, 6, oak);
  p.box(11, 23, 1, 6, "#e1a452");
  p.dot(13, 26, cream);
  p.box(9, 29, 7, 1, "#b29476");
  p.box(9, 30, 7, 1, "#826249");
  windowAt(p, 6, 23, lit);
  if (kind !== 3) windowAt(p, 20, 23, lit);
  else {
    p.box(7, 22, 10, 8, ink);
    p.box(8, 23, 8, 6, timber);
    p.line(8, 23, 15, 28, "#de9952");
    p.line(15, 23, 8, 28, "#dc9152");
    p.box(18, 26, 6, 4, timber);
    p.box(19, 26, 4, 3, "#d4914d");
    p.box(18, 27, 6, 1, "#855239");
  }
  if (h >= 13) {
    p.box(5, 21, 20, 1, timber);
    windowAt(p, 8, 16, lit);
    windowAt(p, 14, 16, lit);
    p.box(19, 15, 1, 5, stone ? "#766c65" : timber);
  }
  if (!hall && (variant !== 2 || kind === 10)) {
    p.box(20, y - 10, 4, 10, ink);
    p.box(21, y - 9, 2, 8, "#bf6753");
    p.box(19, y - 10, 6, 2, "#64403c");
    p.box(20, y - 10, 4, 1, "#e49b76");
  }
  roof(p, 2, y + 1, 26, 7, colors, !hall && variant % 2 === 0);
  if (hall) {
    p.box(10, 4, 10, 12, ink);
    p.box(11, 5, 8, 10, cream);
    p.box(17, 5, 2, 10, "#997754");
    p.box(12, 8, 4, 5, timber);
    p.box(13, 9, 2, 3, "#ffb935");
    p.box(12, 12, 4, 1, "#ffe582");
    roof(p, 8, 7, 14, 6, colors);
    for (const x of [3, 24]) {
      p.box(x, 17, 3, 9, timber);
      p.box(x, 17, 3, 7, colors[2]);
      p.dot(x + 1, 20, cream);
    }
  } else if (kind === 6) {
    for (const x of [2, 20]) {
      p.box(x, 14, 8, 16, ink);
      p.box(x + 1, 15, 6, 14, "#a89688");
      p.box(x + 1, 16, 3, 12, "#dbcaac");
      p.box(x + 3, 20, 1, 4, ink);
      for (let k = 0; k < 8; k += 3) p.box(x + k, 12, 2, 3, "#6a625f");
    }
  } else if (variant === 1 && kind !== 3) {
    p.box(14, 26, 6, 3, "#355c37");
    p.box(15, 25, 4, 2, "#83b444");
    p.dot(16, 25, "#fff0a8");
    p.dot(18, 26, "#e85547");
  }
}
function tent(p: Pen, c: string[]) {
  p.line(11, 9, 21, 28, ink);
  p.line(16, 9, 4, 28, ink);
  for (let j = 0; j < 16; j++) {
    const w = Math.ceil(j * 0.64);
    p.box(13 - w, 13 + j, 2 * w + 6, 1, ink);
    p.box(14 - w, 13 + j, w, 1, "#ffe094");
    p.box(14, 13 + j, w + 4, 1, "#be7142");
    p.box(14 + Math.round(w * 0.7), 13 + j, 1, 1, c[2]);
    if (j >= 6)
      p.box(
        13 - Math.floor((j - 6) * 0.4),
        13 + j,
        1 + Math.floor((j - 6) * 0.8),
        1,
        "#563332",
      );
    if (j === 12 || j === 13) p.box(14 - w, 13 + j, 4, 1, c[2]);
  }
  p.box(2, 29, 26, 1, timber);
  p.box(13, 10, 1, 4, oak);
}
function crops(p: Pen, season: number, variant: number) {
  const greens = ["#98be4b", "#d1be49", "#ce8b31", "#a9ad94"],
    light = ["#e3ee6d", "#fff374", "#ffc742", "#e7e4ce"];
  p.box(1, 9, 28, 20, "#654025");
  p.box(2, 10, 26, 18, "#a66c38");
  for (let i = 3; i < 27; i += 4) {
    p.box(i + 2, 10, 1, 18, "#7f492d");
    for (let j = 12; j < 28; j += 3) {
      const r = hash(i, j, variant) % 3;
      p.box(i, j - 2, 2, 3, season === 3 ? "#87673c" : "#557331");
      p.box(i + 1, j - 2 - r, 2, 3, greens[season]);
      p.box(i, j - 2 - r, 2, 1, light[season]);
    }
  }
  for (const y of [9, 27]) {
    p.box(1, y, 28, 2, "#7b4527");
    p.box(1, y, 28, 1, "#ffcf81");
    for (let x = 1; x < 30; x += 9) {
      p.box(x, y - 2, 2, 5, timber);
      p.box(x, y - 2, 2, 1, cream);
    }
  }
}
function market(p: Pen, colors: string[]) {
  p.box(4, 26, 22, 4, timber);
  p.box(5, 25, 20, 3, oak);
  for (const x of [5, 23]) p.box(x, 17, 2, 12, "#673e2b");
  for (let i = 0; i < 6; i++) {
    const x = 3 + i * 4;
    p.box(x, 13, 4, 8, i % 2 ? colors[2] : chalk);
    p.box(x, 19, 4, 3, i % 2 ? colors[1] : "#e5b977");
    p.box(x, 22, 4, 1, ink);
    p.box(x, 14, 4, 1, i % 2 ? colors[3] : cream);
  }
  p.box(4, 12, 22, 1, ink);
  for (let x = 7; x < 24; x += 3)
    p.box(x, 24, 3, 2, x % 2 ? "#ffb634" : "#93bb48");
  p.box(6, 28, 18, 1, "#d68d41");
}
function well(p: Pen, colors: string[]) {
  p.oval(15, 27, 8, 3, ink);
  p.box(7, 23, 17, 5, "#736b6b");
  p.oval(15, 23, 8, 3, "#d2bf99");
  p.oval(15, 23, 6, 2, "#334963");
  p.box(12, 23, 6, 1, "#65bbc2");
  for (const x of [8, 20]) p.box(x, 14, 2, 12, timber);
  p.box(9, 17, 12, 2, oak);
  p.box(16, 18, 1, 5, "#f4bc60");
  roof(p, 5, 15, 20, 5, colors);
}
function dock(p: Pen, theme: number) {
  p.box(4, 23, 23, 7, "#4a3029");
  for (let i = 0; i < 6; i++) {
    p.box(5 + i * 4, 23, 3, 6, oak);
    p.box(5 + i * 4, 23, 1, 6, "#dea563");
  }
  p.box(6, 12, 2, 16, timber);
  p.box(21, 12, 2, 16, timber);
  p.box(10, 19, 6, 6, timber);
  p.box(11, 19, 4, 5, "#d49349");
  p.box(10, 21, 6, 1, timber);
  p.box(24, 13, 1, 15, ink);
  p.box(24, 12, 5, 3, tiles[theme][2]);
  roof(p, 3, 16, 22, 7, tiles[4]);
}
function tower(p: Pen, kind: number, lit: boolean, variant: number) {
  const light = lit ? "#ffe471" : "#86cdd2",
    main = kind === 19 ? "#364467" : variant % 2 ? "#718499" : "#a1b2b3";
  const height = kind === 19 ? 24 : 15;
  const y = 29 - height;
  p.box(4, y, 22, height + 1, "#283147");
  p.box(5, y, 14, height, main);
  p.box(19, y, 6, height, "#42516a");
  p.box(6, y - 1, 17, 2, "#e6e8d5");
  p.box(16, y - 4, 6, 3, "#617486");
  p.box(17, y - 4, 5, 1, "#c8d9d3");
  for (let j = y + 3; j <= 25; j += 4)
    for (const x of [6, 10, 14, 20, 23]) {
      const win =
        lit && hash(j, x, variant) % 3 === 0
          ? "#4c7281"
          : kind === 19 && lit
            ? "#55fff1"
            : light;
      p.box(x, j, 2, 3, "#254761");
      p.box(x, j, 2, 2, win);
    }
  p.box(10, 25, 5, 4, "#1f3448");
  p.box(11, 26, 3, 3, "#659cb0");
  p.box(8, 24, 9, 1, "#e7dac0");
}
function industry(p: Pen, kind: number, lit: boolean, variant: number) {
  const white = "#eff3df",
    steel = "#40506a",
    shade = "#8ba7ad",
    red = "#d44d37";
  if (kind === 18) {
    p.box(5, 28, 21, 2, steel);
    for (const x of [7, 20]) p.box(x, 19, 3, 10, steel);
    p.box(1, 12, 28, 13, steel);
    p.box(2, 12, 26, 12, "#b1e0df");
    for (let j = 13; j < 24; j += 4)
      for (let i = 3; i < 28; i += 5) {
        p.box(i, j, 4, 3, "#2a5694");
        p.box(i, j, 4, 1, "#407bc1");
        p.dot(i, j, "#8acff4");
      }
  } else if (kind === 17) {
    p.line(6, 29, 14, 6, steel);
    p.line(23, 29, 15, 6, steel);
    p.box(14, 3, 2, 26, steel);
    for (let j = 0; j < 4; j++) {
      p.box(13 - j * 2, 8 + j * 6, 4 + j * 4, 2, j % 2 ? white : red);
      p.line(13 - j * 2, 8 + j * 6, 16 + j * 2, 14 + j * 6, steel);
    }
    p.box(13, 3, 4, 2, red);
    p.box(8, 10, 14, 1, white);
  } else if (kind === 15) {
    p.box(6, 5, 3, 24, steel);
    p.box(6, 6, 12, 2, steel);
    p.box(6, 16, 12, 2, steel);
    p.box(11, 8, 9, 20, steel);
    p.box(12, 7, 6, 18, white);
    p.box(17, 8, 2, 15, shade);
    for (let i = 0; i < 5; i++)
      p.box(15 - Math.floor(i / 2), 3 + i, 1 + i, 1, red);
    p.box(13, 11, 4, 4, steel);
    p.box(13, 11, 3, 2, "#72cef9");
    p.box(9, 22, 3, 6, red);
    p.box(19, 22, 3, 6, red);
    p.box(2, 28, 26, 2, steel);
  } else if (kind === 13) {
    for (const x of [4, 15]) {
      p.box(x, 12, 11, 17, steel);
      p.box(x + 1, 12, 9, 16, shade);
      p.box(x + 2, 13, 4, 15, white);
      p.oval(x + 5, 12, 5, 2, white);
      p.box(x + 1, 17, 9, 3, red);
      p.box(x + 1, 25, 9, 1, steel);
    }
    p.box(3, 29, 24, 1, ink);
  } else if (kind === 14) {
    p.box(1, 18, 28, 11, steel);
    p.box(2, 19, 26, 9, "#8da6b6");
    p.box(4, 21, 14, 8, "#32496a");
    p.box(19, 9, 6, 20, white);
    p.box(16, 6, 12, 6, steel);
    p.box(17, 7, 10, 3, "#6bb7d7");
    p.box(19, 5, 6, 1, white);
    p.box(21, 3, 1, 4, steel);
    p.dot(21, 2, red);
    p.box(1, 29, 29, 3, steel);
    for (let x = 2; x < 29; x += 5) p.box(x, 30, 3, 1, white);
  } else if (kind === 16 || kind === 19) tower(p, kind, lit, variant);
  else {
    for (const x of [17, 23]) {
      p.box(x, 4, 5, 20, steel);
      p.box(x + 1, 4, 3, 16, "#a04e3c");
      for (let j = 0; j < 3; j++) p.box(x + 1, j * 5 + 5, 3, 2, white);
    }
    p.box(2, 17, 26, 13, ink);
    p.box(3, 18, 24, 11, kind === 12 ? "#698293" : "#b96448");
    for (const x of [2, 10, 18]) {
      for (let i = 0; i < 5; i++)
        p.box(x, 13 + i, 2 + i * 1.6, 1, i < 1 ? steel : shade);
      p.box(x + 2, 20, 6, 4, steel);
      p.box(x + 2, 20, 5, 2, lit ? "#ffdf6d" : "#91bcc6");
    }
    p.box(12, 25, 6, 4, steel);
    p.box(2, 18, 26, 1, white);
  }
}
function mill(p: Pen) {
  for (let j = 0; j < 17; j++) {
    const w = 4 + Math.floor(j / 5);
    p.box(15 - w, 12 + j, 2 * w, 1, timber);
    p.box(16 - w, 12 + j, w + 2, 1, cream);
    p.box(18, 12 + j, w - 4, 1, "#d2a365");
  }
  roof(p, 6, 12, 18, 8, tiles[0]);
  p.box(13, 22, 4, 7, timber);
  p.box(14, 23, 2, 6, oak);
  p.box(8, 29, 14, 1, ink);
}
function fountain(p: Pen, lit: boolean) {
  const stone = "#9b9288",
    shadow = "#575365",
    light = lit ? "#fcfbbe" : "#e6e6d0";
  p.oval(15, 25, 13, 5, shadow);
  p.oval(15, 23, 13, 5, stone);
  p.oval(15, 22, 13, 5, light);
  p.oval(15, 22, 11, 4, "#24648e");
  p.oval(15, 23, 10, 3, lit ? "#6ce4ec" : "#48b9ce");
  p.oval(15, 22, 4, 2, shadow);
  p.box(13, 14, 5, 9, stone);
  p.box(13, 14, 2, 8, light);
  p.oval(15, 15, 7, 3, shadow);
  p.oval(15, 14, 7, 2, light);
  p.oval(15, 14, 5, 1, "#41b9d2");
  p.box(14, 9, 3, 6, stone);
  p.box(14, 10, 1, 5, light);
  p.oval(15, 8, 2, 2, "#c28239");
  p.oval(14, 7, 1, 1, "#ffea85");
  for (const d of [-1, 1]) {
    p.line(15 + d * 5, 15, 15 + d * 7, 16, "#8ae6ea");
    p.box(15 + d * 7, 17, 1, 6, "#b1fcff");
    p.box(14 + d * 7, 22, 3, 1, "#edffff");
  }
}
function civic(
  p: Pen,
  kind: number,
  lit: boolean,
  season: number,
  theme: number,
) {
  const navy = "#29384a",
    grey = "#5c6476",
    gold = "#ffd170",
    mint = "#50d1b1",
    glass = lit ? "#ffe185" : "#99d8df";
  if (kind === park) {
    p.oval(15, 23, 14, 7, "#395430");
    p.oval(15, 22, 14, 7, "#7ca847");
    p.oval(15, 21, 12, 5, "#ded18d");
    p.oval(15, 21, 10, 4, "#7abf59");
    const leaves = ["#f0989b", "#318353", "#cd5e30", "#728c89"][season];
    for (const x of [6, 16, 23]) {
      const y = x === 16 ? 13 : 19;
      p.box(x - 1, y - 1, 3, 6, timber);
      p.box(x - 1, y - 1, 1, 5, oak);
      p.oval(x, y - 4, 5, 5, "#284937");
      p.oval(x - 1, y - 5, 5, 5, leaves);
      p.oval(
        x - 2,
        y - 7,
        3,
        2,
        ["#ffdcd1", "#acd558", "#ffbf4a", "#ecf6f4"][season],
      );
    }
    p.box(10, 25, 9, 3, timber);
    p.box(10, 24, 9, 2, "#eea458");
    for (const x of [7, 21, 23, 20, 8]) p.dot(x, 25 + (x % 3), cream);
    return;
  }
  if (kind === watchtower) {
    p.box(8, 10, 14, 20, ink);
    p.box(9, 11, 8, 18, "#c6b899");
    p.box(17, 11, 4, 18, "#91877c");
    for (let i = 0; i < 6; i++) {
      p.box(9, 12 + i * 3, 12, 1, "#7c7567");
      p.dot(i % 2 ? 12 : 15, 13 + i * 3, "#87765f");
    }
    p.box(5, 5, 20, 9, ink);
    p.box(6, 6, 13, 6, "#e4d6b6");
    p.box(19, 6, 5, 6, "#938578");
    for (let x = 5; x <= 23; x += 6) {
      p.box(x, 2, 4, 5, ink);
      p.box(x + 1, 3, 3, 4, "#e0d3af");
    }
    for (const x of [9, 15, 20]) p.box(x, 8, 2, 4, lit ? gold : ink);
    p.box(12, 17, 2, 4, ink);
    p.box(11, 24, 5, 5, ink);
    p.box(12, 25, 3, 4, timber);
    p.box(6, 28, 2, 2, grey);
    p.box(22, 28, 2, 2, grey);
    return;
  }
  if (kind === school) {
    cottage(p, 5, 1, theme, lit);
    p.box(10, 7, 10, 8, navy);
    p.box(11, 8, 8, 6, cream);
    p.box(14, 8, 1, 5, timber);
    p.box(13, 10, 1, 1, oak);
    p.box(16, 10, 2, 1, oak);
    p.box(12, 13, 6, 1, "#f6a654");
    p.box(2, 27, 6, 2, timber);
    p.box(2, 25, 6, 2, "#ffd464");
    return;
  }
  if (kind === clinic) {
    p.box(2, 14, 26, 16, navy);
    p.box(3, 15, 23, 14, "#f2f2d8");
    p.box(22, 15, 5, 14, "#87aaa9");
    for (const x of [4, 9, 16, 21]) windowAt(p, x, 17, lit);
    p.box(1, 11, 28, 4, "#21606b");
    p.box(1, 11, 27, 2, mint);
    p.box(9, 5, 12, 12, "#306276");
    p.box(10, 6, 10, 10, "#f9fff4");
    p.box(13, 7, 4, 8, "#16a283");
    p.box(11, 9, 8, 4, "#16a283");
    p.box(10, 22, 10, 8, grey);
    p.box(11, 23, 8, 6, glass);
    p.box(14, 23, 1, 6, navy);
    p.box(8, 22, 14, 1, mint);
    p.box(8, 29, 14, 2, "#9ca9a7");
    return;
  }
  if (kind === firehouse) {
    p.box(2, 13, 26, 17, ink);
    p.box(3, 14, 24, 15, "#ce5435");
    p.box(19, 5, 9, 24, ink);
    p.box(20, 6, 7, 23, "#aa452d");
    p.box(18, 4, 11, 3, navy);
    p.box(18, 4, 10, 1, cream);
    p.box(21, 9, 5, 5, ink);
    p.box(22, 10, 3, 3, glass);
    p.box(1, 12, 19, 3, "#75322c");
    p.box(1, 12, 19, 1, gold);
    p.box(4, 17, 14, 12, ink);
    for (let i = 0; i < 3; i++) p.box(5, 18 + i * 2, 12, 1, "#8a948e");
    p.box(6, 24, 10, 5, "#e93923");
    p.box(7, 24, 8, 2, glass);
    p.box(8, 23, 2, 1, "#5394ff");
    p.box(12, 23, 2, 1, gold);
    p.box(7, 28, 2, 2, ink);
    p.box(13, 28, 2, 2, ink);
    for (let i = 0; i < 7; i++) p.box(22, 16 + i * 2, 3, 1, cream);
    p.box(21, 16, 1, 13, cream);
    p.box(25, 16, 1, 13, cream);
    return;
  }
  if (kind === station) {
    p.box(1, 14, 28, 14, ink);
    p.box(2, 15, 26, 12, "#b95838");
    for (const x of [3, 8, 17, 22]) windowAt(p, x, 18, lit);
    roof(p, 0, 15, 30, 7, tiles[4]);
    p.box(10, 5, 10, 21, ink);
    p.box(11, 6, 8, 20, cream);
    roof(p, 8, 7, 14, 6, tiles[0]);
    p.oval(15, 12, 3, 3, navy);
    p.oval(15, 12, 2, 2, chalk);
    p.box(15, 10, 1, 3, ink);
    p.box(15, 12, 2, 1, ink);
    p.box(12, 20, 6, 7, navy);
    p.box(13, 21, 4, 6, glass);
    p.box(0, 26, 30, 2, grey);
    for (let x = 1; x < 30; x += 3) p.box(x, 28, 2, 4, timber);
    p.box(0, 28, 30, 1, "#ccc7ab");
    p.box(0, 30, 30, 1, "#ccc7ab");
  }
}
export function architecture(
  kind: number,
  theme: number,
  variant: number,
  age: number,
  lit: boolean,
  season: number,
  race = 0,
) {
  if (kind === temple) return shrine(race, lit);
  if (kind === library) return books(lit, race);
  if (kind === monument) return statue(race, variant % 2);
  if (kind >= projectStart) return landmark(kind, lit, season);
  // Other peoples keep their own way of building through every age.
  if (race && folkKinds.has(kind))
    return bitmap(["folk", race, kind, variant, +lit].join("/"), 30, 32, (p) =>
      folk(p, race, kind, variant, lit),
    );
  const home = dwelling(kind, age);
  if (home === "brick" || home === "apartments" || home === "highrise")
    return residences(kind, home, theme, variant, lit, season);
  const urban = age >= 9 && [3, 4, 5, 6, 7, 8].includes(kind);
  const style =
    kind === 2 || kind === park || (urban && (kind === 5 || kind === 7))
      ? season
      : 0;
  return bitmap(
    [
      "building",
      kind,
      home ?? (urban ? "city" : "village"),
      theme,
      variant,
      Number(lit),
      style,
    ].join("/"),
    30,
    32,
    (p) => {
      if (kind === 0) fountain(p, lit);
      else if (kind >= 21 && kind <= 26) civic(p, kind, lit, season, theme);
      else if (home === "tent") tent(p, tiles[theme]);
      else if (home === "hut") roundhouse(p, kind, variant, lit);
      else if (urban) utilities(p, kind, lit, theme, season);
      else if (kind === 2) crops(p, season, variant);
      else if (kind === 4) well(p, tiles[theme]);
      else if (kind === 7) market(p, tiles[theme]);
      else if (kind === 8) dock(p, theme);
      else if (kind === 20) mill(p);
      else if (kind >= 11) industry(p, kind, lit, variant);
      else cottage(p, kind, variant, theme, lit);
    },
  );
}
function vanes(phase: number) {
  return bitmap("vanes" + phase, 35, 35, (p) => {
    for (let arm = 0; arm < 4; arm++) {
      const a = (phase / 16 + arm) * Math.PI * 0.5,
        c = Math.cos(a),
        s = Math.sin(a);
      for (let i = 1; i < 17; i++) {
        p.box(17 + i * c, 17 + i * s, 2, 2, "#633c2f");
        if (i < 5 || i > 15) continue;
        for (let j = 1; j < 5; j++)
          p.box(
            17 + i * c - j * s,
            17 + i * s + j * c,
            1.5,
            1.5,
            i % 5 === 0 ? "#bb874f" : "#fff6d8",
          );
      }
    }
    p.oval(17, 17, 2, 2, timber);
    p.box(16, 16, 2, 2, "#fdda82");
  });
}
export function building(
  ctx: Context,
  t: Town,
  b: House,
  age: number,
  color: string,
  x: number,
  y: number,
  z: number,
  tick: number,
  lit: boolean,
  season: number,
) {
  const variant = hash(b.x, b.y, 5) % 3,
    kind = b.kind;
  const s = Math.min(4, z / 8),
    f =
      kind === 5
        ? 1.32
        : kind === 2
          ? 1.09
          : kind === 4
            ? 0.76
            : kind === 1
              ? 0.9
              : kind >= 11
                ? 1.04
                : 1;
  const scale =
    s * (age >= 8 && kind === 5 ? 1.08 : age >= 8 && kind === 1 ? 1 : f);
  const base = y + 4 * scale;
  const rect = (
    dx: number,
    dy: number,
    w: number,
    h: number,
    color: string,
  ) => {
    ctx.fillStyle = color;
    ctx.fillRect(
      Math.round(x + dx * scale),
      Math.round(base + dy * scale),
      Math.max(1, Math.round(w * scale)),
      Math.max(1, Math.round(h * scale)),
    );
  };
  const glow = lit && (age < 9 || t.economy.power > 0);
  if (kind === 0 && age < 4) {
    const size = tick % 5;
    rect(-7, -5, 14, 6, "#734c36");
    rect(-5, -6, 10, 6, "#3d3441");
    for (const i of [-5, -1, 3]) rect(i, -3, 3, 3, "#969389");
    rect(-4, -9 - size, 7, 6 + size, "#c94c25");
    rect(-2, -7 - size, 5, 5 + size, "#ff8f25");
    rect(-1, -6 - size / 2, 2, 4 + size / 2, "#fff785");
    rect(2, -13 - size * 2, 1, 2, "#ffdb70");
    return;
  }
  rect(-11, -5, 26, 6, "#19353747");
  rect(-4, -2, 20, 4, "#14312539");
  stamp(
    ctx,
    kind >= projectStart && kind < temple
      ? landmark(kind, glow, season, tick)
      : architecture(kind, t.culture, variant, age, glow, season, t.race),
    x,
    base,
    scale,
  );
  if (kind === 20)
    stamp(ctx, vanes(Math.floor(tick / 2) % 16), x, base - 2 * scale, scale);
  if (kind === 0) {
    const d = Math.floor(tick / 2) % 5;
    for (const dir of [-1, 1]) rect(dir * 7, -15 + d, 1, 2, "#effffc");
    rect(-2, -9, 5, 1, "#f0ffff");
  }
  if (kind === firehouse && tick % 16 < 5) rect(-6, -10, 2, 1, "#95ebff");
  if ((kind === 5 || kind === 6 || kind === watchtower) && !(t.race === 1 && kind === 5)) {
    const h = kind === 5 ? -37 : kind === 6 && age >= 9 ? -28 : -30;
    rect(0, h, 1, 10, ink);
    rect(1, h, 8, 5, ink);
    rect(1, h, 7, 4, color);
    rect(7, h + (tick % 8 < 4 ? 1 : 0), 3, 3, color);
    rect(2, h + 1, 2, 1, chalk);
    rect(0, h - 1, 1, 1, "#ffd060");
  }
  if (kind === 17 && tick % 16 < 8) rect(-1, -30, 2, 2, "#ff5155");
  if (
    ((kind === 11 || kind === 12) && t.economy.smog > 0) ||
    ((kind === 9 || kind === 10) && age >= 4 && age < 9 && variant !== 2)
  ) {
    for (let i = 0; i < 3; i++) {
      const step = (tick * 0.65 + i * 7 + b.x) % 22;
      rect(
        6 + step * 0.48,
        -(kind >= 11 ? 28 : kind === 10 ? 25 : 21) - step,
        2 + step * 0.19,
        2 + step * 0.14,
        kind >= 11 ? "#56627467" : "#fff1dd88",
      );
    }
  }
  if (b.hp < 60) {
    rect(-8, -11, 16, 2, "#49282d");
    rect(-8, -11, (16 * b.hp) / 100, 2, "#ff6952");
  }
}
