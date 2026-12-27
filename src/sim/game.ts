import { HomeField, route as findPath } from "./world/path";
import { fauna } from "./registry/fleet";
import { ChunkStore, WorldConfig, index, key } from "./world/world";
import { materials, water } from "./registry/materials";
import { Random, hash } from "./math/rng";
import { People } from "./entities/people";
import { nature, Point, Beast } from "./nature";
import { line, relations } from "./registry/tools";
import { advance } from "./industry";
import { economy, era } from "./registry/eras";
import { disasters, cast } from "./disasters";
import { Hazard, powerIndex } from "./registry/disasters";
export type House = Point & { kind: number; hp: number; level: number };
export type Nation = {
  name: string;
  color: string;
  king: number;
  culture: number;
  knowledge: number;
  policy: number;
  tax: number;
  satellite: boolean;
  gold: number;
  star: boolean;
};
export type Town = Point & {
  name: string;
  nation: number;
  pop: number;
  stock: number[];
  economy: ReturnType<typeof economy>;
  houses: House[];
  mayor: number;
  loyalty: number;
  soldiers: number;
  culture: number;
  port?: Point;
};
export type Trip = Point & {
  source: number;
  target: number;
  kind: string;
  power: number;
  route: Point[];
  round?: number;
  weapon?: number;
  mode?: number;
  freight?: "chips" | "oil" | "coal";
};
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const territory = (x: number, y: number) => (y >> 3) * 2048 + (x >> 3);
export class Game {
  #paths = new Map<number, HomeField>();
  w: ChunkStore;
  r: Random;
  p = new People();
  towns: Town[] = [];
  nations: Nation[] = [];
  tick = 0;
  animals: Beast[] = [];
  hazards: Hazard[] = [];
  history: (Point & { tick: number; type: number; msg: string })[] = [];
  effects: (Point & { id: number; end: number })[] = [];
  trips: Trip[] = [];
  borders = new Map<number, number>();
  ties: Record<string, number> = {};
  traffic: Record<number, number> = {};
  constructor(c: WorldConfig) {
    this.w = new ChunkStore(c);
    this.r = new Random(c.seed);
  }
  log(q: Point, type: number, msg: string) {
    this.history.unshift({ x: q.x, y: q.y, tick: this.tick, type, msg });
    this.history.length = Math.min(500, this.history.length);
  }
  fx = (x: number, y: number, id: number) => {
    if (this.effects.length < 300)
      this.effects.push({ x, y, id, end: this.tick + 10 });
  };
  walk(x: number, y: number) {
    return materials[this.w.read(x, y)].walk;
  }
  nearest(q: Point) {
    let d = Infinity,
      id = -1;
    this.towns.forEach((t, i) => {
      const a = dist(q, t);
      if (a < d && t.pop) {
        id = i;
        d = a;
      }
    });
    return id;
  }
  relation(a: number, b: number, v?: number) {
    if (a === b) return 2;
    const k = Math.min(a, b) + "/" + Math.max(a, b);
    if (v !== undefined && this.ties[k] !== v) {
      this.ties[k] = v;
      this.trips = this.trips.filter((trip) => {
        const from = this.towns[trip.source],
          to = this.towns[trip.target];
        if (
          !to ||
          !(
            (from.nation === a && to.nation === b) ||
            (from.nation === b && to.nation === a)
          )
        )
          return true;
        if (v === 3 && trip.kind.includes("Караван")) {
          if (trip.freight) from.economy[trip.freight] += trip.power;
          else from.stock[0] += trip.power;
          return false;
        }
        return v === 3 || !trip.kind.includes("Армия");
      });
      const q = this.towns.find((t) => t.nation === a);
      if (q)
        this.log(
          q,
          v === 3 ? 2 : 4,
          relations[v] +
            " · " +
            this.nations[a].name +
            " и " +
            this.nations[b].name,
        );
    }
    return this.ties[k] ?? 0;
  }
  found(x: number, y: number, count: number, parent?: number) {
    if (!this.walk(x, y) || this.p.count + count > 65536) return;
    const i = this.towns.length,
      n = parent ?? this.nations.length;
    const name =
      (parent === undefined
        ? ""
        : ["Сол", "Лун", "Вей"][this.nations[parent].culture]) +
      ["Эль", "Валь", "Ост", "Рун", "Лин", "Иль", "Мор", "Аль"][
        hash(i, x, this.w.c.seed) % 8
      ] +
      ["вик", "дара", "хольм", "град", "мар", "вен"][hash(y, i, 17) % 6] +
      (i >= 8 ? " " + (i + 1) : "");
    if (parent === undefined)
      this.nations.push({
        name,
        color: "hsl(" + ((n * 137 + 22) % 360) + " 86% 62%)",
        king: this.p.count,
        culture: hash(n, x, y) % 3,
        knowledge: (this.w.c.startEra ?? 0) * 100,
        policy: 0,
        tax: 1,
        satellite: false,
        gold: 0,
        star: false,
      });
    const t: Town = {
      x,
      y,
      nation: n,
      name,
      pop: count,
      economy: economy(),
      stock: [count * 8, 8, 4, 0, 0, 0],
      houses: [{ x, y, kind: 0, hp: 100, level: 1 }],
      mayor: this.p.count,
      loyalty: 100,
      soldiers: 0,
      culture: this.nations[n].culture,
    };
    this.towns.push(t);
    for (let j = 0; j < count; j++) this.p.add(x, y, i, this.w.c.seed);
    this.w.getOrCreateChunk(x >> 8, y >> 8).hasEntities = true;
    this.w.active.add(key(x, y));
    this.log(t, 0, "Основан " + name);
    this.claim(t, i);
  }
  claim(t: Town, i: number) {
    const radius = Math.min(
      14,
      Math.ceil(Math.sqrt(t.pop) / 2 + t.houses.length / 4),
    );
    for (let j = -radius; j <= radius; j++)
      for (let k = -radius; k <= radius; k++) {
        const x = t.x + k * 8,
          y = t.y + j * 8,
          id = territory(x, y);
        if (
          j * j + k * k <= radius * radius &&
          !this.borders.has(id) &&
          this.walk(x, y)
        )
          this.borders.set(id, i);
      }
  }
  brush(tool: string, x: number, y: number, r: number, square = false) {
    const w = this.w,
      p = this.p,
      q = { x, y },
      id = materials.findIndex((m) => m.name === tool);
    if (!w.inside(x, y)) return;
    const power = powerIndex(tool);
    if (power >= 0) {
      cast(this, power, x, y, r);
      return;
    }
    if (tool === "Человек" || tool === "Поселенцы") {
      const i = this.nearest(q),
        t = this.towns[i],
        n = tool === "Человек" ? 1 : Math.min(64, 8 + r);
      if (!this.walk(x, y)) return;
      if (t && dist(q, t) < 24) {
        for (let j = 0; j < n; j++) if (p.add(x, y, i, w.c.seed) >= 0) t.pop++;
      } else this.found(x, y, n);
      return;
    }
    if (fauna.includes(tool)) {
      if (
        this.animals.length < 500 &&
        (tool === "Птица" ||
          (tool === "Стая рыб" ? water(w.read(x, y)) : this.walk(x, y)))
      )
        this.animals.push({ x, y, kind: tool, food: 200 });
      return;
    }
    if (tool === "Мир" || tool === "Война") {
      const t = this.towns[this.nearest(q)];
      if (t)
        for (let i = 0; i < this.nations.length; i++)
          this.relation(t.nation, i, tool === "Мир" ? 2 : 3);
      return;
    }
    const damage = ["Разлом", "Молния", "Вихрь", "Вулкан"].includes(tool);
    if (damage) {
      this.log(q, 3, tool);
      this.fx(x, y, tool === "Молния" ? 2 : 0);
    }
    p.near(x, y, Math.max(1, r), (i) => {
      if (tool === "Благословение") p.trait[i] = 7;
      if (tool === "Исцеление" || tool === "Лекарство") {
        p.hp[i] = 100;
        p.sick[i] = 0;
      }
      if (tool === "Чума") p.sick[i] = 1;
      if (damage)
        p.hp[i] = Math.max(
          1,
          p.hp[i] -
            (this.nations[this.towns[p.town[i]].nation].satellite ? 32 : 60),
        );
      if (tool === "Вихрь" && this.walk(x, y)) p.move(i, x, y);
    });
    if (damage)
      for (const t of this.towns)
        for (const b of t.houses) if (dist(b, q) <= r + 1) b.hp = 0;
    for (let v = y - r; v <= y + r; v++)
      for (let u = x - r; u <= x + r; u++) {
        const d = (v - y) ** 2 + (u - x) ** 2;
        if (!w.inside(u, v) || (!square && d > r * r)) continue;
        const m = w.read(u, v);
        if (id >= 0) w.write(u, v, id);
        else if (["Выше", "Ниже", "Сгладить"].includes(tool)) {
          const h =
              w.chunks.get(key(u, v)) ?? w.getOrCreateChunk(u >> 8, v >> 8),
            z = h.elevation[index(u, v)];
          const e =
            tool === "Сгладить"
              ? Math.round(
                  (z +
                    materials[w.read(u + 1, v)].height +
                    materials[w.read(u - 1, v)].height +
                    materials[w.read(u, v + 1)].height +
                    materials[w.read(u, v - 1)].height) /
                    5,
                )
              : z + (tool === "Выше" ? 12 : -12);
          w.write(
            u,
            v,
            e < 70
              ? 0
              : e < 99
                ? 2
                : e < 107
                  ? 3
                  : e < 168
                    ? 4
                    : e < 198
                      ? 6
                      : 7,
            e,
          );
        } else if (tool === "Дождь")
          w.write(u, v, [9, 8, 10, 20].includes(m) ? 4 : m, hAt(w, u, v), 240);
        else if (tool === "Засуха")
          w.write(u, v, m === 4 ? 20 : m, hAt(w, u, v), 20);
        else if (tool === "Плодородие" && this.walk(u, v))
          w.write(u, v, 4, 130, 196);
        else if (tool === "Вулкан")
          w.write(u, v, d < r * r * 0.6 || !d ? 11 : 6);
        else if (
          tool === "Разлом" &&
          Math.abs(v - y - Math.round(Math.sin(u) * r * 0.2)) <= 1
        )
          w.write(u, v, 1);
        else if (tool === "Молния" && (!d || materials[m].burn))
          w.write(u, v, 9);
      }
  }
  death(i: number) {
    const p = this.p,
      t = this.towns[p.town[i]];
    const cell = p.grid.get((p.y[i] >> 4) * 1024 + (p.x[i] >> 4));
    if (!cell?.delete(i)) return;
    p.hp[i] = 0;
    t.pop--;
    if (t.mayor === i || this.nations[t.nation].king === i) this.succeed(t, i);
  }
  step() {
    this.tick++;
    if (this.tick % 80 === 0) this.#paths.clear();
    const { p, w, tick } = this;
    if (this.hazards.length) disasters(this);
    nature(w, this.r, tick, this.animals, this.fx);
    this.effects = this.effects.filter((a) => a.end > tick);
    for (let i = tick % 4; i < p.count; i += 4) {
      if (!p.hp[i]) continue;
      const t = this.towns[p.town[i]],
        s = t.stock,
        x = p.x[i],
        y = p.y[i],
        m = w.read(x, y),
        trait = p.trait[i];
      if (tick % 40 < 4) {
        if (p.job[i] === 7) {
          const prey = this.animals.find(
            (a) => a.kind === "Олень" && dist(a, { x, y }) < 3,
          );
          if (prey) {
            prey.food = 0;
            s[0] += 8;
          }
        }
        p.age[i]++;
        if (t.economy.smog > 65 && this.r.next() < 0.18)
          p.hp[i] = Math.max(1, p.hp[i] - 5);
        if (t.economy.health >= 40 && !p.sick[i] && p.hp[i] > 1)
          p.hp[i] = Math.min(100, p.hp[i] + 3);
        p.hunger[i] += 5;
        if (s[0] > 0) {
          s[0]--;
          p.hunger[i] = 0;
        }
        if (p.age[i] === 120 && trait !== 7 && this.r.next() < 0.25)
          p.trait[i] = p.job[i] === 6 ? 4 : 1;
        if (p.sick[i] && this.r.next() < 0.3 * (1 - t.economy.health / 100))
          p.near(x, y, 2, (j) => (p.sick[j] = 1));
        if (p.sick[i] && this.r.next() < t.economy.health / 100) p.sick[i] = 0;
        if (p.hp[i] <= 1 || p.hunger[i] > 25 || p.sick[i])
          p.hp[i] = Math.max(0, p.hp[i] - 10);
        if (p.age[i] > (trait === 5 ? 600 : 360) + t.economy.health)
          p.hp[i] = 0;
      }
      if (m === 9 || m === 11 || water(m)) p.hp[i] = Math.max(0, p.hp[i] - 12);
      if (!p.hp[i]) {
        this.death(i);
        continue;
      }
      if (p.cargo[i] && Math.abs(x - t.x) + Math.abs(y - t.y) < 3) {
        s[p.cargo[i] - 1] +=
          (trait === 0 || trait >= 6 ? 5 : 3) +
          (p.job[i] === 2 && this.nations[t.nation].knowledge >= 300 ? 2 : 0);
        p.cargo[i] = 0;
      }
      if (!p.cargo[i] && x === p.targetX[i] && y === p.targetY[i]) {
        const job = p.job[i];
        if (m === 5 && job === 1) {
          p.cargo[i] = 2;
          w.write(x, y, 8);
        } else if ((m === 12 || m === 13) && job === 2)
          p.cargo[i] = m === 12 ? 4 : 5;
        else if (m === 14) {
          p.cargo[i] = 1;
          w.write(x, y, 15);
        } else p.cargo[i] = [1, 2, 3, 2, 4, 5, 1, 1][job];
      }
      if (p.cargo[i]) {
        p.targetX[i] = t.x;
        p.targetY[i] = t.y;
      } else if (
        (p.targetX[i] === t.x && p.targetY[i] === t.y) ||
        this.r.next() < 0.06
      ) {
        for (let a = 0; a < 5; a++) {
          const u = t.x + Math.floor(this.r.next() * 25) - 12,
            v = t.y + Math.floor(this.r.next() * 25) - 12;
          if (this.walk(u, v)) {
            p.targetX[i] = u;
            p.targetY[i] = v;
            if (w.read(u, v) === [4, 5, 12][p.job[i]]) break;
          }
        }
      }
      const dx = Math.sign(p.targetX[i] - x),
        dy = Math.sign(p.targetY[i] - y);
      let u = x + dx,
        v = y + dy;
      if (!this.walk(u, v)) {
        let home;
        if (p.cargo[i]) {
          let field = this.#paths.get(p.town[i]);
          if (!field) {
            field = new HomeField(t, w);
            this.#paths.set(p.town[i], field);
          }
          home = field.next(x, y);
        }
        if (home && this.walk(home.x, home.y)) {
          u = home.x;
          v = home.y;
        } else if (this.walk(u, y) && dx) v = y;
        else if (this.walk(x, v) && dy) u = x;
        else {
          u = x + Math.floor(this.r.next() * 3) - 1;
          v = y + Math.floor(this.r.next() * 3) - 1;
        }
      }
      if (this.walk(u, v)) {
        p.move(i, u, v);
        if (tick % 12 < 4 && w.read(u, v) === 4) {
          const k = v * 10000 + u;
          if ((this.traffic[k] = (this.traffic[k] ?? 0) + 1) === 9)
            w.write(u, v, 16);
        }
      }
    }
    if (tick % 20 === 0) advance(this);
    if (tick % 20 === 0)
      this.towns.forEach((t, i) => {
        if (t.pop) this.manage(t, i);
      });
    if (tick % 3 === 0) this.travel();
  }
  succeed(t: Town, i: number) {
    const n = this.nations[t.nation],
      p = this.p;
    for (let family = 1; family >= 0; family--)
      for (let j = 0; j < p.count; j++)
        if (
          (!family || p.parent[j] === i) &&
          p.hp[j] &&
          this.towns[p.town[j]].nation === t.nation
        ) {
          if (n.king === i) {
            n.king = j;
            this.log(t, 1, "На престоле " + p.name(j));
          }
          if (this.towns[p.town[j]] === t && t.mayor === i) t.mayor = j;
          if (n.king !== i && t.mayor !== i) return;
        }
  }
  manage(t: Town, i: number) {
    const n = this.nations[t.nation],
      s = t.stock,
      k = this.p.trait[n.king],
      w = this.w;
    const level = era(n.knowledge);
    t.houses = t.houses.filter((b) => {
      if (w.read(b.x, b.y) === 9 || !this.walk(b.x, b.y)) b.hp -= 40;
      if (b.hp <= 0) return false;
      if (b.kind === 2)
        s[0] +=
          level === 0 ? 2 : (t.culture === 0 ? 12 : 8) + (level >= 5 ? 4 : 0);
      if (level === 0 && b.kind === 0) s[0] += 3;
      if (b.kind === 8) s[0] += t.culture === 2 ? 10 : 6;
      if (this.tick % 200 === 0) {
        b.hp -= 2;
        if (b.hp < 80 && s[1] >= 2) {
          b.hp = 100;
          s[1] -= 2;
        }
        if (level >= b.level && s[2] > 4 && b.level < 3) {
          b.level++;
          s[2] -= 4;
          b.hp = 100;
          if ([1, 9].includes(b.kind)) b.kind = b.level === 2 ? 9 : 10;
        }
      }
      return true;
    });
    if (!t.houses.length && !this.walk(t.x, t.y)) return;
    const standard = t.houses.filter((h) => h.kind < 11 && h.kind !== 8);
    if (s[1] >= 4 && s[2] >= 2 && standard.length < Math.min(40, t.pop + 2)) {
      const a = standard.length,
        theta = a * 2.4 + this.tick * 0.003,
        d = 3 + 2 * Math.sqrt(a);
      let x = t.x + Math.round(Math.cos(theta) * d),
        y = t.y + Math.round(Math.sin(theta) * d),
        kind =
          [0, 1, 2, 3, 4, 5, 6, 7].find(
            (k) =>
              !standard.some(
                (h) => h.kind === k || (k === 1 && [9, 10].includes(h.kind)),
              ) &&
              (k !== 2 || level >= 1),
          ) ?? (a % 4 === 2 && level >= 1 ? 2 : 1);
      if (t.port && !t.houses.some((b) => b.kind === 8)) t.port = undefined;
      if (level >= 4 && !t.port && a >= 4) {
        for (let j = 0; j < 100; j++) {
          const u = t.x + Math.round(Math.cos(j) * j * 0.25),
            v = t.y + Math.round(Math.sin(j) * j * 0.25);
          if (
            this.walk(u, v) &&
            w.inside(u + 1, v) &&
            water(w.read(u + 1, v))
          ) {
            x = u;
            y = v;
            kind = 8;
            t.port = { x: u + 1, y: v };
            break;
          }
        }
      }
      if (this.walk(x, y) && !t.houses.some((b) => dist(b, { x, y }) < 2)) {
        s[1] -= 4;
        s[2] -= 2;
        t.houses.push({ x, y, kind, level: 1, hp: 100 });
        line(t.x, t.y, x, y, (u, v) => {
          if (this.walk(u, v)) w.write(u, v, level >= 6 ? 17 : 16);
        });
      }
    }
    if (t.culture === 1 && this.tick % 100 === 0) s[2]++;
    if (level >= 2 && s[3] && s[1] && t.pop >= 5) {
      s[3]--;
      s[1]--;
      s[5]++;
    }
    if (
      t.houses.some((b) => b.kind === 6) &&
      (level < 2 ? s[1] > 2 : s[5] > 0) &&
      t.soldiers < Math.ceil(t.pop / 5)
    ) {
      t.soldiers++;
      if (level < 2) s[1] -= 2;
      else s[5]--;
    }
    if (s[4]) {
      s[4]--;
      n.gold += k === 2 ? 3 : 1;
    }
    if (
      this.tick % 80 === 0 &&
      s[0] > t.pop * 2 &&
      t.pop <
        3 +
          t.houses.reduce(
            (a, b) => a + ([1, 9, 10].includes(b.kind) ? 4 * b.level : 0),
            0,
          ) &&
      this.p.add(t.x, t.y, i, w.c.seed) >= 0
    ) {
      const child = this.p.count - 1;
      this.p.parent[child] = t.mayor;
      if (this.r.next() < 0.4) this.p.trait[child] = this.p.trait[t.mayor];
      t.pop++;
      s[0] -= 3;
    }
    this.claim(t, i);
    if (
      t.port &&
      this.tick % 100 === 0 &&
      !this.trips.some((a) => a.source === i && a.kind === "Рыбаки")
    ) {
      const path: Point[] = [];
      for (
        let j = 1;
        j < 30 &&
        water(w.read(t.port.x + j, t.port.y)) &&
        w.inside(t.port.x + j, t.port.y);
        j++
      )
        path.push({ x: t.port.x + j, y: t.port.y });
      this.trips.push({
        ...t.port,
        kind: "Рыбаки",
        power: 6,
        route: [t.port, ...path, ...path.slice().reverse()],
        source: i,
        target: i,
      });
    }
    if (
      t.culture !== n.culture &&
      this.tick % 600 === 0 &&
      this.r.next() < 0.35
    )
      t.culture = n.culture;
    if (this.tick % 100) return;
    const peers = this.towns.filter((a) => a.nation === t.nation && a.pop);
    if (peers.length > 4 && peers[0] !== t)
      t.loyalty -= k === 2 ? 9 : n.knowledge >= 1200 ? 2 : 4;
    if (peers.length === 1) t.loyalty = Math.max(10, t.loyalty);
    if (t.loyalty <= 0) {
      t.nation = this.nations.length;
      this.nations.push({
        ...n,
        name: t.name,
        color: "hsl(" + i * 37 + " 85% 65%)",
        gold: 0,
        king: t.mayor,
      });
      t.loyalty = 100;
      this.log(t, 2, "Восстание · " + t.name);
      return;
    }
    if (
      t.pop >= 24 &&
      s[0] > 70 &&
      this.tick % 500 === 0 &&
      this.towns.length < 250
    ) {
      const a = this.r.next() * 6.28,
        route: Point[] = [],
        start = t.port ?? t;
      for (let j = 1; j <= (t.port ? 1500 : 100); j++) {
        const x = Math.round(start.x + Math.cos(a) * j),
          y = Math.round(start.y + Math.sin(a) * j);
        if (!w.inside(x, y)) break;
        if (
          this.walk(x, y) &&
          j > 55 &&
          dist(this.towns[this.nearest({ x, y })], { x, y }) > 45
        ) {
          route.push({ x, y });
          this.trips.push({
            x: start.x,
            y: start.y,
            source: i,
            target: -1,
            kind: t.port ? "Корабль" : "Колонисты",
            power: 6,
            route: route.reverse(),
          });
          s[0] -= 50;
          break;
        }
        if (t.port ? !water(w.read(x, y)) : !this.walk(x, y)) break;
        route.push({ x, y });
      }
    }
    const other = this.towns
      .filter((b) => b !== t && b.pop)
      .sort((a, b) => dist(a, t) - dist(b, t))[0];
    if (!other) return;
    const j = this.towns.indexOf(other),
      b = this.nations[other.nation];
    if (i < j && n !== b && this.tick % 600 === 0) {
      const score =
        this.r.next() +
        (k === 3 ? 0.35 : k === 4 ? -0.22 : 0) +
        (n.culture === b.culture ? 0.16 : 0) -
        (dist(t, other) < 80 ? 0.12 : 0);
      this.relation(
        t.nation,
        other.nation,
        score < 0.23 ? 3 : score < 0.45 ? 0 : score < 0.82 ? 1 : 2,
      );
    }
    const rel = this.relation(t.nation, other.nation),
      war = rel === 3;
    if (rel === 2 && n !== b && n.knowledge > b.knowledge)
      b.knowledge += Math.min(
        t.economy.signal ? 15 : 3,
        n.knowledge - b.knowledge,
        99 - (b.knowledge % 100),
      );
    if (
      !rel ||
      this.trips.some((a) => a.source === i && a.target === j) ||
      (war && (!t.houses.some((b) => b.kind === 6) || t.soldiers < 1)) ||
      (!war && s[0] < 12)
    )
      return;
    const airport = (city: Town) =>
      city.houses.some((h) => h.kind === 14) && city.economy.power > 0;
    const fly =
      !war && level >= 11 && airport(t) && airport(other) && t.economy.oil >= 2;
    const route: Point[] = fly ? [] : findPath(w, t, other, !!t.port);
    if (fly) line(other.x, other.y, t.x, t.y, (x, y) => route.push({ x, y }));
    if (!route.length) return;
    const sea = !fly && route.some((q) => water(w.read(q.x, q.y)));
    const mode = fly
      ? 3
      : sea || war
        ? 0
        : level >= 10 && t.economy.oil
          ? 2
          : level >= 8 && t.economy.coal
            ? 1
            : 0;
    if (mode === 3) t.economy.oil -= 2;
    if (mode === 2) t.economy.oil--;
    if (mode === 1) t.economy.coal--;
    const squad = Math.min(t.soldiers, Math.ceil(t.pop / 8));
    const freight =
      !war && level >= 8
        ? (["chips", "oil", "coal"] as const).find(
            (resource) =>
              t.economy[resource] >= 20 && other.economy[resource] < 10,
          )
        : undefined;
    if (freight) t.economy[freight] -= 10;
    else if (war) t.soldiers -= squad;
    else s[0] -= 10;
    this.trips.push({
      x: t.x,
      y: t.y,
      source: i,
      target: j,
      kind: (sea ? "Флот · " : "") + (war ? "Армия" : "Караван"),
      power: war ? squad + level : 10,
      mode,
      freight,
      weapon: war ? Math.min(3, level) : undefined,
      route,
    });
  }
  travel() {
    this.trips = this.trips.filter((a) => {
      const t = this.towns[a.source],
        b = this.towns[a.target],
        boost =
          [1, 4, 6, 14][a.mode ?? 0] +
          (a.kind.includes("Караван")
            ? +(this.nations[t.nation].knowledge >= 600) + t.economy.ai * 2
            : 0);
      if (a.route.length) {
        for (let step = 0; step < boost && a.route.length; step++) {
          const q = a.route.pop()!;
          const m = this.w.read(q.x, q.y);
          if (
            a.mode !== 3 &&
            !materials[m].walk &&
            !(
              water(m) &&
              (a.kind.includes("Флот") ||
                a.kind === "Корабль" ||
                a.kind === "Рыбаки")
            )
          )
            return false;
          a.x = q.x;
          a.y = q.y;
        }
        return true;
      }
      if (!b) {
        this.found(a.x, a.y, a.power, t.nation);
        return false;
      }
      if (a.kind === "Рыбаки") {
        b.stock[0] += 6;
        return false;
      }
      if (a.kind.includes("Армия")) {
        if (this.relation(t.nation, b.nation) !== 3) return false;
        this.fx(a.x, a.y, 0);
        const defense =
          (this.nations[b.nation].knowledge >= 500 ? 2 : 0) +
          b.soldiers +
          b.pop / 12 +
          this.nations[b.nation].knowledge / 130;
        a.round = (a.round ?? 0) + 1;
        if (a.round < 7) {
          if (this.r.next() * (a.power + defense) < defense) a.power--;
          else
            this.p.near(b.x, b.y, 4, (j) => {
              if (this.p.town[j] === a.target) {
                this.p.hp[j] = Math.max(1, this.p.hp[j] - 6 - (a.weapon ?? 0));
                const x = this.p.x[j],
                  y = this.p.y[j],
                  u = x + (Math.sign(x - b.x) || 1),
                  v = y + Math.sign(y - b.y);
                if (this.walk(u, v)) this.p.move(j, u, v);
              }
            });
          return a.power > 0;
        }
        if (a.power + this.r.next() * 6 > defense) {
          b.soldiers = 0;
          b.nation = t.nation;
          this.log(b, 2, "Захвачен " + b.name);
        } else if (b.houses.length > 1) b.houses.pop();
      } else {
        if (a.freight) b.economy[a.freight] += a.power;
        else b.stock[0] += a.power;
        this.nations[t.nation].gold += a.freight ? 3 : 1;
        this.log(b, 4, t.name + " → " + b.name);
      }
      return false;
    });
  }
}
function hAt(w: ChunkStore, x: number, y: number) {
  return (w.chunks.get(key(x, y)) ?? w.getOrCreateChunk(x >> 8, y >> 8))
    .elevation[index(x, y)];
}
