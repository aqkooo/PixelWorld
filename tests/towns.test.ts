import { expect, test } from "vitest";
import { Game, type Trip } from "../src/sim/game";
import { asleep, bed, feel, feelings, moodOf, share } from "../src/sim/daily";
import { darkness } from "../src/sim/solar";
import { passage, solid, strength } from "../src/sim/walls";
import { restore, save } from "../src/sim/save";

const config = { width: 512, height: 512, seed: 5, template: 1 };
// A flat meadow, so that only the rules of the town decide what happens.
function plain(people = 30) {
  const g = new Game({ ...config });
  for (let y = 180; y < 330; y++) for (let x = 180; x < 330; x++) g.w.write(x, y, 4, 130, 150);
  g.laws.diplomacy = g.laws.monsters = g.laws.calamities = g.laws.wonders = g.laws.expansion = g.laws.infection = g.laws.weather = false;
  g.found(256, 256, people);
  const t = g.towns[0];
  t.stock[0] = 600;
  t.houses.push(
    ...[[4, 4], [-5, 4], [5, -5], [-5, -5], [0, 6]].map(([u, v]) => ({ x: 256 + u, y: 256 + v, kind: 1, hp: 100, level: 3 })),
  );
  return g;
}
const wall = (g: Game, level = 2) => (g.towns[0].wall = { r: 14, level, hp: strength(level), work: 0 });
const count = (g: Game, test: (i: number) => unknown) => {
  let n = 0;
  for (let i = 0; i < g.p.count; i++) if (g.p.hp[i] && test(i)) n++;
  return n;
};

