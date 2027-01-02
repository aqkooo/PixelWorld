import { hash } from "../math/rng";
import { givenName } from "../registry/races";
export const adultAge = 16 * 4;
export const capacity = 65536;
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
  "serial",
  "skill",
  "safeUntil",
  "race",
  "gene",
  "clan",
  "mark",
  "markUntil",
  "mood",
  "mate",
  "second",
  "vow",
] as const;
const cell = (x: number, y: number) => (y >> 4) * 1024 + (x >> 4);
export class People {
  // Slot numbers are local references. Family links and names use a lifelong
  // serial, so a newborn never inherits a deceased resident's identity.
  parent = new Int32Array(capacity).fill(-1);
  serial = new Uint32Array(capacity);
  safeUntil = new Uint32Array(capacity);
  skill = new Uint8Array(capacity);
  nextSerial = 0;
  cursor = 0;
  x = new Uint16Array(capacity);
  y = this.x.slice();
  town = this.x.slice();
  age = this.x.slice();
  targetX = this.x.slice();
  targetY = this.x.slice();
  hp = new Uint8Array(capacity);
  hunger = this.hp.slice();
  job = this.hp.slice();
  trait = this.hp.slice();
  sick = this.hp.slice();
  cargo = this.hp.slice();
  race = this.hp.slice();
  gene = this.hp.slice(); // bits of registry/genes
  clan = new Uint32Array(capacity); // founder's serial plus one
  mark = this.hp.slice(); // a blessing or a curse
  markUntil = new Uint32Array(capacity);
  mood = this.hp.slice(); // 0 to 100
  mate = new Int32Array(capacity).fill(-1); // serial of the partner
  second = new Int32Array(capacity).fill(-1); // serial of the other parent
  vow = new Uint32Array(capacity); // day of the wedding, or end of the mourning
  count = 0;
  grid = new Map<number, Set<number>>();
  names: Record<number, string> = {};
  stars: number[] = [];
  // Slots and serials agree until the first 65,536 births.
  slot(serial: number) {
    if (serial < this.count && this.serial[serial] === serial) return serial;
    const i = this.serial.subarray(0, this.count).indexOf(serial);
    return i;
  }
  private free(start: number) {
    let i = this.hp.indexOf(0, start);
    while (i >= 0 && this.stars.includes(i)) i = this.hp.indexOf(0, i + 1);
    return i;
  }
  canAdd(n: number) {
    if (n < 1 || !Number.isInteger(n) || n > capacity) return false;
    let missing = n - (capacity - this.count);
    if (missing <= 0) return true;
    for (let j = this.free(0); j >= 0 && j < this.count; j = this.free(j + 1))
      if (--missing <= 0) return true;
    return false;
  }
  move(i: number, x: number, y: number) {
    const k = cell(x, y),
      prev = cell(this.x[i], this.y[i]);
    this.x[i] = x;
    this.y[i] = y;
    if (prev === k) return;
    this.grid.get(prev)?.delete(i);
    this.enter(i, k);
  }
  private enter(i: number, k: number) {
    let set = this.grid.get(k);
    if (!set) this.grid.set(k, (set = new Set()));
    set.add(i);
  }
  // A new or restored resident is not in the grid yet, whatever its slot holds.
  settle(i: number, x: number, y: number) {
    this.grid.get(cell(this.x[i], this.y[i]))?.delete(i);
    this.x[i] = x;
    this.y[i] = y;
    this.enter(i, cell(x, y));
  }
  add(x: number, y: number, t: number, s: number, race = 0) {
    let i: number;
    if (this.count < capacity) i = this.count++;
    else {
      i = this.free(this.cursor);
      if (i < 0 && this.cursor > 0) i = this.free(0);
      if (i < 0) return -1;
      this.cursor = (i + 1) % capacity;
    }
    const id = this.nextSerial++;
    this.serial[i] = id;
    this.safeUntil[i] = 0;
    this.parent[i] = this.mate[i] = this.second[i] = -1;
    this.vow[i] = 0;
    this.hunger[i] =
      this.sick[i] =
      this.cargo[i] =
      this.skill[i] =
      this.age[i] =
      this.gene[i] =
      this.clan[i] =
      this.mark[i] =
      this.markUntil[i] =
        0;
    this.settle(i, x, y);
    this.town[i] = t;
    this.hp[i] = 100;
    this.mood[i] = 60;
    this.race[i] = race;
    this.job[i] = id % 8;
    this.trait[i] = hash(id, t, s) % 7;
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
    for (const i of hits.sort((a, b) => a - b)) fn(i);
  }
  name(i: number) {
    return this.nameOf(this.serial[i], this.race[i]);
  }
  nameOf(id: number, race = 0) {
    return (
      this.names[id] ??
      givenName(race, hash(id, 81, 32), hash(id, 87, 24)) ??
      given[hash(id, 81, 32) % given.length] +
        " " +
        families[hash(id, 87, 24) % families.length] +
        (id >= 960 ? " " + (Math.floor(id / 960) + 1) : "")
    );
  }
}
const given =
  "Мира Ян Ива Эмиль Ася Таль Лина Виль Рада Марк Юна Рун Мия Эрик Айна Реми Лис Мэй Арин Сэм Элла Орин Алия Тим Ная Саян Лея Лев Аман Инга Рэй Кай".split(
    " ",
  );
const families =
  "Ольха Ясень Река Кремень Берег Янтарь Исток Гора Шторм Бук Волна Заря Остров Сокол Утёс Клевер Фьорд Пламя Роща Мост Снег Склон Роса Звезда Дуб Дождь Север Кедр Искра Холм".split(
    " ",
  );
