import { test, expect } from "vitest";
import { Game, territory } from "../src/sim/game";
import { almanac } from "../src/sim/almanac";
import { threats, threatened } from "../src/sim/forecast";
import { housing } from "../src/sim/community";
import { arrival } from "../src/sim/exchange";
import { campLife, placeCamp, sendRelief } from "../src/sim/relief";
import { save, restore } from "../src/sim/save";
import { floodwater } from "../src/sim/waterCycle";
function setup() {
  const g = new Game({ width: 512, height: 512, seed: 91, template: 4 });
  g.found(200, 200, 20);
  g.laws.births = g.laws.diplomacy = g.laws.trade = false;
  return g;
}
function run(g: Game, n: number) {
  while (n-- > 0) g.step();
}
test("evacuation keeps workers from returning during an active strike and releases them later", () => {
  const g = setup();
  const p = g.p;
  p.cargo[0] = 2;
  g.brush("Бомба", 200, 200, 0);
  g.brush("Эвакуация", 200, 200, 0);
  run(g, 10);
  const deadline = p.safeUntil[0];
  expect(deadline).toBeGreaterThanOrEqual(g.hazards[0].end);
  expect(Math.hypot(p.x[0] - 200, p.y[0] - 200)).toBeGreaterThan(6);
  const replay = restore(save(g));
  run(g, 21);
  run(replay, 21);
  expect(p.cargo[0]).toBe(2);
  expect(p.hp[0]).toBe(100);
  expect(save(g)).toEqual(save(replay));
  run(g, 170);
  expect(p.safeUntil[0]).toBe(0);
  expect(g.hazards).toHaveLength(0);
});
test("one finite field hospital per town, with beds, conserved meals, healing and expiry", () => {
  const g = setup(),
    t = g.towns[0],
    beds = housing(t);
  g.laws.relief = false;
  expect(placeCamp(g, 200, 200)).toBeTruthy();
  g.w.write(209, 200, 0);
  expect(placeCamp(g, 209, 200)).toBeTruthy();
  expect(placeCamp(g, 300, 300)).toBeTruthy();
  g.brush("Полевой лагерь", 205, 200, 31);
  expect(housing(t)).toBe(beds + 12);
  expect(t.stock.slice(0, 3)).toEqual([180, 24, 12]);
  expect(placeCamp(g, 208, 201)).toBeTruthy();
  expect(t.stock[0]).toBe(180);
  g.p.hp[0] = 25;
  g.p.move(0, 205, 200);
  run(g, 20);
  expect(g.p.hp[0]).toBeGreaterThan(25);
  expect(t.camp?.treated).toBeGreaterThanOrEqual(1);
  expect(almanac(g).towns[0].camp?.remaining).toBe(campLife - 20);
  run(g, campLife - 20);
  expect(t.camp).toBeUndefined();
  expect(
    g.history.some((a) => a.type === 8 && a.msg.includes("Закрытие")),
  ).toBe(true);
});
test("permanent flooding moves the centre, keeps the population, sends aid and rebuilds reproducibly", () => {
  const g = setup(),
    t = g.towns[0];
  g.found(235, 200, 20, 0);
  g.w.write(200, 200, 1);
  run(g, 15);
  expect(t.camp?.manual).toBe(false);
  expect(g.trips.some((a) => a.aid)).toBe(true);
  expect(t.x).toBe(200);
  const resume = restore(save(g));
  run(resume, 128);
  run(g, 128);
  expect(save(resume)).toBe(save(g));
  expect(t.pop).toBe(20);
  expect(t.x).toBe(t.camp!.x);
  expect(g.borders.get(territory(t.x, t.y))).toBe(0);
  expect(t.houses.length).toBeGreaterThan(0);
  expect(t.camp?.received).toBe(1);
  expect(g.history.some((a) => a.msg.startsWith("Переселение"))).toBe(true);
});
test("temporary water does not displace the town, and relief can be turned off", () => {
  const g = setup(),
    t = g.towns[0];
  g.w.write(t.x, t.y, floodwater);
  run(g, 90);
  expect(t.camp).toBeTruthy();
  expect([t.x, t.y]).toEqual([200, 200]);
  g.w.write(t.x, t.y, 4);
  run(g, 70);
  expect(t.houses.length).toBeGreaterThan(0);
  const off = setup();
  off.laws.relief = false;
  off.w.write(200, 200, 1);
  run(off, 90);
  expect(off.towns[0].camp).toBeUndefined();
  expect(off.towns[0].x).toBe(200);
});
test("a convoy only charges real stock and returns its entire load after a blockade or war", () => {
  const g = setup();
  g.found(240, 200, 20);
  const t = g.towns[0],
    from = g.towns[1],
    stock = from.stock.slice();
  placeCamp(g, 208, 200);
  const before = t.stock.slice();
  expect(sendRelief(g, 0)).toBeFalsy();
  g.relation(0, 1, 2);
  expect(sendRelief(g, 0)).toBe(true);
  expect(sendRelief(g, 0)).toBeFalsy();
  expect(from.stock.slice(0, 3)).toEqual([144, 12, 6]);
  g.relation(0, 1, 3);
  expect(from.stock).toEqual(stock);
  expect(g.trips).toHaveLength(0);
  g.relation(0, 1, 2);
  sendRelief(g, 0);
  g.w.write(229, 200, 6);
  for (let i = 0; i < 18; i++) g.travel();
  expect(from.stock).toEqual(stock);
  expect(t.stock).toEqual(before);
  expect(g.trips).toHaveLength(0);
  g.w.write(229, 200, 4);
  sendRelief(g, 0);
  for (let i = 0; i < 40; i++) g.travel();
  expect(t.stock.slice(0, 3)).toEqual([196, 28, 14]);
  expect(from.stock.slice(0, 3)).toEqual([144, 12, 6]);
  expect(t.camp?.received).toBe(1);
  expect(g.nations[1].gold).toBe(0);
  expect(g.links.length).toBe(0);
});
test("an airport can reach an isolated camp and spends fuel even if the camp is lost", () => {
  const g = setup();
  g.found(450, 200, 24, 0);
  const donor = g.towns[1],
    stock = donor.stock.slice();
  placeCamp(g, 205, 200);
  expect(sendRelief(g, 0)).toBeFalsy();
  donor.economy.oil = 3;
  donor.economy.power = 2;
  donor.houses.push({ kind: 14, x: 449, y: 198, hp: 100, level: 1 });
  expect(sendRelief(g, 0)).toBe(true);
  expect(g.trips[0].mode).toBe(3);
  expect(donor.economy.oil).toBe(1);
  expect(donor.economy.power).toBe(1);
  const g2 = restore(save(g));
  for (let i = 0; i < 24; i++) g2.travel();
  expect(g2.towns[0].camp?.received).toBe(1);
  delete g.towns[0].camp;
  g.travel();
  expect(donor.stock).toEqual(stock);
  expect(donor.economy.oil).toBe(1);
});
test("dispatch skips a convoy that would arrive after the camp closes", () => {
  const g = setup();
  g.found(320, 200, 20, 0);
  placeCamp(g, 205, 200);
  const t = g.towns[1],
    stock = t.stock.slice();
  expect(arrival(g, t, 0, 116)).toBeGreaterThan(campLife);
  expect(sendRelief(g, 0)).toBeFalsy();
  expect(t.stock).toEqual(stock);
  g.nations[0].knowledge = 600;
  expect(sendRelief(g, 0)).toBe(true);
  const eta = almanac(g).towns[0].camp!.inbound[0].eta;
  run(g, eta - 1);
  expect(g.towns[0].camp?.received).toBe(0);
  g.step();
  expect(g.towns[0].camp?.received).toBe(1);
});
test("old identity arrays migrate and corrupted aid orders, timers or camps are rejected", () => {
  const g = setup();
  g.found(235, 200, 20, 0);
  placeCamp(g, 208, 200);
  sendRelief(g, 0);
  const d = JSON.parse(save(g));
  delete d.people.safeUntil;
  delete d.data.laws.relief;
  const migrated = restore(JSON.stringify(d));
  expect(migrated.p.safeUntil[0]).toBe(0);
  expect(migrated.laws.relief).toBe(true);
  d.data.trips[0].power = 19;
  expect(() => restore(JSON.stringify(d))).toThrow();
  d.data.trips.length = 0;
  d.data.towns[0].camp.x = NaN;
  expect(() => restore(JSON.stringify(d))).toThrow();
  delete d.data.towns[0].camp;
  d.people.safeUntil = Array.from(d.people.hp, () => 50000);
  expect(() => restore(JSON.stringify(d))).toThrow();
});