test("homes are shared evenly and a new house moves few people", () => {
  for (const n of [1, 5, 12]) {
    const sizes = new Array(n).fill(0);
    let moved = 0;
    for (let who = 0; who < 1200; who++) {
      sizes[share(who, n)]++;
      if (share(who, n) !== share(who, n + 1)) moved++;
    }
    expect(Math.min(...sizes)).toBeGreaterThan(600 / n);
    expect(Math.max(...sizes)).toBeLessThanOrEqual(1800 / n);
    expect(moved).toBeLessThan(1800 / (n + 1));
  }
});
test("people go home at night, get up in the morning and wake when the dead come", () => {
  const g = plain();
  let nightly = 0;
  while (g.tick < 420) {
    g.step();
    const dark = darkness(g.w.c, g.tick, 256, 256);
    if (dark < 0.5) expect(count(g, (i) => bed(g, i))).toBe(0);
    if (dark === 1) nightly = Math.max(nightly, count(g, (i) => asleep(g, i)));
  }
  expect(nightly).toBeGreaterThan(g.towns[0].pop * 0.6);
  while (darkness(g.w.c, g.tick, 256, 256) < 1) g.step();
  for (let k = 0; k < 60; k++) g.step();
  expect(count(g, (i) => asleep(g, i))).toBeGreaterThan(0);
  g.undead.push({ x: 262, y: 262, hp: 60, race: 0 });
  g.step();
  expect(count(g, (i) => bed(g, i))).toBe(0);
  g.laws.sleep = false;
  g.undead = [];
  g.step();
  expect(count(g, (i) => bed(g, i))).toBe(0);
});
test("mood follows needs, stays in range and only slowly wears loyalty down", () => {
  const g = plain(),
    { p } = g;
  p.hunger[0] = 40;
  p.sick[0] = 1;
  p.hp[0] = 20;
  g.towns[0].stock[0] = 0;
  const names = feelings(g, 0).map((f) => f[1]);
  expect(names).toEqual(expect.arrayContaining(["голод", "болезнь", "раны"]));
  for (let k = 0; k < 30; k++) feel(g, 0);
  expect(moodOf(p.mood[0])).toBeLessThan(2);
  const child = p.add(256, 256, 0, 5);
  g.towns[0].pop++;
  p.parent[child] = p.serial[1];
  p.mood[1] = 70;
  p.x[1] = p.x[child];
  p.y[1] = p.y[child];
  g.death(child);
  expect(p.mood[1]).toBe(40);
  // One town never revolts against itself, however sad it is.
  for (let i = 0; i < p.count; i++) p.mood[i] = 0;
  const realms = g.nations.length;
  for (let k = 0; k < 300; k++) g.step();
  expect(g.nations.length).toBe(realms);
  expect(g.towns[0].cheer).toBeGreaterThanOrEqual(0);
});
test("residents use the gates and an army has to break the wall first", () => {
  const g = plain(),
    t = g.towns[0];
  wall(g);
  expect(solid(g, t, 270, 262)).toBe(true);
  expect(solid(g, t, 270, 256)).toBe(false);
  // Walk from one side to the other the way residents do.
  let x = 250,
    y = 262,
    crossed = 0;
  for (let k = 0; k < 80 && (x !== 280 || y !== 270); k++) {
    const q = passage(g, t, x, y, 280, 270) ?? { x: 280, y: 270 };
    x += Math.sign(q.x - x);
    y += Math.sign(q.y - y);
    if (solid(g, t, x, y)) crossed++;
  }
  expect([x, y, crossed]).toEqual([280, 270, 0]);
  g.found(320, 256, 20);
  g.relation(0, 1, 3);
  const army = (power: number): Trip => ({
    x: 300, y: 256, source: 1, target: 0, kind: "Армия", power, muster: power, weapon: 1,
    route: Array.from({ length: 44 }, (_, k) => ({ x: 256 + k, y: 256 })),
  });
  t.soldiers = 0;
  t.houses = t.houses.filter((h) => h.kind !== 6);
  const strong = army(60);
  g.trips.push(strong);
  let outside = true;
  for (let k = 0; k < 400 && t.nation === 0; k++) {
    const standing = t.wall!.hp > 0;
    g.travel();
    if (standing && t.wall!.hp > 0 && g.trips.includes(strong)) outside &&= strong.x - 256 > 14;
  }
  expect(outside).toBe(true);
  expect(t.nation).toBe(1);
  expect(g.history.some((e) => e.msg.startsWith("Стена пробита"))).toBe(true);
});
test("a beaten army turns back along a real path and rejoins its garrison", () => {
  const g = plain(),
    t = g.towns[0];
  wall(g, 3);
  g.found(320, 256, 20);
  g.relation(0, 1, 3);
  t.soldiers = 80;
  g.towns[1].soldiers = 0;
  const a: Trip = {
    x: 300, y: 256, source: 1, target: 0, kind: "Армия", power: 10, muster: 10, weapon: 0,
    route: Array.from({ length: 44 }, (_, k) => ({ x: 256 + k, y: 256 })),
  };
  g.trips.push(a);
  for (let k = 0; k < 200 && !a.retreat; k++) g.travel();
  expect(a.retreat).toBe(true);
  expect(a.route.every((q) => g.walk(q.x, q.y))).toBe(true);
  expect(restore(save(g)).trips[0]).toMatchObject({ retreat: true, target: 1 });
  for (let k = 0; k < 300 && g.trips.length; k++) g.travel();
  expect(g.towns[1].soldiers).toBeGreaterThan(0);
  expect(t.nation).toBe(0);
});
test("the dead stop at the ring until it gives way", () => {
  const g = plain(),
    t = g.towns[0];
  wall(g, 1);
  t.soldiers = 0;
  for (let k = 0; k < 12; k++) g.undead.push({ x: 285, y: 250 + k, hp: 60, race: 0 });
  let broke = 0;
  for (let k = 0; k < 500 && !broke; k++) {
    const before = t.wall!.hp;
    g.step();
    if (before && t.wall!.hp) expect(g.undead.every((z) => Math.max(Math.abs(z.x - 256), Math.abs(z.y - 256)) >= 14)).toBe(true);
    if (!t.wall!.hp) broke = g.tick;
  }
  expect(broke).toBeGreaterThan(20);
});
test("a rich town builds, improves and repairs its wall", () => {
  const g = plain(40),
    t = g.towns[0];
  g.nations[0].knowledge = 450;
  for (let k = 0; k < 2500 && (t.wall?.level ?? 0) < 2; k++) {
    for (const i of [0, 1, 2]) t.stock[i] = Math.max(t.stock[i], 200);
    g.step();
  }
  expect(t.wall!.level).toBeGreaterThanOrEqual(2);
  t.wall!.hp = 30;
  for (let k = 0; k < 400; k++) {
    for (const i of [0, 1, 2]) t.stock[i] = Math.max(t.stock[i], 200);
    g.step();
  }
  expect(t.wall!.hp).toBeGreaterThan(60);
  const copy = restore(save(g));
  for (let k = 0; k < 300; k++) {
    g.step();
    copy.step();
  }
  expect(save(copy) === save(g)).toBe(true);
});
test("a destroyed house leaves a ruin that the town rebuilds, an empty town leaves a field of them", () => {
  const g = plain(),
    t = g.towns[0];
  const h = t.houses.find((b) => b.kind === 1)!;
  h.hp = 0;
  t.stock[1] = t.stock[2] = 0;
  for (let k = 0; k < 21; k++) g.step();
  expect(g.ruins.some((q) => q.x === h.x && q.y === h.y)).toBe(true);
  expect(restore(save(g)).ruins).toEqual(g.ruins);
  t.stock[1] = t.stock[2] = 60;
  for (let k = 0; k < 41; k++) g.step();
  expect(g.ruins).toHaveLength(0);
  expect(t.houses.some((b) => b.x === h.x && b.y === h.y && b.hp > 0)).toBe(true);
  for (let i = 0; i < g.p.count; i++) if (g.p.hp[i]) g.death(i);
  expect(t.pop).toBe(0);
  expect(g.ruins.length).toBeGreaterThan(3);
  for (let k = 0; k < 4900; k++) g.step();
  expect(g.ruins).toHaveLength(0);
});
test("worlds without moods, walls and ruins still load and damaged ones do not", () => {
  const g = plain();
  g.step();
  const d = JSON.parse(save(g));
  delete d.people.mood;
  delete d.data.ruins;
  delete d.data.laws.sleep;
  const old = restore(JSON.stringify(d));
  expect(old.p.mood[0]).toBe(60);
  expect(old.laws.sleep).toBe(true);
  wall(g).hp = 9999;
  expect(() => restore(save(g))).toThrow();
});
