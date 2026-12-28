import { gene } from "../sim/registry/genes";
import { darkness } from "../sim/solar";
import { bitmap, stamp, type Context } from "./pixel";
import type { Game, Trip } from "../sim/game";
import { hash } from "../sim/math/rng";
import { water } from "../sim/registry/materials";
import type { Camera } from "./camera";
import { races } from "../sim/registry/races";
import { clamp } from "../sim/world/world";
import { hue } from "./heraldry";
import { asleep } from "../sim/daily";
import { adultAge } from "../sim/entities/people";
import { complexions, manes, statures } from "./folk";

const fur = {
  a: "#382f39",
  b: "#865033",
  c: "#c57a40",
  d: "#e6ac61",
  e: "#fbf1ce",
  w: "#fffce6",
  f: "#9fa29c",
  g: "#596477",
  h: "#3e4558",
  i: "#eba944",
  j: "#b23b3a",
  k: "#242336",
  m: "#643020",
  n: "#624639",
  o: "#403638",
  p: "#b1b2c2",
  q: "#577a4b",
  s: "#2e8daa",
  t: "#8de5e6",
  u: "#e7d2ac",
  v: "#a9d06a",
};
const animals: Record<string, string[]> = {
  Светорог: [
    "................i.",
    "...............i..",
    "..............i...",
    "...........eeee...",
    "..........teeekee.",
    "..........teeeeep.",
    ".t.......tteee....",
    "tteeeeeeeeeee.....",
    ".teeeeeeeeee......",
    ".teepeeeepee......",
    "..ee.....ee.......",
    "..p.p....p.p......",
    "..i.i....i.i......",
  ],
  Мохнач: [
    ".......qq..q......",
    "....qqvvqqqvq.....",
    "..qqvvqqvvqqqqq...",
    ".qqvqqqqqqvqqqqq..",
    ".qqqqvvqqqqqqnnnn.",
    "qqnnqqqqqnnqnnnkno",
    "nnnnnnnnnnnnnnnnnn",
    "nonnnnnnnnnonnnnee",
    "nnnnonnnnnnnnnnne.",
    ".nnnnnnnnonnnnn...",
    ".nnn.nnn..nnn.nnn.",
    ".ooo.ooo..ooo.ooo.",
  ],
  Олень: [
    "..........b.b.b.b.",
    "...........bbb.b..",
    "............b.b...",
    "..........ddccc...",
    ".e........bcckcd..",
    "..dccccc.cccceeb..",
    "..cdeddccccbe.....",
    "..ccecdcccbbe.....",
    "..bbcccbbbbe......",
    "...bbeeebbb.......",
    "...b.b...bc.......",
    "...c.b...b.c......",
    "...a.a...a.a......",
  ],
  Волк: [
    "...........h..h..",
    "..........hphgh..",
    "gg.......hggkpf..",
    ".fggghghgggeeegk.",
    "..hgppgggggfe....",
    "...gggggggfe.....",
    "...hhhfffhh......",
    "....gh...gh......",
    "...h.g...h.g.....",
  ],
  Заяц: [
    ".....g..g.",
    ".....f.ff.",
    ".....u.u..",
    "....fffff.",
    "..fffpfkf.",
    "..fffffee.",
    "wefffee...",
    "..gg..gg..",
  ],
  Медведь: [
    "...........oo.oo.",
    "....oooo...noono.",
    "..oonnnnoonnnnno.",
    ".onnnnnnnnnobknn.",
    ".onnnnnnnnnnnbddo",
    ".onnnnnnnonoonno.",
    ".oonnnnoonooo....",
    "..oonnooonoo.....",
    "..oo.oo.oo.o.....",
    "..no.o..no.o.....",
    "..oo.o..oo.o.....",
  ],
  Овца: [
    "....ee.ww...e...",
    "..ewwwwwwwweee..",
    ".ewwwwwwwweeaaa.",
    ".wwwwwwwwweankaa",
    "..eeeeeeeeuannn.",
    "..ueueueuuua....",
    "...nn....nn.....",
    "...a.a...a.a....",
  ],
  Утка: [
    "........qqq..",
    ".......qkqqii",
    ".......eqqq..",
    ".e.....bbee..",
    "..effpfffbe..",
    "...ggggfee...",
    "....eeee.....",
  ],
  "Стая рыб": [
    "......sss.....",
    ".....tsssh....",
    "..t..sss.......",
    "...s......tss..",
    ".........tsssh.",
    "..sst..tt......",
    "..ttsh.........",
  ],
};
export function beast(kind: string, phase: number) {
  return bitmap("animal" + kind + phase, 20, 16, (p) => {
    if (kind === "Птица") {
      const d = [0, 2, 5, 2][phase];
      for (const i of [-1, 1]) {
        p.line(10, 9, 10 + 4 * i, 6 + d, "#384457");
        p.line(10 + 4 * i, 6 + d, 10 + 8 * i, 5 + d, "#384457");
        p.line(10, 8, 10 + 4 * i, 5 + d, "#fff8da");
        p.line(10 + 4 * i, 5 + d, 10 + 8 * i, 4 + d, "#fff8da");
      }
    } else if (kind === "Пчёлы") {
      for (let k = 0; k < 3; k++) {
        const x = 3 + 5 * k,
          y = 5 + ((phase + k * 3) % 5);
        p.box(x, y, 4, 2, "#503727");
        p.box(x + 1, y, 2, 2, "#ffdf34");
        p.box(x + 1, y - 2, 2, 2, "#fcfff2");
      }
    } else {
      const rows = animals[kind] ?? animals["Заяц"];
      const y = 16 - rows.length;
      p.rows(Math.floor((20 - rows[0].length) / 2), y, fur, rows);
      if (phase === 1 || phase === 3) {
        const c = p.c;
        if (
          kind === "Заяц" ||
          kind === "Волк" ||
          kind === "Олень" ||
          kind === "Медведь" ||
          kind === "Овца"
        ) {
          c.clearRect(0, 14, 20, 2);
          for (const x of [5, 11])
            p.line(x, 13, x + (phase === 1 ? 1 : -1), 15, fur.a);
        }
      }
    }
  });
}
export function villager(
  job: number,
  variant: number,
  color: string,
  crown: boolean,
  ill: boolean,
  step: number,
  elder: boolean,
  race = 0,
  bits = 0,
) {
  const look = bits & (gene.gills | gene.hide | gene.horns | gene.frail | gene.glow);
  return bitmap(
    ["person", job, variant, color, +crown, +ill, step, +elder, race, look].join("/"),
    13,
    18,
    (p) => {
      const skin = ill
        ? "#9aae60"
        : look & gene.gills ? "#58b9a6" : look & gene.hide ? "#a39a92" : look & gene.glow ? "#ffeaa0" : look & gene.frail ? "#f3dcdf" : complexions[race][variant];
      const hair = elder
        ? "#e6dfd1"
        : manes[race][variant];
      const cloth = job === 6 ? "#94a8b7" : color;
      const outline = "#302738";
      p.box(3, 8, 7, 7, outline);
      p.box(4, 9, 5, 5, cloth);
      p.box(4, 9, 2, 3, "#ffebc0");
      p.box(4, 12, 5, 1, "#703f29");
      p.box(3, 14 + step, 3, 3, outline);
      p.box(7, 15 - step, 3, 3, outline);
      p.box(3, 3, 7, 6, outline);
      p.box(4, 4, 5, 5, skin);
      p.box(3, 3, 7, 2, hair);
      p.box(3, 5, 2, 2, hair);
      p.dot(8, 6, outline);
      p.box(2, 10, 2, 3, skin);
      p.box(9, 10, 2, 2, skin);
      if (race === 1) {
        // Long hair and pointed ears.
        p.box(2, 4, 2, 8, hair);
        p.box(9, 4, 1, 3, hair);
        p.box(0, 4, 3, 1, skin);
        p.box(10, 4, 2, 1, skin);
        p.dot(0, 3, skin);
        p.dot(12, 3, skin);
        p.box(3, 4, 7, 1, "#e6c35c");
        p.dot(6, 4, "#7fe0a2");
      } else if (race === 2) {
        p.box(3, 8, 7, 4, hair);
        p.box(4, 12, 5, 1, hair);
        p.dot(6, 13, hair);
        p.box(5, 8, 3, 1, skin);
        p.box(3, 2, 7, 2, "#6c7480");
        p.box(4, 1, 5, 1, "#b9c2c6");
        p.dot(6, 4, "#eab544");
      } else if (race === 3) {
        p.box(5, 0, 3, 3, hair);
        p.box(4, 2, 5, 1, skin);
        p.box(2, 9, 2, 3, skin);
        p.box(9, 9, 2, 3, skin);
        p.dot(5, 8, "#fff6da");
        p.dot(8, 8, "#fff6da");
        p.dot(8, 6, "#d8342a");
        p.box(3, 7, 1, 2, "#3f5a2c");
      }
      if (race && job !== 6) {
        // Hats of the human trades would hide who this is.
      } else if (job === 0 || job === 7) {
        p.box(3, 2, 7, 2, "#ad6224");
        p.box(4, 1, 5, 2, "#f0b142");
        p.box(1, 4, 11, 1, "#ffe26b");
      } else if (job === 6 || job === 2) {
        p.box(3, 2, 7, 3, "#425371");
        p.box(4, 2, 5, 2, "#acc8ce");
        p.box(2, 4, 9, 1, "#6c7c93");
      } else if (job === 5) {
        p.box(3, 3, 8, 2, cloth);
        p.box(4, 2, 5, 1, cloth);
      } else if (job === 8) {
        p.box(2, 9, 3, 5, "#784635");
        p.box(2, 9, 3, 2, "#e9ac42");
        p.dot(3, 11, "#ffdc77");
        p.box(8, 11, 4, 3, "#315579");
        p.box(8, 11, 3, 2, "#fffbdf");
      }
      if (look & gene.horns) {
        for (const [x, d] of [[2, -1], [10, 1]]) {
          p.box(x - 1, 0, 3, 4, outline);
          p.box(x, 1, 1, 3, "#f7ecca");
          p.dot(x + d, 0, "#f7ecca");
        }
      }
      if (look & gene.gills) {
        p.dot(4, 7, "#246f6a");
        p.dot(6, 7, "#246f6a");
        p.box(1, 5, 2, 3, "#2f8f86");
      }
      if (crown) {
        p.box(3, 2, 7, 3, "#cc7424");
        for (const x of [3, 6, 9]) p.box(x, 0, 1, 3, "#ffdf58");
        p.box(3, 2, 7, 1, "#ffea75");
        p.dot(6, 3, "#e94150");
      }
      if (job <= 4 || job === 6) {
        p.box(10, 7, 1, 9, "#613522");
        if (job === 0) {
          p.box(10, 4, 3, 3, "#d6ac47");
          p.box(11, 3, 1, 3, "#ffdf60");
        } else if (job === 6) {
          p.box(10, 4, 1, 6, "#d5ebf0");
          p.box(9, 9, 3, 1, "#d9af5b");
        } else {
          p.box(9, 6, 4, 2, "#515d70");
          p.box(10, 5, 3, 2, "#c5cccd");
        }
      }
    },
  );
}
const boatColors = {
  a: "#422c32",
  b: "#8c4a30",
  c: "#d38b44",
  d: "#e9bd70",
  e: "#ffe9bf",
  f: "#fffcdf",
  g: "#a79e90",
  h: "#bccecd",
  r: "#cf4131",
};
export function sailing(theme: number) {
  return bitmap("ship" + theme, 32, 31, (p) => {
    p.rows(
      1,
      2,
      { ...boatColors, r: ["#ef5c34", "#4586dc", "#d2608a"][theme] },
      [
        ".............brrrrr...........",
        ".............brrrrrrr.........",
        ".............brrrrr...........",
        ".............b................",
        "...........ffb.f..............",
        "..........ffeb.ff.............",
        "..........ffeb.fff............",
        ".........fffeb.ffff...........",
        "........ffffeb.effff..........",
        ".......fffffeb.efffff.........",
        "......fffffeb..effffef........",
        ".....ffffffeb..efffffff.......",
        "....fffefffeb...efffffff......",
        "....ffeffffeb...effffefef.....",
        "...ffefffffeb...efffffefff....",
        "...feffffffeb...effffffefef...",
        "..feffffffheb...ehhhhhhhhhh...",
        "..ehhhhhhhheb.............b...",
        "..bbbbbbbbbbbb...........cb...",
        ".......c.....b...........b....",
        "....ggdc.....b.......aaabb....",
        "..aaaddcbbbbbbbbbaaaaccccba...",
        "aaaccccccccccccccddcccbbba....",
        "..abbbbbbbbbbccccccbbbbaa.....",
        "...aabcabcabbabbabbbaaa.......",
        ".....aaaaaaaaaaaaaaaa.........",
      ],
    );
  });
}
function vessel(
  theme: number,
  cargo: "cargo" | "aid" | "guards" | "fishing" | "steam",
  lit: boolean,
) {
  return bitmap("vessel/" + theme + cargo + Number(lit), 38, 26, (p) => {
    const hull = "#1e314a",
      trim = "#ffe5bb",
      cabin = "#fbf0d6",
      signal = lit ? "#ffe588" : "#6ac4dc";
    const flag = ["#df613c", "#3988d2", "#bc4768"][theme];
    // Hull, keel, bridge, radar mast and navigation lights.
    for (let i = 0; i < 6; i++) {
      p.box(
        1 + Math.floor(i / 2),
        17 + i,
        36 - i * 2,
        1,
        i === 3 ? "#cf4936" : hull,
      );
      if (i === 1)
        p.box(3, 17 + i, 31, 1, cargo === "aid" ? "#f4e7d5" : "#406080");
    }
    p.box(1, 16, 35, 1, trim);
    p.box(4, 8, 9, 8, hull);
    p.box(5, 9, 7, 7, cabin);
    p.box(3, 8, 11, 3, "#2b4964");
    for (let i = 4; i <= 12; i += 3) p.box(i, 9, 2, 1, signal);
    p.box(2, 7, 13, 1, trim);
    p.box(7, 1, 1, 6, hull);
    p.box(8, 2, 5, 2, flag);
    p.box(30, 12, 1, 5, hull);
    p.dot(30, 12, lit ? "#4efe87" : "#3eb977");
    if (cargo === "cargo") {
      for (let k = 0; k < 5; k++) {
        const x = 13 + (k % 3) * 6,
          y = k < 3 ? 12 : 8;
        p.box(x, y, 6, 4, hull);
        p.box(
          x,
          y,
          5,
          3,
          ["#db652b", "#3b94ac", "#ffcb54", "#e3b038", "#cd4844"][k],
        );
        p.box(x, y, 5, 1, "#ffffff59");
      }
    } else if (cargo === "steam") {
      for (const x of [15, 22]) {
        p.box(x, 4, 4, 12, hull);
        p.box(x, 6, 4, 6, flag);
        p.box(x + 1, 6, 1, 6, "#fff7ce");
      }
      p.box(13, 13, 17, 3, "#cfb797");
    } else if (cargo === "aid") {
      p.box(13, 11, 16, 5, cabin);
      p.box(19, 11, 2, 5, "#1b9d6d");
      p.box(17, 13, 6, 1, "#1b9d6d");
    } else if (cargo === "guards") {
      p.box(13, 13, 12, 3, "#86949c");
      p.box(17, 11, 5, 3, "#58707f");
      p.box(20, 11, 7, 1, hull);
    } else {
      p.line(17, 15, 21, 6, hull);
      p.line(19, 7, 29, 12, "#cf8d3e");
      p.box(23, 13, 6, 3, "#d78932");
    }
  });
}
function vehicle(mode: number) {
  return bitmap("vehicle" + mode, 32, 23, (p) => {
    if (mode === 3) {
      p.box(1, 10, 29, 5, "#365177");
      p.box(2, 9, 26, 4, "#e5eee4");
      p.box(26, 10, 5, 3, "#fcf8ed");
      p.box(2, 5, 3, 9, "#dd5239");
      p.box(13, 1, 4, 20, "#b8cfd9");
      p.box(14, 2, 3, 20, "#eef6ef");
      p.box(13, 20, 4, 2, "#ec6248");
      p.box(13, 1, 4, 2, "#ec6248");
      for (let x = 5; x < 28; x += 3) p.dot(x, 11, "#455673");
    } else {
      p.box(2, 11, 28, 9, "#333344");
      p.box(3, 10, 17, 8, mode === 1 ? "#b24839" : "#ea9f3a");
      p.box(3, 10, 17, 2, "#ffe197");
      p.box(21, 12, 7, 7, "#34718e");
      p.box(22, 12, 5, 3, "#b7e7ed");
      for (const x of [6, 15, 25]) {
        p.oval(x, 20, 2, 2, "#242637");
        p.dot(x, 20, "#cdd5cf");
      }
      if (mode === 1) {
        p.box(21, 6, 4, 6, "#474b55");
        p.box(20, 5, 6, 2, "#212b38");
      }
    }
  });
}
function caravan() {
  return bitmap("wagon", 26, 16, (p) => {
    p.box(1, 7, 15, 6, "#743b25");
    p.oval(8, 6, 7, 5, "#f9daa1");
    p.box(3, 6, 12, 4, "#fff3d7");
    p.box(12, 4, 2, 6, "#a18560");
    p.box(2, 9, 14, 2, "#cd8046");
    for (const x of [5, 13]) {
      p.oval(x, 13, 2, 2, "#483136");
      p.dot(x, 13, "#e5bb77");
    }
    p.box(16, 10, 7, 3, "#6c3929");
    p.box(20, 7, 3, 5, "#a65b3b");
    p.box(22, 7, 3, 2, "#643925");
    p.box(18, 12, 1, 4, "#512721");
    p.box(22, 12, 1, 4, "#512721");
  });
}
// The people in a cohort move only once per four simulation ticks. Keep the last
// projected movement on the graphics side so that it has no effect on saves.
const lastX = new Uint16Array(65536),
  lastY = lastX.slice(),
  starts = lastX.slice(),
  rows = lastX.slice();
