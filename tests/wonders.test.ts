import { expect, test } from "vitest";
import { Game } from "../src/sim/game";
import { restore, save } from "../src/sim/save";
import { climate } from "../src/sim/climate";
import { turnAge, warp } from "../src/sim/wonders";
import { ageLength, ages } from "../src/sim/registry/ages";
import { samplePixel } from "../src/sim/world/world";
const c = { width: 512, height: 512, seed: 5, template: 4 };
const run = (g: Game, n: number) => { for (let i = 0; i < n; i++) g.step(); };

test("an age changes the weather of the whole world and ends on time", () => {
  const g = new Game(c);
  g.found(80, 80, 30);
  run(g, 40);
  expect(g.age?.kind).toBe(0);
  const warm = climate(g.w, g.tick, g.laws, g.fronts, 200, 200).degrees;
  turnAge(g, 2);
  expect(climate(g.w, g.tick, g.laws, g.fronts, 200, 200).degrees).toBeLessThan(warm - 8);
  const copy = restore(save(g));
  expect(copy.w.age).toBe(2);
  run(g, ageLength + 40);
  run(copy, ageLength + 40);
  expect(g.age!.kind).not.toBe(2);
  expect(save(copy) === save(g)).toBe(true);
  g.laws.ages = false;
  const kind = g.age!.kind;
  run(g, ageLength + 40);
  expect(g.age!.kind).toBe(kind);
  for (const a of ages) expect(a.name.every(Boolean)).toBe(true);
});
test("still time keeps people fed and young, and then closes", () => {
  const g = new Game(c);
  g.found(80, 80, 20);
  g.laws.wonders = false;
  g.towns[0].stock[0] = 0;
  const before = g.p.age[0];
  warp(g, 80, 80, 30, 2);
  run(g, 400);
  expect(g.p.age[0]).toBeLessThanOrEqual(before + 2);
  expect(g.towns[0].pop).toBeGreaterThanOrEqual(20);
  run(g, 40);
  expect(g.anomalies).toHaveLength(0);
});
test("a crystal storm leaves crystals, a forest spirit heals burned land", () => {
  const g = new Game(c);
  for (let y = 190; y < 211; y++) for (let x = 190; x < 211; x++) g.w.write(x, y, 6);
  warp(g, 200, 200, 6, 1);
  run(g, 300);
  let n = 0;
  for (let y = 190; y < 211; y++) for (let x = 190; x < 211; x++) n += +(g.w.read(x, y) === 30);
  expect(n).toBeGreaterThan(20);
  for (let y = 290; y < 311; y++) for (let x = 290; x < 311; x++) g.w.write(x, y, 5);
  for (let y = 296; y < 304; y++) for (let x = 296; x < 304; x++) g.w.write(x, y, 10);
  g.laws.regrowth = false;
  g.brush("Дух", 294, 300, 0);
  expect(g.spirits[0].kind).toBe(0);
  run(g, 1200);
  let ash = 0;
  for (let y = 296; y < 304; y++) for (let x = 296; x < 304; x++) ash += +(g.w.read(x, y) === 10);
  expect(ash).toBeLessThan(64);
  restore(save(g));
});
test("deer of one meadow keep together", () => {
  const g = new Game(c);
  g.laws.seasons = false;
  for (let i = 0; i < 10; i++) g.animals.push({ x: 130 + (i % 5) * 12, y: 130 + Math.floor(i / 5) * 40, kind: "Олень", food: 240 });
  const spread = () => {
    const a = g.animals.filter((b) => b.kind === "Олень");
    const x = a.reduce((s, b) => s + b.x, 0) / a.length, y = a.reduce((s, b) => s + b.y, 0) / a.length;
    return a.reduce((s, b) => s + Math.hypot(b.x - x, b.y - y), 0) / a.length;
  };
  const before = spread();
  run(g, 400);
  expect(spread()).toBeLessThan(before);
});
test("worlds from before the new grounds keep their map", () => {
  let same = 0, fresh = 0;
  const old = { width: 512, height: 512, seed: 77, template: 0 };
  for (let y = 0; y < 512; y += 8) for (let x = 0; x < 512; x += 8) {
    const a = samplePixel(old, x, y).m, b = samplePixel({ ...old, rich: true }, x, y).m;
    expect(a).toBeLessThan(27);
    if (a === b) same++; else fresh++;
  }
  expect(fresh).toBeGreaterThan(100);
  expect(same).toBeGreaterThan(fresh);
});
