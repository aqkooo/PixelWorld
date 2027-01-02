import { noise } from "../math/noise";
import { hash } from "../math/rng";
import { materials, water } from "../registry/materials";
import { lastEra } from "../registry/eras";
import { earth, valley } from "./atlas";
import { wilds } from "./wilds";
export const templates = [
  "Континенты",
  "Архипелаг",
  "Пангея",
  "Внутреннее море",
  "Холст",
  "Атолл",
  "Планета Земля",
  "Речная долина",
  "Два материка",
  "Кольцо",
  "Оазисы",
  "Фьорды",
];
export const sizes = [512, 1024, 2048, 4096, 8192, 10000];
export type WorldConfig = {
  width: number;
  height: number;
  seed: number;
  template: number;
  startEra?: number;
  rich?: boolean;
};
export const clamp = (a: number, b = 0, c = 255) => Math.min(c, Math.max(b, a));
export function validate(c: WorldConfig) {
  if (
    ![c.width, c.height].every(
      (x) => Number.isInteger(x) && x >= 256 && x <= 10000,
    ) ||
    !Number.isSafeInteger(c.seed) ||
    !Number.isInteger(c.template) ||
    !templates[c.template] ||
    !Number.isInteger(c.startEra ?? 0) ||
    (c.startEra ?? 0) < 0 ||
    (c.startEra ?? 0) > lastEra
  )
    throw Error("Размер 256–10000, сид и шаблон должны быть целыми");
}
export function biome(m: number, t: number, h: number) {
  if (m === 21 || m === 28) return 9;
  if (m === 22) return 10;
  if (m === 23 || (m === 7 && t < 28)) return 11;
  if (m === 26) return 6;
  if (m >= 29) return m === 31 ? 12 : m === 29 ? 13 : 14;
  return water(m)
    ? 0
    : m === 3
      ? 1
      : m === 6 || m === 7
        ? 8
        : t < 72
          ? h > 130
            ? 4
            : 5
          : h < 69
            ? 6
            : h > 155
              ? t > 170
                ? 7
                : 3
              : 2;
}
export function samplePixel(c: WorldConfig, x: number, y: number) {
  const p = bare(c, x, y);
  // Only worlds made since version 0.4 have these grounds. Older saves store
  // just the changed cells, so their map must come out exactly as before.
  if (!c.rich || c.template === 4 || c.template === 6) return p;
  const m = p.m;
  if (m === 4 || m === 5) {
    const n = noise(x / 74, y / 74, c.seed + 71) + noise(x / 17, y / 17, c.seed + 5) * 0.24,
      r = hash(x, y, c.seed + 3);
    if (n > 0.16 && p.h < 168 && p.t > 96) p.m = r % 53 === 0 ? 5 : 31;
    else if (n < -0.27 && p.h > 104) p.m = r % 4 === 0 ? 5 : 29;
  } else if (m === 6 && noise(x / 21, y / 21, c.seed + 9) > 0.24) p.m = hash(x, y, c.seed) % 3 ? 30 : 6;
  if (p.m !== m) p.b = biome(p.m, p.t, p.h);
  return p;
}
function bare(c: WorldConfig, x: number, y: number) {
  if (c.template >= 6) {
    const p =
      c.template === 6 ? earth(c, x, y)
      : c.template === 7 ? valley(c, x, y)
      : wilds(c, x, y);
    return { ...p, b: biome(p.m, p.t, p.h) };
  }
  const { width, height, seed: s, template: k } = c,
    u = (x / width) * 2 - 1,
    v = (y / height) * 2 - 1,
    d = u * u + v * v,
    r = hash(x, y, s);
  const f = [2, 4, 1.4, 2, 1, 3][k],
    a = noise(u * f + 0.51, v * f + 0.3, s),
    b = noise(u * 9, v * 9, s + 43);
  const e = Math.round(
    clamp(
      k === 4
        ? 123
        : [
            127 - d * 49,
            100 - d * 20,
            171 - d * 98,
            57 + d * 199 - d * d * 106,
            123,
            139 - 223 * Math.abs(d - 0.52),
          ][k] +
            a * 112 +
            b * 32 +
            noise(u * 36, v * 36, s) * 13 +
            (r % 5) -
            2,
    ),
  );
  const h = clamp(133 + noise(u * 3, v * 3, s + 1) * 175) | 0,
    t = clamp(236 - Math.abs(v) * 181 - e * 0.19 + b * 42) | 0;
  let m =
    k === 4
      ? 4
      : e < 54
        ? 0
        : e < 82
          ? 1
          : e < 99
            ? 2
            : e < 107
              ? 3
              : e > 198
                ? 7
                : e > 168
                  ? 6
                  : h < 69
                    ? 3
                    : h + (r % 89) > 210
                      ? 5
                      : 4;
  if (k !== 4) {
    if (m === 6 && r % 9 === 0) m = r % 27 ? 12 : 13;
    else if (m === 5 && r % 29 === 0) m = 14;
    else if (m === 1 && r % 211 === 0) m = 18;
  }
  return { m, e, h, t, b: biome(m, t, h) };
}
export class Chunk {
  material = new Uint8Array(65536);
  elevation = new Uint8Array(65536);
  biome = new Uint8Array(65536);
  flags = new Uint8Array(65536);
  humidity = new Uint8Array(65536);
  temperature = new Uint8Array(65536);
  dirtyRender = true;
  revision = 0;
  // Nine counters for every 32 × 32 block: any change, then a change close to
  // each of its sides and corners that a neighbouring drawing overlaps.
  detailRevisions = new Uint32Array(64 * 9);
  // Blocks waiting to be uploaded again.
  dirtyBlocks = new Uint8Array(64);
  // How many times each block has changed.
  blocks = new Uint32Array(64);
  invalidate(i: number) {
    this.dirtyRender = true;
    this.revision++;
    const x = i & 255,
      y = i >> 8,
      d = this.dirtyBlocks;
    // Slopes and shorelines also shade the four cells around the change.
    const block = ((y >> 5) << 3) + (x >> 5);
    d[block] = 1;
    this.blocks[block]++;
    if ((x & 31) === 0 && x) d[block - 1] = 1;
    if ((x & 31) === 31 && x < 255) d[block + 1] = 1;
    if ((y & 31) === 0 && y) d[block - 8] = 1;
    if ((y & 31) === 31 && y < 255) d[block + 8] = 1;
  }
  // Only a change of material alters the detailed drawing. Trees and shadows
  // reach three cells sideways, one down and five up.
  repaint(i: number) {
    const u = i & 31,
      v = (i >> 8) & 31,
      b = (((i >> 13) << 3) + ((i & 255) >> 5)) * 9,
      a = this.detailRevisions;
    const sx = u >= 29 ? 1 : u < 3 ? -1 : 0,
      up = v < 5,
      down = v === 31;
    a[b]++;
    if (sx) a[b + (sx > 0 ? 1 : 2)]++;
    if (up) a[b + 3]++;
    if (down) a[b + 4]++;
    if (sx && up) a[b + (sx > 0 ? 5 : 6)]++;
    if (sx && down) a[b + (sx > 0 ? 7 : 8)]++;
  }
  rendered() {
    this.dirtyRender = false;
    this.dirtyBlocks.fill(0);
  }
  dirtySim = false;
  modifiedByPlayer = false;
  hasEntities = false;
  constructor(
    public x: number,
    public y: number,
    public width: number,
    public height: number,
    public stride = 1,
  ) {}
}
// What grows or lies on dry land without changing its height.
const cover = new Set([5, 9, 10, 14, 15, 16, 17, 20, 25]);
export const index = (x: number, y: number) => (y & 255) * 256 + (x & 255);
export const key = (x: number, y: number) => (y >> 8) * 40 + (x >> 8);
export class ChunkStore {
  chunks = new Map<number, Chunk>();
  changes = new Map<number, number>();
  active = new Set<number>();
  fires = new Set<number>();
  overview: Chunk;
  // Direct access for the simulation, always in step with the chunk map.
  private table: (Chunk | undefined)[] = new Array(1600).fill(undefined);
  // Ground of places that have never been touched is recomputed from the seed.
  // Wanderers ask for the same few cells over and over, so remember some.
  private memoAt = new Int32Array(32768).fill(-1);
  private memo = new Uint8Array(32768);
  age = 0; // the climate of the current age, set by the game
  movementRevision = 0;
  step: number;
  // Sparse intermediate zoom levels share the terrain cache budget.
  lod = new Map<number, Chunk>();
  lodKey(x: number, y: number, stride: number) {
    return (y * 10000 + x) * 64 + stride;
  }
  detail(x: number, y: number, stride: number) {
    const id = this.lodKey(x, y, stride);
    let tile = this.lod.get(id);
    if (!tile) {
      tile = this.generate(x, y, stride);
      for (let j = 0; j < tile.height; j++)
        for (let i = 0; i < tile.width; i++) {
          const u = x + i * stride,
            v = y + j * stride,
            a = this.chunks.get(key(u, v));
          if (!a) continue;
          const k = index(u, v),
            n = j * 256 + i;
          tile.material[n] = a.material[k];
          tile.elevation[n] = a.elevation[k];
          tile.humidity[n] = a.humidity[k];
          tile.biome[n] = a.biome[k];
        }
    }
    this.lod.delete(id);
    this.lod.set(id, tile);
    if (this.lod.size > 55) this.lod.delete(this.lod.keys().next().value!);
    return tile;
  }
  constructor(
    public c: WorldConfig,
    public limit = 64,
  ) {
    validate(c);
    this.step = Math.ceil(Math.max(c.width, c.height) / 256);
    this.overview = this.generate(0, 0, this.step);
  }
  generate(x: number, y: number, stride = 1) {
    const a = new Chunk(
      x,
      y,
      Math.min(256, Math.ceil((this.c.width - x) / stride)),
      Math.min(256, Math.ceil((this.c.height - y) / stride)),
      stride,
    );
    for (let j = 0; j < a.height; j++)
      for (let i = 0; i < a.width; i++) {
        const p = samplePixel(this.c, x + i * stride, y + j * stride),
          n = j * 256 + i;
        a.material[n] = p.m;
        a.elevation[n] = p.e;
        a.biome[n] = p.b;
        a.humidity[n] = p.h;
        a.temperature[n] = p.t;
      }
    return a;
  }
  inside(x: number, y: number) {
    return (
      Number.isInteger(x) &&
      Number.isInteger(y) &&
      x >= 0 &&
      y >= 0 &&
      x < this.c.width &&
      y < this.c.height
    );
  }
  getOrCreateChunk(cx: number, cy: number) {
    if (
      !this.inside(cx * 256, cy * 256) ||
      !Number.isInteger(cx) ||
      !Number.isInteger(cy)
    )
      throw RangeError();
    const id = cy * 40 + cx,
      a = this.chunks.get(id) ?? this.generate(cx * 256, cy * 256);
    const cached = this.chunks.delete(id);
    this.chunks.set(id, a);
    this.table[id] = a;
    if (cached) return a;
    if (
      this.chunks.size > this.limit &&
      [...this.chunks.values()].filter(
        (c) => !c.modifiedByPlayer && !c.hasEntities && !c.dirtySim,
      ).length > Math.min(Math.max(1, this.limit - 1), 48)
    )
      for (const [k, v] of this.chunks) {
        if (v !== a && !v.modifiedByPlayer && !v.hasEntities && !v.dirtySim) {
          this.chunks.delete(k);
          this.table[k] = undefined;
          break;
        }
      }
    return a;
  }
  read(x: number, y: number) {
    // Whole numbers inside the map only, without a call for every condition.
    if (
      !(x >= 0 && y >= 0 && x < this.c.width && y < this.c.height) ||
      (x | 0) !== x ||
      (y | 0) !== y
    )
      return 0;
    const a = this.table[(y >> 8) * 40 + (x >> 8)];
    if (a) return a.material[(y & 255) * 256 + (x & 255)];
    const id = y * 10000 + x,
      slot = (x ^ (y << 7) ^ (y >> 8)) & 32767;
    if (this.memoAt[slot] !== id) {
      this.memoAt[slot] = id;
      this.memo[slot] = samplePixel(this.c, x, y).m;
    }
    return this.memo[slot];
  }
  private below(x: number, y: number) {
    for (let r = 1; r < 4; r++)
      for (const [u, v] of [[x + r, y], [x - r, y], [x, y + r], [x, y - r]]) {
        const m = this.read(u, v);
        if (this.inside(u, v) && water(m) && m !== 28) return m === 18 ? 1 : m;
      }
    return 21;
  }
  write(
    x: number,
    y: number,
    m: number,
    e?: number,
    h?: number,
    player = true,
  ) {
    if (!this.inside(x, y) || !materials[m]) return;
    const a =
        this.chunks.get(key(x, y)) ?? this.getOrCreateChunk(x >> 8, y >> 8),
      n = index(x, y),
      p = y * 10000 + x,
      old = a.material[n];
    // A bridge that burns or is blown up falls into the water it spanned.
    if (old === 24 && (m === 9 || m === 10 || (!player && (m === 8 || m === 11 || m === 19)))) {
      m = this.below(x, y);
      e = undefined;
    }
    // Plants, paths and fire lie on the ground and do not move it. Only the
    // player's own landscaping gives a cell the usual height of its material.
    const lies = e === undefined && !water(old) && !water(m) && (!player || cover.has(m));
    const z = clamp(e ?? (lies ? a.elevation[n] : materials[m].height)) | 0,
      w = clamp(h ?? a.humidity[n]) | 0;
    if (a.material[n] !== m) a.repaint(n);
    const b = biome(m, a.temperature[n], w);
    if (materials[a.material[n]].walk !== materials[m].walk)
      this.movementRevision++;
    if (this.lod.size) for (let stride = 2; stride < this.step; stride *= 2) {
      const size = 256 * stride,
        v = this.lod.get(this.lodKey(x - (x % size), y - (y % size), stride));
      if (v) {
        const i =
          Math.floor((y - v.y) / stride) * 256 + Math.floor((x - v.x) / stride);
        v.material[i] = m;
        v.elevation[i] = z;
        v.humidity[i] = w;
        v.biome[i] = b;
        v.invalidate(i);
      }
    }
    for (const v of [a, this.overview]) {
      const i =
        v === a
          ? n
          : Math.floor(y / this.step) * 256 + Math.floor(x / this.step);
      v.material[i] = m;
      v.elevation[i] = z;
      v.humidity[i] = w;
      v.biome[i] = b;
      v.flags[i] = +(m === 9 || m === 11);
      v.invalidate(i);
    }
    a.modifiedByPlayer ||= player;
    a.dirtySim = true;
    this.active.add(key(x, y));
    if (m === 9 || m === 11) this.fires.add(p);
    else this.fires.delete(p);
    this.changes.set(p, m + 256 * z + 65536 * w);
  }
}
