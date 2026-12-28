import { hash } from "../sim/math/rng";
import { bitmap, type Pen } from "./pixel";

const canopy = [
  ["#17452f", "#23643b", "#4b933e", "#80b93e", "#c6e455"], // linden
  ["#183e3a", "#235f44", "#308646", "#62ae48", "#a3d954"], // oak
  ["#183c40", "#235e50", "#318162", "#51a567", "#9ecd78"], // fir
  ["#513832", "#8f4530", "#c26028", "#eb9135", "#ffd665"], // fall
  ["#254252", "#386478", "#628d98", "#adced1", "#eef9ed"], // frosted
  ["#54374d", "#884364", "#c86e88", "#ef9b9f", "#ffdfc5"], // blossom
  ["#144743", "#206044", "#2c8841", "#49ba48", "#98dc43"], // tropical
  ["#484534", "#796035", "#b59333", "#efb93a", "#fff19b"], // gold
];
function trunk(p: Pen, cx: number, base: number, h: number) {
  p.box(cx - 1, base - h, 3, h, "#553f32");
  p.box(cx - 1, base - h, 1, h - 1, "#a8753e");
  p.box(cx - 2, base, 5, 1, "#3b4330");
  p.dot(cx - 2, base - 1, "#805133");
}
export function oak(variant: number, palette: number) {
  return bitmap("oak" + variant + ":" + palette, 24, 27, (p) => {
    const [a, b, c, d, e] = canopy[palette];
    const h = variant % 2;
    trunk(p, 11, 25, 12);
    p.line(11, 22, 5, 15, "#47312b");
    p.line(12, 21, 18, 15, "#47312b");
    const clouds = [
      [7, 15, 5, 4],
      [15, 15, 6, 4],
      [11, 17, 4, 4],
      [12, 11, 8, 6],
      [6, 11, 5, 4],
      [17, 10, 4, 4],
      [11, 6 + h, 6, 5],
    ];
    for (const [x, y, rx, ry] of clouds) p.oval(x, y, rx + 1, ry + 1, a);
    for (const [i, [x, y, rx, ry]] of clouds.entries()) {
      p.oval(x, y, rx, ry, b);
      p.oval(x - 1, y - 1, rx - 1, ry - 1, c);
      if (i !== 2) p.oval(x - 2, y - 2, rx - 2, Math.max(1, ry - 3), d);
      for (let j = 0; j < 8; j++) {
        const r = hash(i, j, variant + 8);
        const u = x - (rx >> 1) - 1 + (r % rx),
          v = y - ry + 1 + ((r >>> 7) % (ry + 1));
        p.box(u, v, 1 + (r % 2), 1, j < 2 ? e : j < 5 ? d : c);
      }
    }
    p.box(9, 2 + h, 4, 1, e);
    p.box(6, 4 + h, 3, 1, e);
    p.box(2, 9, 2, 1, e);
    p.dot(3, 12, e);
    p.dot(17, 6, d);
    p.box(13, 19, 2, 1, b);
    if (variant === 3)
      for (const [x, y] of [
        [5, 11],
        [10, 16],
        [15, 14],
        [14, 7],
      ]) {
        p.box(x, y, 2, 2, "#b13c2c");
        p.dot(x, y, "#ffab54");
      }
  });
}
export function pine(variant: number, snow: boolean) {
  return bitmap("fir" + variant + Number(snow), 20, 33, (p) => {
    const [a, b, c, d, e] = canopy[snow ? 4 : variant % 2 ? 2 : 1];
    trunk(p, 9, 31, 19);
    for (let row = 3; row >= 0; row--) {
      const y = 1 + row * 5,
        w = 4 + row + (variant % 2);
      const size = row + 7;
      for (let j = 0; j <= size; j++) {
        const k = Math.floor((j / size) * w);
        const v = y + j;
        p.box(9 - k, v, k * 2 + 2, 2, a);
        if (j > 0) p.box(10 - k, v, k * 2, 1, b);
        if (j > 1) p.box(10 - k, v, k + 1, 1, c);
        if (j > 2) p.box(10 - k, v, Math.ceil(k * 0.6), 1, d);
        if (j > 2 && j % 3 === 1) p.box(9 - k, v, 2, 1, e);
        if (snow && j < 5) p.box(9 - k, v, k + 1, 1, e);
      }
      for (let j = -w; j <= w; j += 3) p.box(9 + j, y + size + 1, 2, 2, a);
    }
    p.box(9, 0, 1, 5, e);
    p.dot(8, 4, d);
  });
}
export function palm(variant: number) {
  return bitmap("palm" + variant, 27, 30, (p) => {
    const flip = variant % 2 === 0 ? 1 : -1;
    for (let j = 0; j < 16; j++) {
      const x = 13 + Math.round(flip * Math.sin(j * 0.199) * 3);
      p.box(x - 1, 27 - j, 3, 2, "#64402d");
      p.box(x - 1, 27 - j, 2, 1, j % 3 ? "#c68a46" : "#945832");
    }
    for (const [k, end] of [
      [-1, 9],
      [1, 6],
      [-1, 16],
      [1, 17],
      [-1, 12],
      [1, 11],
    ]) {
      const len = end < 10 ? 8 : 12;
      for (let j = 0; j <= len; j++) {
        const x = 13 + k * j,
          y = Math.round(
            11 + ((end - 11) * j) / len - Math.sin((Math.PI * j) / len) * 5,
          );
        p.box(x, y, 1, j % 3 ? 4 : 3, "#195144");
        p.box(x, y - 1, 1, 3, k < 0 ? "#44963c" : "#277740");
        p.dot(x, y - 1, k < 0 ? "#a6d94b" : "#64ba41");
      }
    }
    p.box(10, 12, 4, 3, "#653a23");
    p.box(11, 12, 2, 1, "#e99539");
  });
}
// A granite massif is drawn in three depth planes. Vary the shoulders, snow
// line and facet breaks so adjacent peaks form a ridge instead of a row of cones.
function summit(p: Pen, seed: number, frost: boolean) {
  const palette = [
    "#3b4356",
    "#51546a",
    "#686677",
    "#888387",
    "#a59b93",
    "#c4b79b",
    "#ead7ad",
  ];
  const glacier = [
    "#486889",
    "#6082ab",
    "#7b9ebf",
    "#9fbed4",
    "#c7dce9",
    "#e3f5fe",
    "#ffffed",
  ];
  const face = (
    cx: number,
    cy: number,
    l: number,
    r: number,
    foot: number,
    shade: number,
  ) => {
    const height = foot - cy;
    const shift = (hash(cx, cy, seed) % 7) - 3;
    for (let y = cy; y <= foot; y++) {
      const i = y - cy,
        k = i / height;
      const branch = Math.sin(k * 7 + seed * 0.7) * 1.4;
      const u = hash(i >> 1, cx, seed);
      const west = Math.max(
        0,
        Math.round(cx - l * Math.pow(k, 0.82) - branch + Number((u & 7) > 4)),
      );
      const east = Math.min(
        39,
        Math.round(
          cx + r * Math.pow(k, 0.91) + branch + Number(((u >> 4) & 7) > 3),
        ),
      );
      const hinge =
        cx + Math.floor(k * shift + Math.sin(i * 0.46 + cx) * k * 1.8);
      const tooth = Math.round((hinge - west) * 0.47),
        hollow = Math.round((east - hinge) * 0.51);
      for (let x = west; x <= east; x++) {
        const n = hash(x >> 1, y >> 1, seed + cx);
        const ridge = x - hinge;
        const snow =
          frost &&
          (k <
            0.26 +
              0.19 * Math.sin(x * 0.83 + seed) +
              (n % 5) * 0.028 +
              Number(ridge > 0) * 0.14 ||
            (ridge === 0 && k < 0.68));
        let t = x < hinge ? 4 : 2;
        if (x < west + 2 || ridge === -1) t = 6;
        else if (ridge >= 0 && ridge < 2) t = 1;
        else if (ridge < -tooth && i > 6) t = 5;
        else if (ridge >= hollow && i > 5) t = 1;
        if (k > 0.66) t -= 1;
        if (n % 13 < 3) t -= 1;
        if (n % 17 === 0) t += 1;
        if (k > 0.83 && n % 8 < 4) t = 2;
        if (x === west || x === east || i === 0 || y === foot) t = 0;
        p.dot(
          x,
          y,
          (snow ? glacier : palette)[Math.max(0, Math.min(6, t - shade))],
        );
      }
    }
  };
  p.oval(20, 33, 19, 3, "#332e424a");
  const x = 15 + (hash(seed, 75, 52) % 11),
    y = 2 + (hash(seed, 11, 83) % 6);
  face(x < 21 ? 28 : 12, 9 + (seed % 6), 10, 11, 30, 1);
  face(x, y, x - 3, 37 - x, 32, 0);
  face(8 + (seed % 4), 18 + (seed % 5), 8, 10, 34, 0);
  face(29 - (seed % 4), 17 + ((seed * 7) % 8), 9, 11, 35, 1);
  for (let j = 0; j < 28; j++) {
    const q = hash(j, seed, 3234),
      a = 1 + (q % 36),
      b = 31 + ((q >>> 15) % 6);
    p.box(a, b, 1 + (q % 3), 1, palette[1 + ((q >> 8) & 3)]);
    if (q % 4 === 0) p.dot(a, b - 1, frost ? "#d9edf4" : "#cfbc97");
  }
}
export function rock(variant: number, peak: boolean, snow: boolean, ore = 0) {
  const w = peak ? 40 : 14,
    h = peak ? 37 : 11;
  return bitmap(
    "rock" + variant + ":" + Number(peak) + Number(snow) + ":" + ore,
    w,
    h,
    (p) => {
      if (peak) return summit(p, variant, snow);
      const slope = variant % 3,
        top = 2,
        mid = Math.floor(w * 0.52) - slope;
      for (let i = top; i < h - 1; i++) {
        const q = (i - top) / (h - top);
        const left = Math.round(mid * (1 - q)),
          right = Math.round(mid + (w - mid) * q);
        const edge =
          mid -
          Math.floor(q * w * 0.09) +
          Math.round(Math.sin(i * 0.5) * q * 2);
        const ice = snow && q < 0.35;
        p.box(left, i, right - left + 1, 1, "#454453");
        p.box(left + 1, i, right - left - 1, 1, ice ? "#829bb7" : "#686371");
        p.box(left + 1, i, edge - left, 1, ice ? "#e4f4f6" : "#98908a");
        p.box(
          left + 1,
          i,
          Math.max(1, Math.round((edge - left) * 0.41)),
          1,
          ice ? "#fafbec" : "#c6bb9a",
        );
        if (i % 5 === 0)
          p.box(
            edge,
            i,
            Math.max(1, (right - edge) * 0.5),
            1,
            ice ? "#bfd7e4" : "#827f83",
          );
        if (i % 6 === 1)
          p.box(
            left + 2,
            i,
            Math.floor(q * mid * 0.6),
            1,
            ice ? "#d5feff" : "#aea18d",
          );
      }
      p.box(2, h - 2, w - 4, 2, "#504b51");
      p.box(3, h - 3, w * 0.38, 2, "#847a72");
      if (ore)
        for (const [x, y] of [
          [4, 6],
          [8, 4],
          [9, 7],
        ]) {
          p.box(x, y, 3, 2, ore === 13 ? "#db8a24" : "#596276");
          p.box(x, y, 2, 1, ore === 13 ? "#ffe367" : "#cee1ee");
        }
    },
  );
}
export function undergrowth(kind: number, variant: number) {
  return bitmap("herb" + kind + ":" + variant, 12, 12, (p) => {
    const height = kind === 22 ? 7 : kind === 15 ? 6 : 3;
    if (kind === 26) {
      p.box(5, 2, 3, 10, "#407046");
      p.box(5, 1, 2, 9, "#82a541");
      p.box(2, 5, 2, 4, "#507638");
      p.box(3, 7, 3, 2, "#739834");
      p.box(9, 4, 2, 3, "#507638");
      p.box(7, 5, 3, 2, "#80a743");
      p.dot(6, 1, "#ffaf49");
      return;
    }
    for (let j = 0; j < 4; j++) {
      const r = hash(j, kind, variant);
      const x = j * 2 + 2,
        y = 11 - height - (r % 3);
      p.line(6, 11, x, y, kind === 20 ? "#9b8036" : "#407736");
      p.dot(x, y + 1, kind === 20 ? "#fff09b" : "#b5d95b");
      if (kind === 25 || kind === 14) {
        const c =
          kind === 14
            ? "#e74749"
            : ["#fffce7", "#ffd547", "#f8a0aa", "#a7b5ff"][variant % 4];
        p.box(x - 1, y - 1, 2, 2, c);
        p.dot(x, y - 1, "#fff5a7");
      } else if (kind === 29) p.box(x - 1, y, 3, 2, j % 2 ? "#e6b3f0" : "#8ff0d0");
      else if (kind === 22) p.box(x, y, 1, 3, j % 2 ? "#ab5a22" : "#f5d668");
      else if (kind === 15)
        p.box(x - 1, y, 3, 3, j % 2 ? "#3d9744" : "#8dcd42");
    }
  });
}