let owner: Game | undefined,
  count = 0;
const motion = new WeakMap<Trip, { x: number; y: number; tick: number }>();
export function beginStep(g: Game) {
  const p = g.p;
  if ((g.tick + 1) % 3 === 0)
    for (const a of g.trips)
      motion.set(a, { x: a.x, y: a.y, tick: g.tick + 1 });
  if (g !== owner) {
    owner = g;
    count = 0;
    rows.fill(0);
  }
  for (let i = (g.tick + 1) % 4; i < p.count; i += 4) {
    lastX[i] = p.x[i];
    lastY[i] = p.y[i];
    starts[i] = (g.tick + 1) & 65535;
    rows[i] = 1;
  }
  // The player's own body steps twice as often as the crowd.
  const self = g.avatar?.slot;
  if (self !== undefined && (g.tick + 1) % 2 === 0) {
    lastX[self] = p.x[self];
    lastY[self] = p.y[self];
    starts[self] = (g.tick + 1) & 65535;
    rows[self] = 1;
  }
  count = p.count;
}
// Where the followed resident was drawn in this frame.
// Residents the player is about to set down somewhere else.
export const lifted = new Set<number>();
export const marked = { x: 0, y: 0, h: 1 };
export function drawPeople(
  ctx: Context,
  g: Game,
  c: Camera,
  time: number,
  animated: boolean,
  selected: number,
  drawTo: (baseline: number) => void,
) {
  const z = c.z,
    p = g.p;
  if (z < 1.25) return;
  const [lo, hi] = c.bounds();
  const size = clamp(z / 9, 0.3, 3.3);
  const stars = new Set(p.stars);
  const dark = darkness(g.w.c, time, c.x, c.y) > 0.45;
  const owned = new Set(g.relics.map((r) => r.holder));
  const famous = new Map(g.heroes.map((h) => [h.slot, h.fame]));
  let detail = 0;
  const figures: {
    i: number;
    nap: boolean;
    x: number;
    y: number;
    phase: number;
    depth: number;
  }[] = [];
  // Draw the tracked citizen on top even when the whole family is at home.
  for (let pass = 0; pass < p.count + Number(selected >= 0); pass++) {
    if (pass === selected) continue;
    const i = pass === p.count ? selected : pass;
    if (
      !p.hp[i] ||
      p.x[i] < lo.x - 3 ||
      p.x[i] > hi.x + 3 ||
      p.y[i] < lo.y - 3 ||
      p.y[i] > hi.y + 4
    )
      continue;
    const t = g.towns[p.town[i]];
    const nap = dark ? asleep(g, i) : undefined;
    // Whoever sleeps at home is behind the wall, unless the player follows them.
    if (nap?.indoors && i !== selected && !stars.has(i)) continue;
    const q = c.worldToScreen(p.x[i] + 0.5, p.y[i] + 0.5);
    if ((z < 3.6 || detail++ > 1400) && i !== selected && !stars.has(i)) {
      ctx.fillStyle = p.race[i] === 3 ? "#5f8a3a" : hue(g, t.nation);
      ctx.fillRect(q.x - 1, q.y - 2, 2, 3);
      continue;
    }
    const pace = i === g.avatar?.slot ? 2 : 3.6;
    const elapsed = ((g.tick - starts[i]) & 65535) + time - g.tick;
    const isMoving =
      animated &&
      g === owner &&
      rows[i] &&
      i < count &&
      elapsed < 4 &&
      Math.abs(lastX[i] - p.x[i]) <= 2 &&
      Math.abs(lastY[i] - p.y[i]) <= 2;
    if (isMoving) {
      const a = 1 - clamp(elapsed / pace, 0, 1);
      q.x += (lastX[i] - p.x[i]) * z * a;
      q.y += (lastY[i] - p.y[i]) * z * a;
    }
    const x = q.x + ((hash(i, 1, 7) % 4) - 2) * size,
      y = q.y + 2 * size;
    const phase = isMoving ? Math.floor(time + i) % 2 : 0;
    figures.push({
      i,
      nap: !!nap,
      x,
      y,
      phase,
      depth: i === selected ? Infinity : stars.has(i) ? Number.MAX_VALUE : y,
    });
  }
  // Interleave residents and buildings by the position of their feet. A
  // roof hides a person behind it, but never hides the one being followed.
  figures.sort((a, b) => a.depth - b.depth);
  for (const { i, nap, x, y, phase, depth } of figures) {
    drawTo(depth);
    const realm = g.towns[p.town[i]].nation,
      n = g.nations[realm];
    ctx.fillStyle = "#17243866";
    ctx.fillRect(
      Math.round(x - 4 * size),
      Math.round(y - size),
      Math.ceil(10 * size),
      Math.ceil(2 * size),
    );
    const child = p.age[i] < adultAge;
    const picture = villager(
      child ? 8 : p.job[i],
      hash(p.serial[i], 13, 3) % 4,
      hue(g, realm),
      n.king === i,
      !!p.sick[i],
      phase,
      p.age[i] >= 260 + races[p.race[i]].life / 2,
      p.race[i],
      p.gene[i],
    );
    const height =
      size *
      (p.gene[i] & gene.giant ? 1.32 : 1) *
      (child ? (p.age[i] < 24 ? 0.5 : 0.72) : 1) *
      statures[p.race[i]] *
      (n.knowledge >= 800 && i !== selected ? 0.78 : 1);
    const raised = lifted.has(i) ? Math.round(9 * size + Math.sin(time * 0.4 + i) * 2 * size) : 0;
    if (p.gene[i] & gene.glow && dark) {
      // Whole pixels around the body, so the light stays part of the drawing.
      const u = Math.max(1, Math.round(height));
      ctx.fillStyle = "#ffe884";
      for (let k = 0; k < 8; k++)
        if ((k + Math.floor(time / 5)) % 2)
          ctx.fillRect(Math.round(x + Math.cos(k * 0.785) * 9 * height), Math.round(y - 9 * height + Math.sin(k * 0.785) * 10 * height), u, u);
    }
    if (nap) {
      // Asleep: the figure lies on its side and breathes slowly.
      const breath = animated ? Math.round(Math.sin(time * 0.12 + i) * 0.5 * height) : 0;
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y - 3 * height));
      ctx.rotate(-Math.PI / 2);
      stamp(ctx, picture, 0, Math.round(6 * height) + breath, height);
      ctx.restore();
      if (z >= 5) {
        const u = Math.max(1, Math.round(height)),
          f = Math.floor((animated ? time * 0.25 : 0) + i) % 6;
        ctx.fillStyle = "#e8f2ff";
        const a = Math.round(x + (5 + f * 0.6) * height),
          b = Math.round(y - (9 + f) * height);
        ctx.fillRect(a, b, u * 3, u);
        ctx.fillRect(a + u, b + u, u, u);
        ctx.fillRect(a, b + u * 2, u * 3, u);
      }
    } else stamp(ctx, picture, x, y - raised, height);
    const cheer = p.mood[i];
    if (z >= 9 && !nap && !child && (cheer < 25 || (cheer >= 85 && p.serial[i] % 5 === 0))) {
      // A tear or a small note above the head tells the mood.
      const u = Math.max(1, Math.round(height)),
        a = Math.round(x + 4 * height),
        b = Math.round(y - 19 * height);
      ctx.fillStyle = "#17243a";
      ctx.fillRect(a - 1, b - 1, u * 3 + 2, u * 4 + 2);
      ctx.fillStyle = cheer < 25 ? "#7cc4ff" : "#ffe066";
      if (cheer < 25) {
        ctx.fillRect(a + u, b, u, u);
        ctx.fillRect(a, b + u, u * 3, u * 2);
        ctx.fillRect(a + u, b + u * 3, u, u);
      } else {
        ctx.fillRect(a + u, b, u * 2, u);
        ctx.fillRect(a + u, b, u, u * 4);
        ctx.fillRect(a, b + u * 2, u * 2, u * 2);
      }
    }
    const spell = p.markUntil[i] > g.tick ? p.mark[i] : 0;
    if (spell && z >= 5) {
      const u = Math.max(1, Math.round(height));
      ctx.fillStyle = spell === 1 ? "#ffe27a" : "#b06cf0";
      for (let k = 0; k < 4; k++) {
        const f = ((animated ? time : 0) * 0.5 + k * 4 + i) % 16;
        ctx.fillRect(Math.round(x + Math.cos(k * 1.57 + f * 0.2) * 7 * height), Math.round(y - (spell === 1 ? f : 16 - f) * 1.3 * height), u, u);
      }
    }
    if (i === selected) Object.assign(marked, { x, y, h: height });
    if (
      (p.hp[i] < 60 || p.hunger[i] > 15 || p.sick[i]) &&
      (z > 8 || i === selected)
    ) {
      const left = Math.round(x - 5 * height),
        top = Math.round(y - 20 * height);
      ctx.fillStyle = "#382940";
      ctx.fillRect(left - 1, top - 1, Math.round(10 * height) + 2, 4);
      ctx.fillStyle = p.sick[i]
        ? "#d6e83e"
        : p.hunger[i] > 15
          ? "#ffab3f"
          : "#ff6b56";
      ctx.fillRect(
        left,
        top,
        Math.max(1, Math.round((p.hp[i] * height) / 10)),
        2,
      );
    }
    if (p.cargo[i]) {
      ctx.fillStyle =
        ["", "#ffdc4e", "#b06d37", "#ccc6ab", "#88b4cd", "#f9a337"][
          p.cargo[i]
        ] ?? "#ffd566";
      ctx.fillRect(
        Math.round(x - 5 * size),
        Math.round(y - 8 * size),
        Math.ceil(3 * size),
        Math.ceil(4 * size),
      );
    }
    if (owned.has(p.serial[i]) && z >= 4) {
      const u = Math.max(1, Math.round(height)),
        a = Math.floor(time / 4 + i) % 6;
      ctx.fillStyle = a < 3 ? "#fff2a0" : "#ffc93c";
      ctx.fillRect(Math.round(x - 7 * height), Math.round(y - 13 * height), u, u * 3);
      ctx.fillRect(Math.round(x - 8 * height), Math.round(y - 12 * height), u * 3, u);
    }
    const fame = famous.get(i);
    if (fame !== undefined && z >= 4) {
      // A hero carries a bright blade and a golden badge.
      const px = Math.max(1, Math.round(height)),
        u = Math.round(x + 5 * height),
        v = Math.round(y - 17 * height);
      ctx.fillStyle = "#1c1822";
      ctx.fillRect(u - 1, v - 1, px + 2, px * 9 + 2);
      ctx.fillStyle = "#e8fbff";
      ctx.fillRect(u, v, px, px * 7);
      ctx.fillStyle = "#ffc93c";
      ctx.fillRect(u - px, v + px * 7, px * 3, px);
      const top = Math.round(y - 23 * height);
      for (let k = 0; k <= Math.min(3, fame >= 160 ? 3 : fame >= 80 ? 2 : fame >= 30 ? 1 : 0); k++) {
        ctx.fillStyle = "#5a3410";
        ctx.fillRect(Math.round(x - 4 * height) + k * (px + 2) * 2 - 1, top - 1, px * 2 + 2, px * 2 + 2);
        ctx.fillStyle = "#ffd75a";
        ctx.fillRect(Math.round(x - 4 * height) + k * (px + 2) * 2, top, px * 2, px * 2);
      }
    }
    if (stars.has(i) || i === selected) {
      const active = i === selected;
      const mid = Math.round(x),
        top = Math.round(y - 21 * height) - (active ? 13 : 9);
      for (let row = 0; row < (active ? 4 : 3); row++) {
        const dx = (active ? 7 : 5) - row * 2;
        ctx.fillStyle = "#162037";
        ctx.fillRect(mid - dx - 1, top + row * 2 - 1, dx * 2 + 3, 5);
        ctx.fillStyle = active ? "#fffde6" : "#ffc247";
        ctx.fillRect(mid - dx, top + row * 2, dx * 2 + 1, 2);
      }
      if (active) {
        const r = Math.round(8 * height) + 2;
        for (const k of [-1, 1]) {
          const a = mid + k * r,
            b = Math.round(y - 5 * height);
          ctx.fillStyle = "#182034";
          ctx.fillRect(a - 2, b - 3, 6, 10);
          ctx.fillStyle = "#fff9dc";
          ctx.fillRect(a, b - 2, 2, 7);
        }
      }
    }
  }
}
export function drawCritters(ctx: Context, g: Game, c: Camera, time: number) {
  const z = c.z;
  if (z < 1.9) return;
  const size = clamp(z / 8, 0.27, 3.3);
  for (const [i, a] of g.animals.entries()) {
    const { x, y } = c.worldToScreen(a.x + 0.5, a.y + 0.5);
    if (x < -80 || x > c.w + 80 || y < -40 || y > c.h + 100) continue;
    const flies = a.kind === "Птица" || a.kind === "Пчёлы",
      swims = a.kind === "Стая рыб" || a.kind === "Утка";
    if (!swims) {
      ctx.fillStyle = flies ? "#26374a45" : "#25373559";
      ctx.fillRect(
        Math.round(x - 4 * size),
        Math.round(y),
        Math.round(10 * size),
        Math.ceil(2 * size),
      );
    }
    const f =
      a.kind === "Мохнач" ? 1.5 : a.kind === "Светорог" ? 1.2 :
      a.kind === "Пчёлы" || a.kind === "Заяц"
        ? 0.72
        : a.kind === "Утка"
          ? 0.88
          : 1;
    stamp(
      ctx,
      beast(a.kind, Math.floor((time + i * 11) / 2.5) % 4),
      x,
      y + (flies ? -18 + Math.sin(time * 0.13 + i) * 5 : 2) * size,
      size * f,
    );
  }
}
export function drawTransport(
  ctx: Context,
  g: Game,
  c: Camera,
  a: Trip,
  time: number,
  lit: boolean,
) {
  const prev = motion.get(a);
  const ratio = prev && time > 0 ? 1 - clamp((time - prev.tick) / 3, 0, 1) : 0;
  const dx = prev ? a.x - prev.x : 0,
    dy = prev ? a.y - prev.y : 0;
  const { x, y } = c.worldToScreen(
      a.x + 0.5 - dx * ratio,
      a.y + 0.5 - dy * ratio,
    ),
    z = c.z;
  if (x < -90 || x > c.w + 90 || y < -90 || y > c.h + 90) return;
  const size = clamp(z / 8, 0.32, 3.2);
  const boat =
    (a.kind.includes("Флот") || a.kind === "Рыбаки" || a.kind === "Корабль") &&
    (a.seaLeg
      ? a.route.length >= a.seaLeg[0] && a.route.length <= a.seaLeg[1]
      : water(g.w.read(a.x, a.y)));
  if (a.mode === 3) {
    ctx.fillStyle = "#18233a4f";
    ctx.fillRect(
      Math.round(x + size * 2),
      Math.round(y + size * 6),
      Math.ceil(17 * size),
      Math.ceil(3 * size),
    );
  }
  const mirror = dx < 0;
  if (mirror) {
    ctx.save();
    ctx.translate(Math.round(x) * 2, 0);
    ctx.scale(-1, 1);
  }
  if (boat) {
    ctx.fillStyle = "#e1fff0ab";
    for (let j = 0; j < 4; j++) {
      const phase = (time + j * 6) % 24;
      ctx.fillRect(
        Math.round(x + (phase - 21) * size),
        Math.round(y + (Math.sin(phase) + j - 1) * size),
        Math.max(2, Math.ceil(5 * size)),
        Math.max(1, Math.round(size)),
      );
    }
    const origin = g.towns[a.source],
      k = g.nations[origin.nation].knowledge;
    const cargo = a.aid
      ? "aid"
      : a.kind === "Рыбаки"
        ? "fishing"
        : a.kind.includes("Армия")
          ? "guards"
          : k < 1000
            ? "steam"
            : "cargo";
    stamp(
      ctx,
      k >= 800 ? vessel(origin.culture, cargo, lit) : sailing(origin.culture),
      x,
      y + (4 + Math.sin(time * 0.38)) * size,
      size,
    );
  } else if (a.mode) {
    if (a.mode === 1 && time > 0) {
      ctx.fillStyle = "#f3ebd999";
      for (let j = 0; j < 4; j++) {
        const d = (time * 0.9 + j * 4) % 16;
        ctx.fillRect(
          Math.round(x + (7 - d) * size),
          Math.round(y - (17 + d * 0.6) * size),
          Math.ceil(size * (2 + d * 0.25)),
          Math.ceil(3 * size),
        );
      }
    }
    stamp(ctx, vehicle(a.mode), x, y + size * (a.mode === 3 ? -2 : 2), size);
  } else if (!a.kind.includes("Армия"))
    stamp(ctx, caravan(), x, y + 2 * size, size);
  if (mirror) ctx.restore();
}