test("a threatened camp cannot consume donor stock when no safe ground route exists", () => {
  const g = setup();
  g.found(240, 200, 20, 0);
  placeCamp(g, 208, 200);
  g.brush("Бомба", 208, 200, 0);
  const before = save(g);
  expect(sendRelief(g, 0)).toBeFalsy();
  expect(save(g) === before).toBe(true);
});

test("aid skips a threatened donor and arrives from the safe side after reload", () => {
  const g = setup();
  g.found(240, 200, 20, 0);
  g.found(165, 200, 20, 0);
  placeCamp(g, 208, 200);
  g.brush("Бомба", 240, 200, 0);
  const stock = g.towns[1].stock.slice();
  expect(sendRelief(g, 0)).toBe(true);
  expect(g.trips[0].source).toBe(2);
  expect(g.towns[1].stock).toEqual(stock);
  const loaded = restore(save(g));
  run(g, 150);
  run(loaded, 150);
  expect(g.towns[0].camp?.received).toBeGreaterThan(0);
  expect(save(g) === save(loaded)).toBe(true);
});

test("a safe detour still delivers when only the direct road is under threat", () => {
  const g = setup();
  g.found(250, 200, 20, 0);
  placeCamp(g, 208, 200);
  g.brush("Бомба", 229, 200, 0);
  const risks = threats(g);
  expect(threatened(risks, { x: 229, y: 200 })).toBe(true);
  expect(sendRelief(g, 0)).toBe(true);
  expect(g.trips[0].route.some((p) => threatened(risks, p))).toBe(false);
  run(g, 180);
  expect(g.towns[0].camp?.received).toBeGreaterThan(0);
});
