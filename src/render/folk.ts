import type { Pen } from "./pixel";

// Homes of the other peoples, on the same 30 × 32 sheet and baseline as the
// ordinary cottages. Kinds: 1 hut, 9 house, 10 manor, 3 store, 5 hall, 6 barracks.
export const folkKinds = new Set([1, 3, 5, 6, 9, 10]);
const ink = "#2c2530",
  lamp = "#ffe27a",
  dim = "#5b86a0";

const bark = ["#4b3226", "#7a4f33", "#a8764a", "#d2a26a"];
const birch = ["#5d6560", "#a9b0a2", "#dfe3cf", "#fbf8e6"];
const leaves = [
  ["#1c4a37", "#2b7148", "#46a05a", "#8fd16b"],
  ["#1d4d4a", "#2a7a68", "#4bae88", "#a5e0a0"],
  ["#3b4f22", "#5f7e2c", "#93ab3c", "#d6d765"],
];
function crown(p: Pen, x: number, y: number, w: number, h: number, c: string[]) {
  p.oval(x, y, w + 1, h + 1, ink);
  p.oval(x, y, w, h, c[0]);
  p.oval(x - 1, y - 1, w - 1, h - 1, c[1]);
  p.oval(x - 2, y - 2, Math.max(1, w - 4), Math.max(1, h - 3), c[2]);
  p.oval(x - Math.ceil(w / 2), y - Math.ceil(h / 2), Math.max(1, w >> 2), 1, c[3]);
  for (let i = 0; i < w; i += 3) p.dot(x - w + 2 + i * 2, y + ((i * 5) % h) - (h >> 1), c[3]);
}
function lantern(p: Pen, x: number, y: number, lit: boolean) {
  p.box(x, y - 1, 1, 1, ink);
  p.box(x, y, 2, 2, lit ? lamp : "#d9b767");
}
function elven(p: Pen, kind: number, variant: number, lit: boolean) {
  const grand = kind === 10 || kind === 5,
    wood = grand ? birch : bark,
    green = leaves[kind === 5 ? 1 : variant];
  const w = grand ? 8 : 6,
    x = 15 - (w >> 1);
  // Roots, trunk and a rounded doorway.
  p.box(x - 3, 28, w + 6, 3, ink);
  p.box(x - 2, 28, w + 4, 2, wood[0]);
  p.box(x - 1, 14, w + 2, 15, ink);
  p.box(x, 14, w, 15, wood[1]);
  p.box(x, 14, 2, 15, wood[3]);
  p.box(x + 2, 14, 2, 15, wood[2]);
  p.box(13, 24, 4, 6, ink);
  p.box(14, 25, 2, 5, lit ? lamp : wood[0]);
  p.dot(14, 24, wood[3]);
  if (kind === 5) {
    // White arcade around the oldest tree.
    for (const a of [3, 8, 20, 25]) {
      p.box(a, 19, 3, 11, ink);
      p.box(a, 19, 2, 11, birch[2]);
      p.box(a, 19, 1, 11, birch[3]);
    }
    p.box(1, 17, 28, 3, ink);
    p.box(2, 17, 26, 1, birch[3]);
    p.box(2, 18, 26, 1, "#e6c35c");
    crown(p, 15, 9, 13, 7, green);
    crown(p, 7, 12, 5, 3, green);
    crown(p, 23, 12, 5, 3, green);
  } else if (kind === 10) {
    crown(p, 15, 9, 12, 8, green);
    p.box(4, 17, 22, 2, ink);
    p.box(5, 17, 20, 1, birch[2]);
  } else if (kind === 9) {
    crown(p, 15, 9, 10, 7, green);
    p.box(4, 18, 22, 2, ink);
    p.box(5, 18, 20, 1, bark[3]);
    for (const a of [5, 23]) p.box(a, 15, 1, 3, bark[2]);
  } else if (kind === 6) {
    crown(p, 13, 10, 9, 6, green);
    // Archery butt with a bow beside it.
    p.oval(24, 24, 4, 4, ink);
    p.oval(24, 24, 3, 3, "#f3e7c4");
    p.oval(24, 24, 1, 1, "#c8412f");
    p.box(23, 28, 3, 3, bark[1]);
    p.line(4, 20, 3, 25, bark[3]);
    p.line(3, 25, 4, 29, bark[3]);
    p.line(4, 20, 4, 29, "#f6f1dc");
  } else if (kind === 3) {
    crown(p, 15, 11, 8, 5, green);
    for (const a of [3, 22]) {
      p.box(a, 24, 6, 6, ink);
      p.box(a + 1, 25, 4, 4, "#c98f45");
      p.box(a + 1, 24, 4, 1, a === 3 ? "#d8443a" : "#8fd16b");
    }
  } else crown(p, 15, 10, 8, 7, green);
  for (const [u, v] of grand ? [[9, 11], [20, 10], [15, 6]] : [[11, 11], [18, 9]]) {
    p.box(u, v, 3, 3, ink);
    p.box(u, v, 2, 2, lit ? lamp : dim);
  }
  lantern(p, 5, 20, lit);
  lantern(p, 24, kind === 6 ? 17 : 20, lit);
}