export function toadstool(variant: number) {
  return bitmap("toadstool" + variant, 20, 24, (p) => {
    const [cap, hi, low] = [
      ["#c8455a", "#f08a8c", "#7e2440"],
      ["#8449c6", "#c48ff0", "#47297a"],
      ["#e0894a", "#ffc987", "#8a4526"],
      ["#3f9fa8", "#93e6dc", "#1f5563"],
    ][variant % 4];
    p.box(7, 11, 6, 13, "#3b2a38");
    p.box(8, 11, 4, 12, "#efe2cf");
    p.box(11, 11, 1, 12, "#b9a694");
    p.box(6, 14, 8, 2, "#d8c7b4");
    p.oval(10, 8, 9, 6, "#2c1f30");
    p.oval(10, 7, 8, 5, cap);
    p.oval(8, 5, 5, 2, hi);
    p.box(2, 11, 17, 2, low);
    for (const [x, y] of [[5, 7], [12, 4], [14, 8], [9, 9]]) p.box(x, y, 2, 2, "#fff3e2");
  });
}
export function crystal(variant: number) {
  return bitmap("crystal" + variant, 20, 22, (p) => {
    const spire = (x: number, h: number, w: number) => {
      for (let i = 0; i < h; i++) {
        const r = Math.min(w, 1 + (i >> 1));
        p.box(x - r - 1, 21 - h + i, 2 * r + 2, 1, "#2b4a6b");
        p.box(x - r, 21 - h + i, r, 1, i % 5 ? "#c9f4fb" : "#ffffff");
        p.box(x, 21 - h + i, r, 1, "#6cb7d8");
      }
    };
    spire(5, 8 + (variant % 3) * 2, 2);
    spire(15, 10 + (variant % 2) * 3, 2);
    spire(10, 17 + (variant % 3), 3);
  });
}
export function acacia(variant: number) {
  return bitmap("acacia" + variant, 34, 28, (p) => {
    const s = variant % 2 ? 1 : -1;
    for (let i = 0; i < 16; i++) p.box(16 + Math.round((s * Math.max(0, i - 6)) / 3), 27 - i, 3, 1, i % 4 ? "#6f4a30" : "#8a6240");
    p.line(17, 17, 17 - s * 8, 9, "#6f4a30");
    p.line(18, 16, 18 + s * 7, 8, "#6f4a30");
    for (const [x, y, w] of [[17 - s * 7, 9, 9], [17 + s * 6, 7, 10], [17, 4, 11]]) {
      p.oval(x, y, w, 3, "#3d5a2a");
      p.oval(x, y - 1, w - 1, 2, "#7d9c3c");
      p.box(x - w + 4, y - 3, w, 1, "#b8cf62");
    }
  });
}
