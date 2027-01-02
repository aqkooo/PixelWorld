import { emblems } from "./registry/heraldry";
import { flight } from "./titans";
import { races } from "./registry/races";
import { validAvatar } from "./avatar";
import { validMonsters } from "./monsters";
import { validHeroes } from "./heroes";
import { validBreeds, validLineage } from "./lineage";
import { validWonders } from "./wonders";
import { validWorks } from "./works";
import { validWalls } from "./walls";
import { grief, validCouples } from "./couples";
import { validFaith } from "./faith";
import { validCulture, speak } from "./culture";
import { lastBuilding } from "./registry/culture";
import { validAcademy } from "./discoveries";
import { validSeries } from "./almanac";
import { validAnnals } from "./annals";
import { validStory } from "./story";
import { maxCyclones, maxSurges, maxWet } from "./waterCycle";
import { materials } from "./registry/materials";
import { rules } from "./registry/laws";
import {
  economy,
  lastEra,
  priorities,
  modes,
  storageCapacity,
} from "./registry/eras";
import { powers } from "./registry/disasters";
import { Game } from "./game";
import { maxLinks, packageSize } from "./exchange";
import { validCamp } from "./relief";
import { capacity, fields } from "./entities/people";
import { jobs, traits } from "./registry/tools";
import { fauna } from "./registry/fleet";
import { validProject } from "./projects";
export function save(g: Game) {
  const { w, p, r, ...data } = g;
  return JSON.stringify({
    version: 2,
    c: w.c,
    random: r.state,
    data: { ...data, borders: [...g.borders] },
    changes: [...w.changes],
    active: [...w.active],
    fires: [...w.fires],
    people: Object.fromEntries(
      fields.map((k) => [k, Array.from(p[k].subarray(0, p.count))]),
    ),
    stars: p.stars,
    names: p.names,
    nextSerial: p.nextSerial,
    cursor: p.cursor,
  });
}
export function restore(json: string) {
  const d = JSON.parse(json);
  if (
    ![1, 2].includes(d.version) ||
    !Array.isArray(d.people?.x) ||
    d.people.x.length > 65536 ||
    !Array.isArray(d.changes) ||
    !Array.isArray(d.data?.towns)
  )
    throw Error("Неверный файл");
  const invalid = () => {
    throw Error("Повреждённое сохранение");
  };
  for (const k of [
    "towns",
    "nations",
    "animals",
    "history",
    "effects",
    "trips",
    "borders",
  ])
    if (!Array.isArray(d.data[k])) invalid();
  // Upgrade worlds made before identities were separated from array slots.
  const count = d.people.x.length;
  if (d.people.serial === undefined && d.nextSerial === undefined) {
    d.people.serial = Array.from({ length: count }, (_, i) => i);
    d.nextSerial = count;
    d.cursor = 0;
  }
  if (d.people.safeUntil === undefined)
    d.people.safeUntil = new Array(count).fill(0);
  if (d.people.skill === undefined) d.people.skill = new Array(count).fill(0);
  if (d.people.mood === undefined) d.people.mood = new Array(count).fill(60);
  for (const k of ["mate", "second"]) if (d.people[k] === undefined) d.people[k] = new Array(count).fill(-1);
  for (const k of ["race", "gene", "clan", "mark", "markUntil", "vow"])
    if (d.people[k] === undefined) d.people[k] = new Array(count).fill(0);
  if (
    !Number.isSafeInteger(d.nextSerial) ||
    d.nextSerial < count ||
    d.nextSerial > 0x7fffffff ||
    !Number.isInteger(d.cursor) ||
    d.cursor < 0 ||
    d.cursor >= capacity
  )
    invalid();
  for (const k of fields)
    if (
      !Array.isArray(d.people[k]) ||
      d.people[k].length !== d.people.x.length ||
      !d.people[k].every(Number.isInteger)
    )
      invalid();
  if (
    !Array.isArray(d.stars) ||
    !d.names ||
    !d.data.ties ||
    !d.data.traffic ||
    !Number.isSafeInteger(d.data.tick) ||
    d.data.tick < 0 ||
    !Number.isInteger(d.random)
  )
    invalid();
  const g = new Game(d.c),
    p = g.p,
    w = g.w;
  const person = (i: number) => Number.isInteger(i) && i >= 0 && i < count;
  if (
    new Set(d.people.serial).size !== count ||
    !d.stars.every(person) ||
    new Set(d.stars).size !== d.stars.length ||
    Array.isArray(d.names) ||
    typeof d.names !== "object" ||
    Object.entries(d.names).some(
      ([id, v]) =>
        !Number.isInteger(+id) ||
        +id < 0 ||
        +id >= d.nextSerial ||
        typeof v !== "string" ||
        v.length > 128,
    ) ||
    d.data.towns.length > capacity ||
    !Array.isArray(d.active) ||
    !Array.isArray(d.fires)
  )
    invalid();
  for (let i = 0; i < count; i++) {
    const a = d.people;
    if (
      !w.inside(a.x[i], a.y[i]) ||
      !w.inside(a.targetX[i], a.targetY[i]) ||
      a.town[i] < 0 ||
      a.town[i] >= d.data.towns.length ||
      a.serial[i] < 0 ||
      a.serial[i] >= d.nextSerial ||
      a.parent[i] < -1 ||
      a.parent[i] >= d.nextSerial ||
      a.age[i] < 0 ||
      a.age[i] > 65535 ||
      a.hunger[i] < 0 ||
      a.hunger[i] > 255 ||
      a.hp[i] < 0 ||
      a.hp[i] > 100 ||
      !jobs[a.job[i]] ||
      !traits[a.trait[i]] ||
      a.cargo[i] < 0 ||
      a.cargo[i] > 6 ||
      a.sick[i] < 0 ||
      a.sick[i] > 2 ||
      a.safeUntil[i] < 0 ||
      a.safeUntil[i] > Math.min(0xffffffff, d.data.tick + 2100) ||
      !races[a.race[i]] ||
      a.gene[i] < 0 ||
      a.gene[i] > 255 ||
      a.clan[i] < 0 ||
      a.clan[i] > d.nextSerial ||
      a.mark[i] < 0 ||
      a.mark[i] > 2 ||
      a.markUntil[i] < 0 ||
      a.markUntil[i] > d.data.tick + 960 ||
      a.mood[i] < 0 ||
      a.mood[i] > 100 ||
      a.mate[i] < -1 ||
      a.mate[i] >= d.nextSerial ||
      a.second[i] < -1 ||
      a.second[i] >= d.nextSerial ||
      a.vow[i] < 0 ||
      a.vow[i] > d.data.tick + grief ||
      a.skill[i] < 0 ||
      a.skill[i] > 100
    )
      invalid();
  }
  for (const k of [
    "towns",
    "nations",
    "animals",
    "history",
    "effects",
    "trips",
    "ties",
    "traffic",
    "tick",
  ] as const) {
    if (typeof d.data[k] !== typeof g[k]) throw Error(k);
    Object.assign(g, { [k]: d.data[k] });
  }
  if (d.data.story !== undefined) {
    if (!validStory(g, d.data.story)) invalid();
    g.story = d.data.story;
  }
  if (d.data.series !== undefined) {
    if (!validSeries(d.data.series, g)) invalid();
    g.series = d.data.series;
  }
  if (d.data.annals !== undefined) {
    if (!validAnnals(d.data.annals, g)) invalid();
    g.annals = d.data.annals;
  }
  if (d.data.laws !== undefined) {
    if (!d.data.laws || typeof d.data.laws !== "object") invalid();
    for (const [rule] of rules) {
      const value = d.data.laws[rule];
      if (value === undefined) {
        // An old world keeps the peace its player is used to.
        if (rule === "calamities") g.laws.calamities = false;
        continue;
      }
      if (typeof value !== "boolean") invalid();
      g.laws[rule] = value;
    }
  }
  if (d.data.links !== undefined) {
    if (!Array.isArray(d.data.links) || d.data.links.length > maxLinks)
      invalid();
    g.links = d.data.links;
    for (const l of g.links) {
      if (
        ![l.from, l.to, l.last, l.mode, l.deliveries, l.volume].every(
          Number.isSafeInteger,
        ) ||
        !g.towns[l.from] ||
        !g.towns[l.to] ||
        l.from === l.to ||
        l.last < 0 ||
        l.last > g.tick ||
        l.deliveries < 0 ||
        l.volume < 0 ||
        !modes[l.mode] ||
        typeof l.sea !== "boolean" ||
        !Array.isArray(l.via) ||
        l.via.length < 1 ||
        l.via.length > 10001 ||
        (l.berths !== undefined &&
          (!l.sea ||
            !Array.isArray(l.berths) ||
            l.berths.length !== 2 ||
            !l.berths.every(Number.isSafeInteger) ||
            l.berths[0] < 0 ||
            l.berths[0] > l.berths[1] ||
            l.berths[1] >= l.via.length)) ||
        l.via.some((q) => !w.inside(q.x, q.y))
      )
        invalid();
    }
  }
  if (d.data.avatar !== undefined) {
    if (!validAvatar(g, d.data.avatar, d.nextSerial, count)) invalid();
    g.avatar = d.data.avatar;
  }
  if (d.data.undead !== undefined || d.data.dragons !== undefined) {
    const { undead = [], dragons = [] } = d.data;
    if (!validMonsters(g, undead, dragons)) invalid();
    g.undead = undead;
    g.dragons = dragons;
  }
  if (d.data.heroes !== undefined) {
    if (!validHeroes(d.data.heroes, d.nextSerial, count)) invalid();
    g.heroes = d.data.heroes;
  }
  if (d.data.clans !== undefined) {
    p.nextSerial = d.nextSerial;
    if (!validLineage(g, d.data.clans)) invalid();
    g.clans = d.data.clans;
  }
  if (d.data.tongues !== undefined) {
    g.tongues = d.data.tongues;
    g.relics = d.data.relics;
    g.nextWork = d.data.nextWork;
  }
  if (d.data.anomalies !== undefined) {
    g.age = d.data.age;
    g.anomalies = d.data.anomalies;
    g.spirits = d.data.spirits;
  }
  if (!validWonders(g)) invalid();
  if (d.data.ruins !== undefined) g.ruins = d.data.ruins;
  if (!validWalls(g) || !validWorks(g)) invalid();
  w.age = g.age?.kind ?? 0;
  if (!validFaith(g) || !validBreeds(g) || !validCulture(g)) invalid();
  // Worlds from before the languages find their voice on loading.
  if (d.data.tongues === undefined) g.towns.forEach((t, i) => t.pop && speak(g, t, i));
  for (const a of [...g.towns, ...g.nations])
    if (a.race !== undefined && !races[a.race]) invalid();
  if (d.data.fronts !== undefined) {
    if (!Array.isArray(d.data.fronts) || d.data.fronts.length > 32) invalid();
    g.fronts = d.data.fronts;
    for (const f of g.fronts) {
      // Early atlas builds extended a dragged front by up to three ticks
      // without moving the start. Preserve the actual expiry on import.
      const span = f?.end - f?.start;
      if (
        Number.isInteger(f?.start) &&
        f.start <= g.tick &&
        span > 80 &&
        span <= 83 &&
        f.end <= g.tick + 80
      )
        f.start = f.end - 80;
      if (
        !w.inside(f.x, f.y) ||
        ![1, 2, 4].includes(f.kind) ||
        ![f.r, f.start, f.end].every(Number.isSafeInteger) ||
        f.r < 1 ||
        f.r > 128 ||
        f.end <= g.tick ||
        f.start > g.tick ||
        f.end - f.start !== 80
      )
        invalid();
    }
  }
  const cell = (id: number) =>
    Number.isSafeInteger(id) && w.inside(id % 10000, Math.floor(id / 10000));
  const packed = (value: number) =>
    Number.isInteger(value) &&
    value >= 0 &&
    value <= 0xffffff &&
    !!materials[value & 255];
  if (d.data.surges !== undefined) {
    if (!Array.isArray(d.data.surges) || d.data.surges.length > maxSurges)
      invalid();
    g.surges = d.data.surges;
    for (const f of g.surges) {
      if (
        !f ||
        !w.inside(f.x, f.y) ||
        typeof f.tsunami !== "boolean" ||
        ![f.r, f.start, f.head, f.level, f.depth].every(Number.isInteger) ||
        f.r < 1 ||
        f.r > 44 ||
        f.level < 1 ||
        f.level > 157 ||
        f.start > g.tick ||
        f.start < g.tick - 100 ||
        f.depth < 0 ||
        f.depth > f.r + 1 ||
        !Array.isArray(f.queue) ||
        !f.queue.length ||
        f.queue.length > maxWet ||
        f.head < 0 ||
        f.head > f.queue.length ||
        (f.depth > f.r && f.head !== f.queue.length) ||
        !f.queue.every(cell) ||
        new Set(f.queue).size !== f.queue.length ||
        !Array.isArray(f.wet) ||
        f.wet.length > f.queue.length
      )
        invalid();
      const seen = new Set(f.queue);
      let end = g.tick;
      for (const item of f.wet) {
        if (
          !Array.isArray(item) ||
          item.length !== 3 ||
          !seen.delete(item[0]) ||
          !packed(item[1]) ||
          !Number.isSafeInteger(item[2]) ||
          item[2] <= g.tick ||
          item[2] < end ||
          item[2] > g.tick + 41
        )
          invalid();
        end = item[2];
      }
    }
  }
  if (d.data.cyclones !== undefined) {
    if (!Array.isArray(d.data.cyclones) || d.data.cyclones.length > maxCyclones)
      invalid();
    g.cyclones = d.data.cyclones;
    for (const c of g.cyclones) {
      if (
        !c ||
        !w.inside(c.x, c.y) ||
        ![c.r, c.start, c.end, c.dx, c.dy].every(Number.isSafeInteger) ||
        c.r < 1 ||
        c.r > 11 ||
        c.start > g.tick ||
        c.end <= g.tick ||
        c.end - c.start !== 66 ||
        Math.abs(c.dx) !== 1 ||
        Math.abs(c.dy) > 1
      )
        invalid();
    }
  }
  if (d.version === 1) {
    for (const n of g.nations) {
      n.policy = 0;
      n.tax = 1;
      n.satellite = false;
    }
    for (const t of g.towns) t.economy = economy();
  }
  for (const t of g.towns) {
    const e = t.economy;
    if (!e) invalid();
    for (const k of ["solar", "thermal", "wind", "battery"] as const) {
      if (e[k] === undefined) e[k] = 0;
      if (!Number.isInteger(e[k])) invalid();
    }
    if (
      e.battery > storageCapacity ||
      e.solar > 22 ||
      ![0, 8].includes(e.wind) ||
      ![0, 14].includes(e.thermal) ||
      Object.keys(economy()).some(
        (k) =>
          !Number.isFinite(t.economy[k as keyof typeof t.economy]) ||
          t.economy[k as keyof typeof t.economy] < 0,
      )
    )
      invalid();
  }
  for (const n of g.nations)
    if (
      !validAcademy(n) ||
      !Number.isInteger(n.knowledge) ||
      n.knowledge < 0 ||
      n.knowledge > lastEra * 100 ||
      ![0, 1, 2].includes(n.tax) ||
      !Number.isInteger(n.policy) ||
      !priorities[n.policy] ||
      typeof n.satellite !== "boolean"
    )
      invalid();
  for (const trip of g.trips)
    if (
      trip.freight !== undefined &&
      !["chips", "oil", "coal"].includes(trip.freight)
    )
      invalid();
    else if (trip.mode !== undefined && !modes[trip.mode]) invalid();
  if(d.data.titans!==undefined){
    const a=d.data.titans
    if(!Array.isArray(a)||a.length>12) invalid()
    for(const t of a){
      if(t?.volley !== undefined){
        const shot=t.volley;
        if(!shot || ![shot.x,shot.y,shot.hit,shot.damage].every(Number.isSafeInteger) ||
           !w.inside(shot.x,shot.y) || shot.hit<=g.tick || shot.hit>g.tick+flight ||
           shot.damage<3 || shot.damage>52) invalid();
      }
      if(!t||![t.x,t.y,t.kind,t.hp,t.born,t.frozen].every(Number.isSafeInteger)||!w.inside(t.x,t.y)||
        t.kind<0||t.kind>2||t.hp<=0||t.hp>300||t.born<0||t.born>g.tick||t.frozen<0||t.frozen>g.tick+100 ||
        t.hide!==undefined&&!(typeof t.hide==="number"&&t.hide>=1&&t.hide<=4)) invalid()
    }
    g.titans=a
  }
  if (d.data.hazards !== undefined) {
    if (!Array.isArray(d.data.hazards) || d.data.hazards.length > 48) invalid();
    g.hazards = d.data.hazards;
    for (const h of g.hazards)
      if (
        ![h.id, h.x, h.y, h.start, h.hit, h.end, h.r, h.ring].every(
          Number.isSafeInteger,
        ) ||
        !w.inside(h.x, h.y) ||
        !powers[h.id] ||
        h.r < 1 ||
        h.r > 90 ||
        h.ring < -1 ||
        h.ring > h.r ||
        h.hit <= h.start ||
        h.end <= h.hit ||
        h.end > g.tick + 2000
      )
        invalid();
  }
  g.borders = new Map(d.data.borders);
  g.r.state = d.random;
  if (d.changes.length > w.c.width * w.c.height) invalid();
  for (const item of d.changes) {
    if (
      !Array.isArray(item) ||
      item.length !== 2 ||
      !cell(item[0]) ||
      !packed(item[1])
    )
      invalid();
    const [k, v] = item;
    w.write(k % 10000, Math.floor(k / 10000), v & 255, (v >> 8) & 255, v >> 16);
  }
  if (
    d.active.some(
      (key: number) =>
        !Number.isInteger(key) ||
        !w.inside((key % 40) * 256, Math.floor(key / 40) * 256),
    ) ||
    !d.fires.every(cell)
  )
    invalid();
  w.active = new Set(d.active);
  w.fires = new Set(d.fires);
  p.count = d.people.x.length;
  p.nextSerial = d.nextSerial;
  p.cursor = d.cursor;
  p.names = d.names;
  p.stars = d.stars;
  for (const k of fields) p[k].set(d.people[k]);
  if (!validCouples(g)) invalid();
  const populations = new Uint32Array(g.towns.length);
  for (let i = 0; i < p.count; i++) {
    if (!g.towns[p.town[i]] || !w.inside(p.x[i], p.y[i])) throw Error("Житель");
    if (p.hp[i]) {
      p.settle(i, p.x[i], p.y[i]);
      populations[p.town[i]]++;
    }
  }
  for (const t of g.towns) {
    if (!g.nations[t.nation] || !Array.isArray(t.houses) || !w.inside(t.x, t.y))
      throw Error("Город");
    w.getOrCreateChunk(t.x >> 8, t.y >> 8).hasEntities = true;
  }
  for (const [i, t] of g.towns.entries())
    if (
      t.pop !== populations[i] ||
      !Number.isInteger(t.nation) ||
      typeof t.name !== "string" ||
      !person(t.mayor) ||
      ![0, 1, 2].includes(t.culture) ||
      !Number.isInteger(t.soldiers) ||
      t.soldiers < 0 ||
      !Number.isFinite(t.loyalty) ||
      (t.port && !w.inside(t.port.x, t.port.y)) ||
      !Array.isArray(t.stock) ||
      t.stock.length !== 6 ||
      !t.stock.every((n) => Number.isSafeInteger(n) && n >= 0) ||
      t.houses.some(
        (b) =>
          !w.inside(b.x, b.y) ||
          !Number.isInteger(b.kind) ||
          b.kind < 0 ||
          b.kind > lastBuilding ||
          !Number.isFinite(b.hp) ||
          ![1, 2, 3].includes(b.level),
      )
    )
      invalid();
  for (const t of g.towns)
    if (!validProject(g, t) || !validCamp(g, t)) invalid();
  for (const a of g.trips)
    if (
      !g.towns[a.source] ||
      !Number.isInteger(a.source) ||
      !Number.isInteger(a.target) ||
      (a.target !== -1 && !g.towns[a.target]) ||
      !w.inside(a.x, a.y) ||
      !Number.isFinite(a.power) ||
      (a.aid !== undefined &&
        (a.aid !== true ||
          a.target < 0 ||
          a.target === a.source ||
          a.power !== packageSize[0] ||
          !["Караван помощи", "Флот · Караван помощи"].includes(a.kind) ||
          a.freight !== undefined ||
          ![0, 2, 3].includes(a.mode ?? -1))) ||
      !Array.isArray(a.route) ||
      typeof a.kind !== "string" ||
      (a.seaLeg !== undefined &&
        (!Array.isArray(a.seaLeg) ||
          a.seaLeg.length !== 2 ||
          !a.seaLeg.every(Number.isSafeInteger) ||
          a.seaLeg[0] < 1 ||
          a.seaLeg[1] < a.seaLeg[0] ||
          a.seaLeg[1] >= 10000 ||
          a.mode !== 0 ||
          !a.kind.startsWith("Флот · "))) ||
      a.route.some((q) => !w.inside(q.x, q.y))
    )
      invalid();
  for (const a of [...g.effects, ...g.animals, ...g.history])
    if (!w.inside(a.x, a.y)) invalid();
  if (
    g.animals.some(
      (a) => !fauna.includes(a.kind) || !Number.isFinite(a.food),
    ) ||
    g.history.some(
      (a) =>
        !Number.isInteger(a.tick) ||
        typeof a.msg !== "string" ||
        !Number.isInteger(a.type),
    )
  )
    invalid();
  for (const [, id] of g.borders) if (!g.towns[id]) invalid();
  for (const id of w.fires)
    if (![9, 11].includes(w.read(id % 10000, Math.floor(id / 10000))))
      invalid();
  for (const n of g.nations)
    if (
      typeof n.name !== "string" ||
      typeof n.color !== "string" ||
      (n.emblem !== undefined && !emblems[n.emblem]) ||
      !person(n.king) ||
      ![0, 1, 2].includes(n.culture) ||
      !Number.isSafeInteger(n.gold) ||
      n.gold < 0
    )
      invalid();
  for (const [i, t] of g.towns.entries())
    if (t.pop && (!p.hp[t.mayor] || p.town[t.mayor] !== i))
      g.succeed(t, t.mayor);
  for (const nation of new Set(
    g.towns.filter((t) => t.pop).map((t) => t.nation),
  ))
    g.electIfNeeded(nation);
  return g;
}