const granite = ["#3b3d46", "#666a74", "#8f939b", "#bcc0c2"];
const gold = "#eab544";
function blocks(p: Pen, x: number, y: number, w: number, h: number) {
  p.box(x - 1, y - 1, w + 2, h + 2, ink);
  p.box(x, y, w, h, granite[2]);
  p.box(x + w - 4, y, 4, h, granite[1]);
  p.box(x, y, w, 1, granite[3]);
  for (let j = 3; j < h; j += 4) {
    p.box(x, y + j, w, 1, granite[1]);
    for (let i = (j >> 2) & 1 ? 2 : 5; i < w; i += 6) p.box(x + i, y + j - 2, 1, 2, granite[1]);
  }
}
function roundDoor(p: Pen, x: number, y: number, r: number, lit: boolean) {
  p.oval(x, y, r + 1, r + 1, ink);
  p.oval(x, y, r, r, gold);
  p.oval(x, y, r - 1, r - 1, "#6d3b24");
  p.box(x, y - r + 1, 1, 2 * r - 1, "#8f5632");
  p.dot(x + 1, y, lit ? lamp : gold);
}
function dwarven(p: Pen, kind: number, variant: number, lit: boolean) {
  if (kind === 1) {
    // A turf-roofed burrow with a round door.
    p.oval(15, 26, 12, 9, ink);
    p.oval(15, 26, 11, 8, granite[1]);
    p.oval(14, 25, 10, 7, granite[2]);
    p.oval(15, 20, 9, 3, ["#3f7a3c", "#5d8f3b", "#7f8f3d"][variant]);
    p.oval(13, 19, 5, 1, "#9cc451");
    p.box(3, 30, 25, 2, "#00000000");
    p.box(21, 11, 4, 8, ink);
    p.box(22, 12, 2, 7, granite[3]);
    roundDoor(p, 13, 26, 4, lit);
    p.box(20, 24, 3, 3, ink);
    p.box(20, 24, 2, 2, lit ? lamp : dim);
    return;
  }
  const hall = kind === 5,
    tall = hall ? 19 : kind === 10 ? 16 : 13,
    top = 30 - tall;
  blocks(p, 4, top, 22, tall);
  // Stepped gable.
  const steps = hall ? 4 : 3;
  for (let i = 0; i < steps; i++) {
    const w = 24 - i * 6;
    p.box(15 - w / 2 - 1, top - 3 - i * 3, w + 2, 4, ink);
    p.box(15 - w / 2, top - 2 - i * 3, w, 3, i % 2 ? granite[2] : granite[1]);
    p.box(15 - w / 2, top - 2 - i * 3, w, 1, i === steps - 1 || hall ? gold : granite[3]);
  }
  if (kind === 6) {
    p.box(11, 22, 8, 8, ink);
    p.box(12, 23, 6, 7, "#5a3324");
    for (const x of [7, 23]) {
      p.oval(x, 22, 3, 3, ink);
      p.oval(x, 22, 2, 2, "#b33a2c");
      p.dot(x, 22, gold);
    }
    p.line(12, 17, 18, 12, granite[3]);
    p.line(18, 17, 12, 12, granite[3]);
  } else if (kind === 3) {
    p.box(9, 20, 12, 10, ink);
    p.box(10, 21, 10, 9, "#5a3324");
    for (const x of [10, 15]) {
      p.oval(x + 2, 27, 2, 2, "#c98543");
      p.box(x, 27, 5, 1, granite[0]);
    }
  } else roundDoor(p, 15, 25, hall ? 5 : 4, lit);
  if (hall) {
    // Forge light behind the pillars.
    for (const x of [5, 22]) {
      p.box(x, 14, 4, 16, ink);
      p.box(x, 14, 3, 16, granite[3]);
      p.box(x, 14, 3, 2, gold);
      p.box(x, 28, 3, 2, gold);
    }
    p.box(13, 13, 4, 4, ink);
    p.box(13, 13, 3, 3, lit ? "#ff9a3c" : "#e06b2a");
  } else {
    for (const x of [6, 22]) {
      if (kind === 6) continue;
      p.box(x, top + 4, 3, 4, ink);
      p.box(x, top + 4, 2, 3, lit ? lamp : dim);
    }
    if (kind !== 3) {
      p.box(23, 4, 4, top - 3, ink);
      p.box(24, 5, 2, top - 5, granite[1]);
    }
  }
}

