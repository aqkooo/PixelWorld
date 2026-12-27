import { hash } from "../math/rng";
export const fields = [
  "x",
  "y",
  "town",
  "age",
  "hp",
  "hunger",
  "job",
  "trait",
  "sick",
  "cargo",
  "targetX",
  "targetY",
  "parent",
] as const;
const cell = (x: number, y: number) => (y >> 4) * 1024 + (x >> 4);
export class People {
  parent = new Int32Array(65536).fill(-1);
  x = new Uint16Array(65536);
  y = this.x.slice();
  town = this.x.slice();
  age = this.x.slice();
  targetX = this.x.slice();
  targetY = this.x.slice();
  hp = new Uint8Array(65536);
  hunger = this.hp.slice();
  job = this.hp.slice();
  trait = this.hp.slice();
  sick = this.hp.slice();
  cargo = this.hp.slice();
  count = 0;
  grid = new Map<number, Set<number>>();
  names: Record<number, string> = {};
  stars: number[] = [];
  move(i: number, x: number, y: number) {
    const k = cell(x, y),
      prev = cell(this.x[i], this.y[i]);
    if (prev !== k) this.grid.get(prev)?.delete(i);
    if (!this.grid.has(k)) this.grid.set(k, new Set());
    this.grid.get(k)!.add(i);
    this.x[i] = x;
    this.y[i] = y;
  }
  add(x: number, y: number, t: number, s: number) {
    if (this.count >= 65536) return -1;
    const i = this.count++;
    this.move(i, x, y);
    this.town[i] = t;
    this.hp[i] = 100;
    this.job[i] = i % 8;
    this.trait[i] = hash(i, t, s) % 7;
    this.targetX[i] = x;
    this.targetY[i] = y;
    return i;
  }
  near(x: number, y: number, r: number, fn: (i: number) => void) {
    const hits: number[] = [];
    for (let j = Math.max(0, y - r) >> 4; j <= (y + r) >> 4; j++)
      for (let k = Math.max(0, x - r) >> 4; k <= (x + r) >> 4; k++) {
        const set = this.grid.get(j * 1024 + k);
        if (set)
          for (const i of set)
            if (
              this.hp[i] &&
              (this.x[i] - x) ** 2 + (this.y[i] - y) ** 2 <= r * r
            )
              hits.push(i);
      }
    for (const i of hits) fn(i);
  }
  name(i: number) {
    return (
      this.names[i] ??
      ["Мира", "Эн", "Таль", "Ян", "Ива", "Рун", "Лис", "Ася"][i % 8] +
        " " +
        (i + 1)
    );
  }
}
