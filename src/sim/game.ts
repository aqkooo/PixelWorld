import { chronicle, type Frame } from "./annals";
import { knows } from "./registry/discoveries";
import { inherit } from "./discoveries";
import { record, type Sample } from "./almanac";
import { trackStory } from "./story";
import type { StoryState } from "./registry/stories";
import {
  cyclone,
  surge,
  weatherEvents,
  type Surge,
  type Cyclone,
} from "./waterCycle";
import { climate, placeFront, type Front } from "./climate";
import { newLaws } from "./registry/laws";
import { buildSite, fishRoute, harbour } from "./world/settlements";
import { spring, heightAt } from "./world/rivers";
import { habitat, fieldBonus } from "./wildlife";
import { HomeField } from "./world/path";
import { navigable, openCorner, type SeaLeg } from "./world/navigation";
import {
  type Link,
  connects,
  deliver,
  dispatch,
  pave,
  pruneLinks,
  travelSpeed,
  refund,
} from "./exchange";
import { fauna } from "./registry/fleet";
import { ChunkStore, WorldConfig, index, key } from "./world/world";
import { materials, water } from "./registry/materials";
import { Random, hash } from "./math/rng";
import { People, adultAge } from "./entities/people";
import { grudge, races, settlers, townName } from "./registry/races";
import { type Avatar, embody } from "./avatar";
import { type Dragon, type Undead, hatch, monsters, raise, smite, turn } from "./monsters";
import { type Prayer, preach, witness, worship } from "./faith";
import { type Clan, blessing, curse, descend, dynasties, enchant, gene, marked, mutate } from "./lineage";
import {
  type Book, type Memorial, type Relic, type Tongue,
  bequeath, culture, exchangeWords, plunder, relics, speak,
} from "./culture";
import { type Age, type Anomaly, type Spirit, summon, warp, wonders } from "./wonders";
import { type Hero, champions, glory, heroes } from "./heroes";
import {
  fightFires,
  has,
  housing,
  parents,
  publicWorks,
  raiseChild,
  storeGoods,
} from "./community";
import { clinic, watchtower } from "./registry/services";
import { bed, feel, mourn, rouse, spirits, stir } from "./daily";
import {
  type Ruin, type Wall,
  arriveHome, batter, collapse, fortify, held, passage, rebuild, retreat, shaken, solid as masonry, stands, storm, weather as weatherRuins,
} from "./walls";
import { bereave, bond, court, stroll } from "./couples";
import { type Work, duty, erect, lay, owed, planned, roomFor } from "./works";
import { construct, reservedStone } from "./projects";
import { sites, type Project } from "./registry/projects";
import { nature, Point, Beast } from "./nature";
import { relations } from "./registry/tools";
import { advance } from "./industry";
import { economy, era } from "./registry/eras";
import { disasters, cast } from "./disasters";
import { type Camp, placeCamp, respond, receive } from "./relief";
import {type Titan,invoke,march} from "./titans"
import { Hazard, powerIndex } from "./registry/disasters";
export type House = Point & { kind: number; hp: number; level: number };
export type Nation = {
  academy?: import("./registry/discoveries").Academy;
  name: string;
  race?: number;
  color: string;
  // Index of the arms. Realms without a choice of the player show a default.
  emblem?: number;
  king: number;
  culture: number;
  knowledge: number;
  policy: number;
  tax: number;
  satellite: boolean;
  gold: number;
  star: boolean;
  faith?: number;
  fear?: number;
  creed?: number;
  omen?: number;
};
export type Town = Point & {
  camp?: Camp;
  project?: Project;
  nextProject?: number;
  prayer?: Prayer;
  tongue?: number;
  books?: Book[];
  memorial?: Memorial;
  breed?: number; // gene the player favours here
  strain?: number; // gene that most residents share
  wall?: Wall;
  works?: Work[]; // houses under construction
  cheer?: number; // average mood of the residents
  race?: number;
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
  seaLeg?: SeaLeg;
  round?: number;
  weapon?: number;
  mode?: number;
  aid?: boolean;
  muster?: number; // strength of an army on the day it left
  siege?: number; // how long it has been standing before a wall
  retreat?: boolean;
  freight?: "chips" | "oil" | "coal";
};
const solid = Uint8Array.from(materials, (m) => +m.walk);
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
// Towns and realms keep house on their own days. The offsets are fixed by the
// number of the town, so replays and saves agree, and a large world never does
// all of its bookkeeping inside a single tick.
export const phase = (i: number) => (i * 83) % 600;
export const territory = (x: number, y: number) => (y >> 3) * 2048 + (x >> 3);
export class Game {
  #paths = new Map<number, HomeField>();
  #turn = 0;
  // Local calendar of the town or realm being managed right now.
  get turn() {
    return this.#turn;
  }
  at(id: number) {
    return (this.#turn = this.tick + phase(id));
  }
  w: ChunkStore;
  r: Random;
  p = new People();
  towns: Town[] = [];
  nations: Nation[] = [];
  tick = 0;
  animals: Beast[] = [];
  laws = newLaws();
  fronts: Front[] = [];
  surges: Surge[] = [];
  cyclones: Cyclone[] = [];
  titans: Titan[] = [];
  undead: Undead[] = [];
  dragons: Dragon[] = [];
  heroes: Hero[] = [];
  clans: Clan[] = [];
  tongues: Tongue[] = [];
  relics: Relic[] = [];
  ruins: Ruin[] = [];
  age?: Age;
  anomalies: Anomaly[] = [];
  spirits: Spirit[] = [];
  nextWork = 0; // number of the next book or relic
  hazards: Hazard[] = [];
  history: (Point & { tick: number; type: number; msg: string })[] = [];
  effects: (Point & { id: number; end: number })[] = [];
  trips: Trip[] = [];
  links: Link[] = [];
  story?: StoryState;
  avatar?: Avatar;
  series: Sample[] = [];
  annals: Frame[] = [];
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
    return solid[this.w.read(x, y)] === 1;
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
          refund(this, trip);
          return false;
        }
        return v === 3 || !trip.kind.includes("Армия");
      });
      if (v === 3) pruneLinks(this);
      const q = this.towns.find((t) => t.nation === a && t.pop);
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
  // An age when strange things happen more often.
  get wonder() {
    return this.age?.kind === 6;
  }
  found(x: number, y: number, count: number, parent?: number, race = 0, folk?: number[]) {
    if (!this.walk(x, y) || (!folk && !this.p.canAdd(count)) || this.towns.length >= 65536)
      return;
    const i = this.towns.length,
      n = parent ?? this.nations.length;
    const own = townName(race, hash(i, x, this.w.c.seed), hash(y, i, 17));
    const name = own ? own + (i >= 8 ? " " + (i + 1) : "") :
      (parent === undefined
        ? ["Эль", "Валь", "Ост", "Рун", "Лин", "Иль", "Мор", "Аль"]
        : ["эль", "валь", "ост", "рун", "лин", "иль", "мор", "аль"].map((k) => ["Сол", "Лун", "Вей"][this.nations[parent].culture] + k))[
        hash(i, x, this.w.c.seed) % 8
      ] +
      ["вик", "дара", "хольм", "град", "мар", "вен"][hash(y, i, 17) % 6] +
      (i >= 8 ? " " + (i + 1) : "");
    if (parent === undefined)
      this.nations.push({
        name,
        color: "hsl(" + ((n * 137 + 22) % 360) + " 86% 62%)",
        king: -1,
        culture: hash(n, x, y) % 3,
        knowledge: (this.w.c.startEra ?? 0) * 100,
        policy: 0,
        tax: 1,
        satellite: false,
        gold: 0,
        star: false,
        ...(race && { race }),
      });
    const t: Town = {
      x,
      y,
      nation: n,
      name,
      pop: count,
      economy: economy(),
      stock: [count * 8, 16, 8, 0, 0, 0],
      houses: [{ x, y, kind: 0, hp: 100, level: 1 }],
      mayor: -1,
      loyalty: 100,
      soldiers: 0,
      culture: this.nations[n].culture,
      ...(race && { race }),
    };
    this.towns.push(t);
    for (let j = 0; j < count; j++) {
      const id = folk ? folk[j] : this.p.add(x, y, i, this.w.c.seed, race);
      if (folk) this.p.town[id] = i;
      if (!j) {
        t.mayor = id;
        if (parent === undefined || !this.p.hp[this.nations[n].king])
          this.nations[n].king = id;
      }
      if (!folk) this.p.age[id] = 68 + (hash(this.p.serial[id], i, this.w.c.seed) % 76);
    }
    this.w.getOrCreateChunk(x >> 8, y >> 8).hasEntities = true;
    this.w.active.add(key(x, y));
    speak(this, t, i, parent === undefined ? undefined : this.towns.findIndex((a) => a.nation === n));
    this.log(t, 0, "Основан " + name);
    this.claim(t, i);
    // Old enemies need no declaration.
    if (parent === undefined && this.laws.diplomacy)
      for (const [id, a] of this.nations.entries())
        if (grudge(a.race, race) === 1) this.relation(n, id, 3);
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
          !this.towns[this.borders.get(id) ?? -1]?.pop &&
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
    witness(this, tool, x, y, r);
    if (tool === "Кара" || tool === "Молния") smite(this, x, y, r, 100);
    if (tool === "Благословение") smite(this, x, y, r, 0, true);
    if (invoke(this,tool,x,y,r)) return;
    if (tool === "Аномалия") {
      warp(this, x, y, r);
      return;
    }
    if (tool === "Дух") {
      summon(this, x, y);
      return;
    }
    if (tool === "Дракон") {
      hatch(this, x, y);
      return;
    }
    if (tool === "Зомби") {
      const n = Math.min(40, 5 + r);
      for (let k = 0; k < n; k++) {
        const a = k * 2.4,
          d = Math.sqrt(k) * 0.9;
        raise(this, x + Math.round(Math.cos(a) * d), y + Math.round(Math.sin(a) * d));
      }
      this.log(q, 13, "Мёртвые поднялись");
      return;
    }
    if (tool === "Полевой лагерь") {
      placeCamp(this, x, y);
      return;
    }
    const power = powerIndex(tool);
    if (power >= 0) {
      cast(this, power, x, y, r);
      return;
    }
    if (tool === "Человек" || settlers.includes(tool)) {
      const race = Math.max(0, settlers.indexOf(tool));
      const i = this.nearest(q),
        t = this.towns[i],
        n = tool === "Человек" ? 1 : Math.min(64, 8 + r);
      if (!this.walk(x, y)) return;
      if (t && dist(q, t) < ((t.race ?? 0) === race || n === 1 ? 24 : 12)) {
        for (let j = 0; j < n; j++) {
          const id = p.add(x, y, i, w.c.seed, race);
          if (id >= 0) {
            p.age[id] = 68 + (hash(p.serial[id], i, w.c.seed) % 76);
            p.targetX[id] = t.x;
            p.targetY[id] = t.y;
            t.pop++;
          }
        }
      } else this.found(x, y, n, undefined, race);
      return;
    }
    if (fauna.includes(tool)) {
      if (this.animals.length < 500 && habitat(this, tool, x, y))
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
    if (tool === "Наводнение" || tool === "Цунами") {
      surge(this, x, y, r, tool === "Цунами");
      return;
    }
    if (tool === "Вихрь") {
      cyclone(this, x, y, r);
      return;
    }
    if (tool === "Исток") {
      spring(w, x, y, r);
      return;
    }
    const weather = ["", "Дождь", "Засуха", "", "Гроза"].indexOf(tool);
    if (weather > 0) placeFront(this.fronts, x, y, r, weather, this.tick);
    if (tool === "Гроза") {
      this.log(q, 3, tool);
      this.fx(x, y, 2);
    }
    const damage = ["Разлом", "Молния", "Вулкан"].includes(tool);
    if (damage) {
      this.log(q, 3, tool);
      this.fx(x, y, tool === "Молния" ? 2 : 0);
    }
    p.near(x, y, Math.max(1, r), (i) => {
      if (tool === "Благословение") enchant(this, i, blessing);
      if (tool === "Проклятие") enchant(this, i, curse);
      if (tool === "Мутация") p.gene[i] |= mutate(this, p.gene[i]);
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
    });
    if (damage)
      for (const t of this.towns)
        for (const b of t.houses) if (dist(b, q) <= r + 1) b.hp = 0;
    if (damage) batter(this, x, y, Math.max(1, r), 40);
    for (let v = y - r; v <= y + r; v++)
      for (let u = x - r; u <= x + r; u++) {
        const d = (v - y) ** 2 + (u - x) ** 2;
        if (!w.inside(u, v) || (!square && d > r * r)) continue;
        const m = w.read(u, v);
        if (id >= 0) {
          if (id === 24 && !water(m) && m !== 24) continue;
          w.write(
            u,
            v,
            id,
            undefined,
            id === 21 || id === 22
              ? 245
              : id === 26
                ? 28
                : id === 25
                  ? 173
                  : undefined,
          );
        } else if (tool === "Заморозить") {
          if (water(m)) w.write(u, v, 23, m === 21 ? 104 : hAt(w, u, v), 230);
          else if ([4, 5, 8, 20, 25].includes(m))
            w.write(u, v, 7, hAt(w, u, v), 215);
        } else if (tool === "Оттепель") {
          const h = hAt(w, u, v);
          if (m === 23)
            w.write(u, v, h >= 100 ? 21 : h < 54 ? 0 : h < 82 ? 1 : 2, h, 240);
          else if (m === 7) w.write(u, v, h > 169 ? 6 : 4, h, 210);
        } else if (
          tool === "Озеленить" &&
          [3, 4, 8, 10, 15, 20, 22, 26].includes(m)
        ) {
          const choice = hash(u, v, w.c.seed) % 100;
          w.write(
            u,
            v,
            choice < 23 ? 5 : choice < 39 ? 25 : choice < 42 ? 14 : 4,
            Math.max(hAt(w, u, v), 113),
            182,
          );
        } else if (["Выше", "Ниже", "Сгладить"].includes(tool)) {
          const h =
              w.chunks.get(key(u, v)) ?? w.getOrCreateChunk(u >> 8, v >> 8),
            z = h.elevation[index(u, v)];
          const e =
            tool === "Сгладить"
              ? Math.round(
                  (z +
                    heightAt(w, u + 1, v) +
                    heightAt(w, u - 1, v) +
                    heightAt(w, u, v + 1) +
                    heightAt(w, u, v - 1)) /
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
        } else if (tool === "Дождь" || tool === "Гроза")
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
    mourn(this, i);
    bereave(this, i);
    bequeath(this, i);
    // What the land gave returns to the land.
    if (this.laws.regrowth && this.w.read(p.x[i], p.y[i]) === 4) this.w.write(p.x[i], p.y[i], 25, heightAt(this.w, p.x[i], p.y[i]), 180, false);
    if (p.sick[i] === 2) turn(this, i);
    if (p.stars.includes(i))
      this.log({ x: p.x[i], y: p.y[i] }, 6, "Умер · " + p.name(i));
    if (!t.pop) this.desert(t, p.town[i]);
    if (t.mayor === i || this.nations[t.nation].king === i) this.succeed(t, i);
  }
  // Colonists carry the common trait of their old home along.
  private colony(a: Trip, home: Town) {
    const id = this.towns.length,
      from = this.p.nextSerial;
    this.found(a.x, a.y, a.power, home.nation, home.race);
    const t = this.towns[id];
    if (!t) return;
    if (home.breed !== undefined) t.breed = home.breed;
    if (home.strain !== undefined)
      this.p.near(t.x, t.y, 1, (i) => {
        if (this.p.serial[i] >= from) this.p.gene[i] = 1 << home.strain!;
      });
  }
  desert(t: Town, i: number) {
    delete t.camp;
    delete t.strain;
    delete t.wall;
    delete t.works;
    // An empty town stays on the map as a field of ruins for a generation.
    for (const b of t.houses) collapse(this, t, b, 30);
    t.houses = [];
    t.soldiers = 0;
    this.log(t, 6, "Опустел · " + t.name);
    for (const [id, town] of this.borders) if (town === i) this.borders.delete(id);
  }
  step() {
    this.tick++;
    if (this.tick % 80 === 0) this.#paths.clear();
    const { p, w, tick } = this;
    if (this.hazards.length) disasters(this);
    if(this.titans.length) march(this);
    monsters(this);
    heroes(this);
    dynasties(this);
    relics(this);
    wonders(this);
    spirits(this);
    weatherRuins(this);
    weatherEvents(this);
    if (tick % 8 === 0) fightFires(this);
    nature(this);
    if (tick % 10 === 0 && respond(this)) this.#paths.clear();
    this.effects = this.effects.filter((a) => a.end > tick);
    const self = this.avatar ? embody(this) : -1;
    for (let i = tick % 4; i < p.count; i += 4) {
      if (!p.hp[i]) continue;
      const t = this.towns[p.town[i]],
        s = t.stock,
        x = p.x[i],
        y = p.y[i],
        m = w.read(x, y),
        trait = p.trait[i],
        bits = p.gene[i],
        spell = p.mark[i] && marked(this, i);
      if (tick % 40 < 4) {
        if (
          p.age[i] >= adultAge &&
          this.laws.foodChain &&
          this.animals.length &&
          p.job[i] === 7
        ) {
          const prey = this.animals.find(
            (a) => a.kind === "Олень" && a.food > 0 && dist(a, { x, y }) < 3,
          );
          if (prey) {
            prey.food = 0;
            s[0] += 8;
          }
        }
        if (this.laws.aging) p.age[i]++;
        if (t.economy.smog > 65 && this.r.next() < 0.18)
          p.hp[i] = Math.max(1, p.hp[i] - 5);
        if (t.economy.health >= 40 && !p.sick[i] && p.hp[i] > 1)
          p.hp[i] = Math.min(100, p.hp[i] + 3);
        if (bits & gene.glow || spell === blessing) p.hp[i] = Math.min(100, p.hp[i] + 3);
        if (spell === curse && p.hp[i] > 30) p.hp[i] -= 6;
        feel(this, i);
        p.hunger[i] += 5;
        if (s[0] > 0) {
          s[0] = Math.max(0, s[0] - (bits & gene.giant ? 2 : 1));
          p.hunger[i] = 0;
        }
        if (p.age[i] === 120 && trait !== 7 && this.r.next() < 0.25)
          p.trait[i] = p.job[i] === 6 ? 4 : 1;
        if (
          this.laws.infection &&
          p.sick[i] === 1 &&
          this.r.next() < (knows(this.nations[t.nation], "sanitation") && has(t, clinic) ? 0.15 : 0.3) * (1 - t.economy.health / 100)
        )
          p.near(x, y, 2, (j) => {
            if (!(p.gene[j] & gene.hide) || this.r.next() < 0.2) p.sick[j] ||= 1;
          });
        if (p.sick[i] && this.r.next() < t.economy.health / 100) p.sick[i] = 0;
        if (p.hp[i] <= 1 || p.hunger[i] > 25 || p.sick[i])
          p.hp[i] = Math.max(0, p.hp[i] - 10);
        if (
          this.laws.aging &&
          p.age[i] >
            (trait === 5 ? 600 : 360) + t.economy.health + races[p.race[i]].life - (bits & gene.frail ? 80 : 0)
        )
          p.hp[i] = 0;
      }
      if (m === 9 || m === 11 || (water(m) && !(bits & gene.gills))) p.hp[i] = Math.max(0, p.hp[i] - 12);
      if (!p.hp[i]) {
        this.death(i);
        continue;
      }
      // Someone the player lives as makes their own decisions.
      if (i === self) continue;
      if (p.safeUntil[i] > tick && this.walk(x, y)) continue;
      if (p.safeUntil[i]) {
        p.safeUntil[i] = 0;
        p.targetX[i] = t.x;
        p.targetY[i] = t.y;
      }
      const shelter =
        t.camp &&
        this.walk(t.camp.x, t.camp.y) &&
        (!this.walk(t.x, t.y) ||
          ((p.hp[i] < 80 || p.sick[i] || p.hunger[i] > 15) && s[0] > 0))
          ? t.camp
          : undefined;
      if (shelter) {
        p.targetX[i] = shelter.x;
        p.targetY[i] = shelter.y;
        if ((x - shelter.x) ** 2 + (y - shelter.y) ** 2 <= 4 && this.walk(x, y))
          continue;
      }
      const rest = !shelter && !p.cargo[i] ? bed(this, i) : undefined;
      if (rest) {
        if (x === rest.x && y === rest.y) {
          // Waking up starts a new day from home, not a delivery.
          p.targetX[i] = t.x;
          p.targetY[i] = t.y;
          if (tick % 40 < 4 && p.hp[i] < 100) p.hp[i]++;
          continue;
        }
        p.targetX[i] = rest.x;
        p.targetY[i] = rest.y;
      } else if (!shelter && p.age[i] < adultAge) raiseChild(this, t, i);
      else if (!shelter && !(p.mate[i] >= 0 && stroll(this, t, i))) {
        if (p.cargo[i] && Math.abs(x - t.x) + Math.abs(y - t.y) < 3) {
          const load =
            (trait === 0 || trait >= 6 || spell === blessing ? 5 : spell === curse ? 1 : 3) +
            (bits & gene.giant ? 2 : 0) +
            Number(p.cargo[i] === 1 ? knows(this.nations[t.nation], "baskets") :
              (p.cargo[i] === 2 || p.cargo[i] === 3) && knows(this.nations[t.nation], "flint")) +
            Math.floor(p.skill[i] / 50) +
            (p.cargo[i] <= 2 ? races[p.race[i]].crops : races[p.race[i]].ores) +
            (p.job[i] === 2 && this.nations[t.nation].knowledge >= 300 ? 2 : 0);
          // A rested town works harder by day, a miserable one drags its feet.
          s[p.cargo[i] - 1] += Math.max(1, load + (this.laws.sleep ? Math.ceil(load * 0.8) : 0) + (p.mood[i] >= 75 ? 1 : p.mood[i] < 25 ? -1 : 0));
          if (spell !== curse)
            p.skill[i] = Math.min(100, p.skill[i] + (bits & gene.keen ? 2 : 1) * (knows(this.nations[t.nation], "guilds") ? 2 : 1));
          p.cargo[i] = 0;
        }
        // Home is a delivery point only. A fresh order must send the worker
        // outside before any goods can be picked up, even on the first tick.
        const call = p.cargo[i] || !t.works ? undefined : duty(this, t, i);
        if (
          !p.cargo[i] &&
          !call &&
          (x !== t.x || y !== t.y) &&
          x === p.targetX[i] &&
          y === p.targetY[i]
        ) {
          const job = p.job[i];
          if ((m === 5 || m === 20) && job === 1) {
            p.cargo[i] = 2;
            w.write(
              x,
              y,
              m === 5 ? 15 : 8,
              heightAt(w, x, y),
              undefined,
              false,
            );
            s[1] += 3;
          } else if ((m === 12 || m === 13 || m === 30) && job === 2) {
            p.cargo[i] = m === 12 ? 4 : m === 13 ? 5 : 6;
            // Veins run out little by little and leave bare ground.
            if (this.r.next() < 0.06) w.write(x, y, 8, heightAt(w, x, y), undefined, false);
          }
          else if (m === 14) {
            p.cargo[i] = 1;
            w.write(x, y, 15, heightAt(w, x, y), undefined, false);
          } else if (job === 5 && has(t, 7) && s[5] > 0) {
            // A merchant needs an actual market and a good to exchange.
            s[5]--;
            p.cargo[i] = 5;
          } else p.cargo[i] = [1, 2, 3, 2, 4, 3, 1, 1][job];
        }
        if (call) {
          // Whoever is needed at a building site stays there until it stands.
          p.targetX[i] = call.x;
          p.targetY[i] = call.y;
        } else if (p.cargo[i]) {
          p.targetX[i] = t.x;
          p.targetY[i] = t.y;
        } else if (
          (p.targetX[i] === t.x && p.targetY[i] === t.y) ||
          !this.walk(p.targetX[i], p.targetY[i]) ||
          this.r.next() < 0.025
        ) {
          const job = p.job[i];
          const work = [2, -1, -1, 3, 6, 7, 6, -1][job];
          const post =
            work >= 0 && hash(i, tick, 12) % 3 === 0
              ? t.houses.find((h) => h.kind === work && h.hp > 0)
              : undefined;
          if (post && this.walk(post.x, post.y)) {
            p.targetX[i] = post.x;
            p.targetY[i] = post.y;
          } else
            for (let a = 0; a < 6; a++) {
              const u = t.x + Math.floor(this.r.next() * 25) - 12,
                v = t.y + Math.floor(this.r.next() * 25) - 12;
              if (
                Math.abs(u - t.x) + Math.abs(v - t.y) >= 4 &&
                this.walk(u, v)
              ) {
                p.targetX[i] = u;
                p.targetY[i] = v;
                const target = w.read(u, v);
                if (
                  target === [4, 5, 12, 16, 17, 17, 16, 14][job] ||
                  (job === 2 && (target === 13 || target === 30))
                )
                  break;
              }
            }
        }
      }
      const via = t.wall ? passage(this, t, x, y, p.targetX[i], p.targetY[i]) : undefined;
      const goalX = via ? via.x : p.targetX[i],
        goalY = via ? via.y : p.targetY[i];
      const dx = Math.sign(goalX - x),
        dy = Math.sign(goalY - y);
      let u = x + dx,
        v = y + dy;
      if (!this.walk(u, v)) {
        let home;
        if (p.cargo[i] || shelter) {
          const dest = shelter ?? t,
            key = shelter ? -p.town[i] - 1 : p.town[i];
          let field = this.#paths.get(key);
          if (
            !field ||
            field.center !== dest ||
            field.revision !== w.movementRevision
          ) {
            field = new HomeField(dest, w);
            this.#paths.set(key, field);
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
      } else if (stands(t) && masonry(this, t, u, v)) {
        // Slide along the masonry. Someone boxed in uses the postern.
        if (dx && this.walk(u, y) && !masonry(this, t, u, y)) v = y;
        else if (dy && this.walk(x, v) && !masonry(this, t, x, v)) u = x;
      }
      if (this.walk(u, v)) {
        p.move(i, u, v);
        if (bits & gene.swift && !via && p.age[i] >= adultAge && this.walk(u + dx, v + dy) &&
          (u !== p.targetX[i] || v !== p.targetY[i])) {
          const a = u === p.targetX[i] ? u : u + dx,
            b = v === p.targetY[i] ? v : v + dy;
          if (this.walk(a, b)) {
            u = a;
            v = b;
            p.move(i, u, v);
          }
        }
        if (tick % 12 < 4 && p.age[i] >= adultAge && w.read(u, v) === 4) {
          const k = v * 10000 + u;
          if ((this.traffic[k] = (this.traffic[k] ?? 0) + 1) === 9)
            w.write(u, v, 16, heightAt(w, u, v), undefined, false);
        }
      }
    }
    advance(this);
    const due: number[] = [];
    let brood = false;
    for (let i = 0; i < this.towns.length; i++)
      if (this.towns[i].pop && this.at(i) % 20 === 0) {
        due.push(i);
        brood ||= this.turn % 80 === 0;
      }
    const families =
      brood && this.laws.births ? parents(this, due) : undefined;
    for (const i of due) {
      const t = this.towns[i];
      if (t.pop) this.manage(t, i, families?.[i]);
    }
    if (tick % 3 === 0) this.travel();
    if (tick % 100 === 0) pruneLinks(this);
    if (this.story && tick % 10 === 0) trackStory(this);
    record(this);
    if (tick % 40 === 0) chronicle(this);
  }
  succeed(t: Town, i: number) {
    const n = this.nations[t.nation],
      p = this.p;
    const who = p.serial[i];
    let mayor = -1,
      monarch = -1,
      local = -1,
      national = -1;
    for (let j = 0; j < p.count; j++) {
      const home = this.towns[p.town[j]];
      if (!p.hp[j] || home.nation !== t.nation) continue;
      const score =
        (p.age[j] >= adultAge ? 8 : 0) +
        (p.parent[j] === who || p.second[j] === who ? 4 : 0) +
        (home.mayor === j ? 2 : 0) +
        (p.trait[j] === 1 ? 1 : 0) +
        (p.clan[i] && p.clan[j] === p.clan[i] ? 3 : 0);
      if (home === t && score > local) {
        local = score;
        mayor = j;
      }
      if (score > national) {
        national = score;
        monarch = j;
      }
    }
    if (t.mayor === i && mayor >= 0) t.mayor = mayor;
    if (n.king === i && monarch >= 0) {
      n.king = monarch;
      this.log(
        this.towns[p.town[monarch]],
        1,
        "На престоле " + p.name(monarch),
      );
    }
  }
  // A conquest or secession can move a living ruler outside their old realm.
  // Repair both sides, including old saved worlds with an invalid succession.
  electIfNeeded(nation: number) {
    const n = this.nations[nation],
      p = this.p;
    if (p.hp[n.king] && this.towns[p.town[n.king]].nation === nation) return;
    const capital = this.towns.find((a) => a.pop && a.nation === nation);
    if (capital) this.succeed(capital, n.king);
  }
  manage(t: Town, i: number, parent?: number) {
    this.at(i);
    const n = this.nations[t.nation],
      s = t.stock,
      k = this.p.trait[n.king],
      w = this.w;
    if (this.turn % 80 === 40) court(this, t, i);
    const level = era(n.knowledge);
    const timber = knows(n, "frames") ? 3 : 4, repair = knows(n, "joints") ? 1 : 2;
    const weather = climate(w, this.tick, this.laws, this.fronts, t.x, t.y);
    // An explicit building order has first choice of incoming supplies.
    // Otherwise routine upgrades can consume every last stone indefinitely.
    const priority = t.project && !t.project.auto;
    if (priority) construct(this, t, level);
    const reserve = reservedStone(this, t) + owed(t, 2);
    t.houses = t.houses.filter((b) => {
      if (w.read(b.x, b.y) === 9 || !this.walk(b.x, b.y)) b.hp -= 40;
      if (b.hp <= 0) {
        collapse(this, t, b);
        return false;
      }
      if (b.kind === 2) {
        const base =
          level === 0 ? 2 : (t.culture === 0 ? 12 : 8) + (level >= 5 ? 4 : 0);
        const irrigation =
          weather.wet < 95 && t.houses.some((h) => h.kind === 4) ? 2 : 0;
        s[0] +=
          Math.round(base * weather.yield) +
          fieldBonus(this, b.x, b.y) +
          irrigation + Number(knows(n, "plough")) +
          (weather.wet < 95 && knows(n, "canals") ? 2 : 0) +
          (weather.wet < 95 && n.satellite && knows(n, "agromet") ? 3 : 0) +
          (weather.degrees > 0 && has(t, sites.terraces) ? 2 : 0) +
          (weather.wet < 95 && has(t, sites.radar) ? 3 : 0);
      }
      if (level === 0 && b.kind === 0) s[0] += 3;
      if (b.kind === 8) s[0] += t.culture === 2 ? 10 : 6;
      if (b.kind === 20) {
        const fields = t.houses.filter((h) => h.kind === 2 && h.hp > 0).length;
        if (fields && weather.degrees >= 0) s[0] += Math.min(8, fields * 2);
      }
      if (this.turn % 200 === 0) {
        b.hp -= 2;
        if (b.hp < 80 && s[1] >= repair) {
          b.hp = 100;
          s[1] -= repair;
        }
        if (
          b.kind < sites.smokehouse &&
          level >= b.level &&
          s[2] > 4 + reserve &&
          b.level < 3
        ) {
          b.level++;
          s[2] -= 4;
          b.hp = 100;
          if ([1, 9].includes(b.kind)) b.kind = b.level === 2 ? 9 : 10;
        }
      }
      return true;
    });
    if (
      t.port &&
      (!navigable(w.read(t.port.x, t.port.y)) ||
        !t.houses.some((b) => b.kind === 8))
    )
      delete t.port;
    if (!t.houses.length && !this.walk(t.x, t.y)) return;
    fortify(this, t, i, level, reserve);
    erect(this, t, i, level);
    const open = roomFor(t),
      spare = owed(t, 1);
    const restored = open && rebuild(this, t, timber, reserve, spare);
    const standard = [...t.houses, ...(t.works ?? [])].filter((h) => h.kind < 11 && h.kind !== 8);
    if (
      open &&
      !restored &&
      s[1] >= timber + spare &&
      s[2] >= 2 + reserve &&
      standard.length < Math.min(40, t.pop + 2)
    ) {
      const a = standard.length;
      let kind =
        [0, 1, 2, 3, 4, 5, 6, 7].find(
          (k) =>
            !standard.some(
              (h) => h.kind === k || (k === 1 && [9, 10].includes(h.kind)),
            ) &&
            (k !== 2 || level >= 1),
        ) ?? (a % 4 === 2 && level >= 1 ? 2 : 1);
      if (
        a >= 8 &&
        level >= 3 &&
        !t.houses.some((h) => h.kind === 20) &&
        !planned(t, 20) &&
        t.houses.some((h) => h.kind === 2)
      )
        kind = 20;
      // People without a roof come before the next workshop.
      const coming = 4 * (t.works?.filter((h) => h.kind === 1).length ?? 0);
      if (a >= 3 && t.pop + 4 > housing(t) + coming) kind = 1;
      const berth =
        level >= 4 && !t.port && !planned(t, 8) && a >= 4 && (a === 4 || this.turn % 200 === 0)
          ? harbour(this, t)
          : undefined;
      const site = berth ?? buildSite(this, t, kind);
      if (site) {
        lay(t, site, berth ? 8 : kind, timber, 2, 6, berth?.water);
      }
    }
    if (this.turn % 100 === 0) publicWorks(this, t, level);
    worship(this, t, i, level);
    culture(this, t, i, level);
    if (has(t, sites.quarry)) s[2] += 2;
    if (s[0] < t.pop * 2 && has(t, sites.smokehouse) && this.laws.foodChain) {
      let hunters = 0;
      this.p.near(t.x, t.y, 22, (j) => {
        if (
          this.p.town[j] === i &&
          this.p.job[j] === 7 &&
          this.p.age[j] >= adultAge
        )
          hunters++;
      });
      s[0] += Math.min(6, hunters * 2);
    }
    if (t.culture === 1 && this.turn % 100 === 0) s[2]++;
    if (t.race === 1 && s[0] < t.pop * 6) s[0] += 3;
    if (t.race === 2) {
      s[2]++;
      if (this.turn % 60 === 0) s[3]++;
    }
    if (level >= 2 && s[3] && s[1] && t.pop >= 5) {
      s[3]--;
      s[1]--;
      s[5] += (has(t, sites.foundry) ? 2 : 1) + Number(knows(n, "moulds"));
    }
    if (!priority) construct(this, t, level);
    if (
      t.houses.some((b) => b.kind === 6) &&
      (level < 2 ? s[1] > 2 : s[5] > 0) &&
      t.soldiers < Math.ceil(t.pop / races[t.race ?? 0].draft)
    ) {
      t.soldiers++;
      if (level < 2) s[1] -= 2;
      else s[5]--;
    }
    if (s[4]) {
      s[4]--;
      n.gold += k === 2 ? 3 : 1;
    }
    if (this.turn % 80 === 0) storeGoods(t);
    if (
      this.laws.births &&
      this.turn % 80 === 0 &&
      s[0] > t.pop * 2 &&
      t.pop < housing(t) &&
      (parent ??= parents(this, [i])[i]) >= 0 &&
      this.walk(t.x, t.y)
    ) {
      const race = this.p.race[parent],
        { breed } = races[race];
      let children = breed === 1 ? 1 : Math.floor(breed + this.r.next());
      while (children-- > 0 && this.p.canAdd(1)) {
        const child = this.p.add(t.x, t.y, i, w.c.seed, race);
        this.p.parent[child] = this.p.serial[parent];
        stir(this, parent, 15);
        const other = bond(this, parent, child);
        if (other >= 0) stir(this, other, 15);
        descend(this, t, parent, child, other);
        if (this.r.next() < 0.4) this.p.trait[child] = this.p.trait[parent];
        if (this.p.stars.includes(parent))
          this.log(t, 6, this.p.name(parent) + " · " + this.p.name(child));
        t.pop++;
        s[0] -= 3;
      }
    }
    if (this.turn % 200 === 0) this.claim(t, i);
    if (
      t.port &&
      this.turn % 100 === 0 &&
      !this.trips.some((a) => a.source === i && a.kind === "Рыбаки")
    ) {
      this.trips.push({
        ...t.port,
        kind: "Рыбаки",
        power: 6,
        route: fishRoute(this, t.port),
        source: i,
        target: i,
      });
    }
    if (
      t.culture !== n.culture &&
      this.turn % 600 === 0 &&
      this.r.next() < 0.35
    )
      t.culture = n.culture;
    if (this.turn % 100) return;
    const peers = this.towns.filter((a) => a.nation === t.nation && a.pop);
    if (peers.length > 4 && peers[0] !== t)
      t.loyalty -= k === 2 ? 9 : n.knowledge >= 1200 ? 2 : 4;
    if (peers.length === 1) t.loyalty = Math.max(10, t.loyalty);
    // Weariness adds up over years. A bad season alone never starts a revolt.
    if (peers.length > 1 && t.cheer !== undefined) t.loyalty = Math.min(100, t.loyalty + (t.cheer < 30 ? -3 : t.cheer >= 65 ? 1 : 0));
    if (t.loyalty <= 0) {
      const former = t.nation;
      t.nation = this.nations.length;
      this.nations.push({
        ...n,
        academy: inherit(n.academy),
        name: t.name,
        race: t.race,
        color: "hsl(" + i * 37 + " 85% 65%)",
        gold: 0,
        star: false,
        king: t.mayor,
      });
      delete this.nations[t.nation].emblem;
      t.loyalty = 100;
      this.electIfNeeded(former);
      this.log(t, 2, "Восстание · " + t.name);
      return;
    }
    if (
      this.laws.expansion &&
      t.pop >= 24 &&
      s[0] > 70 &&
      this.turn % 500 === 0 &&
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
        if (t.port) {
          const prev = route[route.length - 1] ?? t.port;
          if (!navigable(w.read(x, y)) || !openCorner(w, prev.x, prev.y, x, y))
            break;
        } else if (!this.walk(x, y)) break;
        route.push({ x, y });
      }
    }
    dispatch(this, t, i);
  }
  travel() {
    this.trips = this.trips.filter((a) => {
      const t = this.towns[a.source],
        b = this.towns[a.target],
        boost = travelSpeed(this, t, a.mode ?? 0, a.kind.includes("Караван"), !!a.seaLeg);
      if (
        !t.pop ||
        (b && !b.pop) ||
        (a.aid &&
          (!b?.camp ||
            this.relation(t.nation, b.nation) !== 2 ||
            dist(a.route[0] ?? a, b.camp) > 0)) ||
        (b &&
          a.kind.includes("Караван") &&
          this.relation(t.nation, b.nation) === 3)
      ) {
        refund(this, a);
        return false;
      }
      if (a.route.length) {
        for (let step = 0; step < boost && a.route.length; step++) {
          const q = a.route.pop()!;
          if (b && !a.retreat && a.kind.includes("Армия") && held(a, b, q)) {
            a.route.push(q);
            if (this.relation(t.nation, b.nation) !== 3) return false;
            return storm(this, a, t, b);
          }
          const m = this.w.read(q.x, q.y);
          // Only the sea leg may carry a vessel. Older saves without the
          // leg indices keep their historical mixed-mode routes until arrival.
          const j = a.route.length;
          const passable = a.seaLeg
            ? j >= a.seaLeg[0] && j <= a.seaLeg[1]
              ? navigable(m) && openCorner(this.w, a.x, a.y, q.x, q.y)
              : materials[m].walk
            : a.kind === "Рыбаки" || (a.kind === "Корабль" && j > 0)
              ? navigable(m)
              : materials[m].walk || (a.kind.includes("Флот") && water(m));
          if (a.mode !== 3 && !passable) {
            if (a.kind.includes("Караван")) {
              refund(this, a);
              if (!a.aid)
                this.links = this.links.filter(
                  (l) => !connects(l, a.source, a.target),
                );
            }
            return false;
          }
          a.x = q.x;
          a.y = q.y;
          pave(this, a, m);
        }
        return true;
      }
      if (!b) {
        if (
          this.towns.length < 250 &&
          dist(this.towns[this.nearest(a)], a) > 35
        )
          this.colony(a, t);
        return false;
      }
      if (a.aid) {
        receive(this, a);
        return false;
      }
      if (a.kind === "Рыбаки") {
        b.stock[0] += knows(this.nations[b.nation], "nets") ? 10 : 6;
        return false;
      }
      if (a.retreat) {
        arriveHome(this, a, t);
        return false;
      }
      if (a.kind.includes("Армия")) {
        if (this.relation(t.nation, b.nation) !== 3) return false;
        this.fx(a.x, a.y, 0);
        const defense =
          (this.nations[b.nation].knowledge >= 500 ? 2 : 0) +
          (has(b, 6) && knows(this.nations[b.nation], "armour") ? 2 : 0) +
          (has(b, watchtower) ? 3 : 0) +
          (has(b, sites.fortress) ? 5 : 0) +
          b.soldiers +
          races[b.race ?? 0].defence +
          champions(this, a.target) +
          (b.strain === 6 ? 4 : 0) +
          b.pop / 12 +
          this.nations[b.nation].knowledge / 130;
        a.round = (a.round ?? 0) + 1;
        if (a.round < 7) {
          if (this.r.next() * (a.power + defense) < defense) a.power--;
          else
            this.p.near(b.x, b.y, 4, (j) => {
              if (this.p.town[j] === a.target) {
                this.p.hp[j] = Math.max(1, this.p.hp[j] - (this.p.gene[j] & gene.hide ? 3 : 6) - (a.weapon ?? 0));
                const x = this.p.x[j],
                  y = this.p.y[j],
                  u = x + (Math.sign(x - b.x) || 1),
                  v = y + Math.sign(y - b.y);
                if (this.walk(u, v)) this.p.move(j, u, v);
              }
            });
          if (a.power <= 0) glory(this, a.target, b, 0);
          else if (shaken(a)) return retreat(this, a, t, b);
          return a.power > 0;
        }
        if (a.power + this.r.next() * 6 > defense) {
          b.soldiers = 0;
          plunder(this, a.target, a.source);
          const former = b.nation;
          b.nation = t.nation;
          b.loyalty = 60;
          rouse(this, a.target, -20);
          rouse(this, a.source, 8);
          if (b.wall) b.wall.hp = 0;
          this.electIfNeeded(former);
          this.log(b, 2, "Захвачен " + b.name);
          glory(this, a.source, t, 1);
        } else {
          if (b.houses.length > 1) collapse(this, b, b.houses.pop()!);
          glory(this, a.target, b, 0);
          if (a.power > 1) return retreat(this, a, t, b);
          rouse(this, a.target, 10);
        }
      } else {
        deliver(this, a);
        preach(this, t.nation, b.nation);
        exchangeWords(this, t, b);
      }
      return false;
    });
  }
}
function hAt(w: ChunkStore, x: number, y: number) {
  return (w.chunks.get(key(x, y)) ?? w.getOrCreateChunk(x >> 8, y >> 8))
    .elevation[index(x, y)];
}
