import { test, expect } from "vitest";
import { Game } from "../src/sim/game";
import { save, restore } from "../src/sim/save";
import {
  floodwater,
  bank,
  maxSurges,
  maxCyclones,
  maxWet,
} from "../src/sim/waterCycle";
import { index, key } from "../src/sim/world/world";
const config = { width: 256, height: 256, template: 4, seed: 192 };
function coast() {
  const g = new Game(config);
  for (let y = 79; y < 122; y++) {
    g.w.write(100, y, 21, 96);
    for (let x = 80; x < 121; x++) if (x !== 100) g.w.write(x, y, 4, 109, 90);
  }
  return g;
}
function run(g: Game, n: number) {
  for (let i = 0; i < n; i++) g.step();
}
test("water reaches low ground around a bend but cannot cross a bank or a ridge", () => {
  const g = coast();
  for (let y = 80; y <= 120; y++) {
    g.brush("Дамба", 104, y, 0);
    g.w.write(95, y, 6, 176);
  }
  g.brush("Огонь", 102, 100, 0);
  g.brush("Наводнение", 100, 100, 0);
  run(g, 14);
  expect(g.w.read(103, 100)).toBe(floodwater);
  expect(g.w.read(104, 100)).toBe(bank);
  expect(g.w.read(105, 100)).toBe(4);
  expect(g.w.read(94, 100)).toBe(4);
  expect(g.w.fires.has(1000102)).toBe(false);
  g.brush("Мост", 103, 100, 0);
  run(g, 64);
  expect(g.w.read(103, 100)).toBe(24);
  expect(g.w.read(102, 100)).toBe(4);
  expect(g.w.read(100, 100)).toBe(21);
  expect(
    g.w.chunks.get(key(102, 100))!.humidity[index(102, 100)],
  ).toBeGreaterThan(150);
  expect(g.surges).toHaveLength(0);
});
test("a wet impact triggers a tsunami, a dry impact does not", () => {
  const g = coast();
  g.brush("Метеорит", 100, 100, 0);
  g.brush("Метеорит", 171, 100, 0);
  run(g, 21);
  expect(g.surges.map((f) => [f.x, f.y, f.tsunami])).toEqual([
    [100, 100, true],
  ]);
});
test("a cyclone and a wave have identical outcomes after loading mid-flight", () => {
  const g = coast();
  g.found(110, 112, 16);
  g.brush("Цунами", 99, 99, 4);
  g.brush("Вихрь", 108, 109, 18);
  run(g, 12);
  const storm = g.cyclones[0];
  expect(storm.x).not.toBe(108);
  expect(g.surges[0].wet.length).toBeGreaterThan(25);
  const replay = restore(save(g));
  run(g, 96);
  run(replay, 96);
  expect(save(replay)).toBe(save(g));
  expect(g.cyclones.length + g.surges.length).toBe(0);
});
test("no global water scans on a large map and no surges without water", () => {
  const g = new Game({ ...config, width: 10000, height: 10000 });
  g.brush("Цунами", 0, 0, 0);
  expect(g.surges).toHaveLength(0);
  g.brush("Море", 9999, 9999, 5);
  for (let i = 0; i < 12; i++) {
    g.brush("Цунами", 9999, 9999, 80);
    g.brush("Вихрь", 0, 0, 80);
  }
  expect(g.surges).toHaveLength(maxSurges);
  expect(g.cyclones).toHaveLength(maxCyclones);
  run(g, 35);
  for (const s of g.surges) expect(s.queue.length).toBeLessThanOrEqual(maxWet);
  expect(g.w.chunks.size).toBeLessThan(5);
  run(g, 80);
  expect(g.surges.length + g.cyclones.length).toBe(0);
});
test("invalid flood fronts and storm vectors cannot enter the game", () => {
  const g = coast();
  g.brush("Наводнение", 100, 100, 3);
  g.brush("Вихрь", 108, 109, 1);
  const a = JSON.parse(save(g));
  a.data.surges[0].queue.push(-11);
  expect(() => restore(JSON.stringify(a))).toThrow();
  delete a.data.surges;
  a.data.cyclones[0].dx = 1000;
  expect(() => restore(JSON.stringify(a))).toThrow();
  delete a.data.cyclones;
  expect(restore(JSON.stringify(a)).surges).toEqual([]);
});