const hide = [
  ["#5b3524", "#8c5a34", "#b98246", "#dcab69"],
  ["#4d3a2c", "#77604a", "#a08a68", "#cdb98f"],
  ["#5a2b25", "#8a4532", "#b56a3f", "#dd9a5c"],
];
const bone = "#efe3c2";
function spike(p: Pen, x: number, y: number, h: number) {
  p.box(x, y - h, 1, h, bone);
  p.dot(x + 1, y - 1, "#b9a67c");
}
function orcish(p: Pen, kind: number, variant: number, lit: boolean) {
  const c = hide[variant],
    hall = kind === 5;
  if (kind === 1 || hall) {
    const w = hall ? 13 : 10,
      h = hall ? 23 : 17;
    for (let j = 0; j < h; j++) {
      const s = Math.max(1, Math.round((w * (j + 2)) / h));
      p.box(15 - s - 1, 30 - h + j, 2 * s + 2, 1, ink);
      p.box(15 - s, 30 - h + j, 2 * s, 1, c[1]);
      p.box(15 - s, 30 - h + j, Math.ceil(s * 0.9), 1, c[2]);
      p.box(15 - s, 30 - h + j, 1, 1, c[3]);
      if (j % 6 === 4) p.box(15 - s, 30 - h + j, 2 * s, 1, c[0]);
    }
    p.line(15, 31 - h, 11, 26 - h, "#6e472e");
    p.line(15, 31 - h, 19, 26 - h, "#6e472e");
    p.box(12, 22, 6, 8, ink);
    p.box(13, 23, 4, 7, lit ? "#ff9b3f" : "#2b1a1c");
    if (hall) {
      // Great horns over the entrance.
      for (const s of [-1, 1]) {
        p.line(15 + s * 4, 20, 15 + s * 10, 16, bone);
        p.line(15 + s * 10, 16, 15 + s * 11, 11, bone);
        p.line(15 + s * 4, 21, 15 + s * 10, 17, "#c2ae80");
      }
    } else spike(p, 6, 30, 5);
    spike(p, 24, 30, hall ? 9 : 5);
    return;
  }
  if (kind === 6) {
    // Palisade with a red gate.
    for (let x = 2; x < 28; x += 3) {
      const h = 14 + ((x * 7) % 4);
      p.box(x - 1, 30 - h, 4, h, ink);
      p.box(x, 30 - h, 2, h, "#8a5b38");
      p.box(x, 30 - h, 1, h, "#b98050");
      p.dot(x, 29 - h, bone);
    }
    p.box(2, 21, 26, 2, "#4f2f22");
    p.box(11, 19, 8, 11, ink);
    p.box(12, 20, 6, 10, "#a32f26");
    p.box(12, 20, 6, 1, "#d8573a");
    p.box(14, 23, 2, 3, bone);
    return;
  }
  const h = kind === 10 ? 13 : 10,
    top = 30 - h;
  p.box(3, top, 24, h + 1, ink);
  p.box(4, top, 22, h, kind === 10 ? "#7b7168" : "#7a4d31");
  for (let x = 4; x < 26; x += 4) p.box(x, top, 1, h, kind === 10 ? "#968a7c" : "#a06c43");
  for (let j = 0; j < 8; j++) {
    p.box(1 + j, top - j, 28 - 2 * j, 1, ink);
    p.box(2 + j, top - j, 26 - 2 * j, 1, j % 3 === 2 ? c[0] : c[2]);
    p.box(2 + j, top - j, 3, 1, c[3]);
  }
  for (const x of [5, 12, 19, 25]) spike(p, x, top - 2, 6);
  p.box(12, 22, 6, 8, ink);
  p.box(13, 23, 4, 7, kind === 3 ? "#c39345" : lit ? "#ff9b3f" : "#301d1d");
  if (kind === 10) for (const x of [6, 22]) {
    p.box(x, 21, 3, 3, ink);
    p.box(x, 21, 2, 2, lit ? "#ffb14d" : "#40343a");
  }
}
export function folk(p: Pen, race: number, kind: number, variant: number, lit: boolean) {
  [undefined, elven, dwarven, orcish][race]?.(p, kind, variant, lit);
}
// Everything that tells one people from another at the size of a resident.
export const statures = [1, 1.08, 0.84, 1.12];
export const complexions = [
  ["#ffce8d", "#da9458", "#b57548", "#f6be84"],
  ["#ffe3c2", "#f3cfa6", "#ecd8c6", "#ffd9b0"],
  ["#f2ae80", "#d99263", "#eab48c", "#c98056"],
  ["#86a94d", "#6d933f", "#94ad62", "#5c8445"],
];
export const manes = [
  ["#4f3026", "#b15b2a", "#332c35", "#7a4931"],
  ["#f5de8e", "#dfe6e0", "#d0a850", "#9fc07a"],
  ["#c5572b", "#7d4124", "#bd8d4b", "#94949a"],
  ["#221d25", "#3a2320", "#2b2b33", "#50251f"],
];
