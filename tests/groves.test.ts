import { expect, test } from "vitest";
import { Game } from "../src/sim/game";
import { fieldBonus } from "../src/sim/wildlife";
import { mired } from "../src/sim/groves";
import { restore, save } from "../src/sim/save";

const canvas = () => {
  const g = new Game({ width: 512, height: 512, seed: 77, template: 4 });
  g.laws.weather = false;
  return g;
};
const count = (g: Game, m: number, x0: number, y0: number, x1: number, y1: number) => {
  let n = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) n += +(g.w.read(x, y) === m);
  return n;
};
const run = (g: Game, n: number) => {
  for (let i = 0; i < n; i++) g.step();
};
test("soaked low ground by a river turns into a bog, rain alone never does", () => {
  const g = canvas();
  for (let y = 130; y < 250; y++) for (let x = 190; x < 193; x++) g.w.write(x, y, 21);
  g.brush("Дождь", 192, 192, 60, true);
  run(g, 1600);
  const fringe = count(g, 22, 187, 132, 196, 250);
  expect(fringe).toBeGreaterThan(60);
  expect(count(g, 22, 132, 132, 186, 250) + count(g, 22, 197, 132, 252, 250)).toBe(0);
});
test("a dry bog turns back into a meadow", () => {
  const g = canvas();
  for (let y = 180; y < 200; y++) for (let x = 180; x < 200; x++) g.w.write(x, y, 22, undefined, 40);
  run(g, 1600);
  expect(count(g, 22, 180, 180, 200, 200)).toBeLessThan(330);
});
test("a bog holds walkers back", () => {
  const time = (bog: boolean) => {
    const g = canvas();
    g.laws.regrowth = g.laws.sleep = g.laws.births = false;
    if (bog) for (let y = 90; y < 110; y++) for (let x = 110; x < 150; x++) g.w.write(x, y, 22);
    g.found(160, 100, 1);
    g.p.move(0, 105, 100);
    g.p.cargo[0] = 1;
    g.p.targetX[0] = 160;
    g.p.targetY[0] = 100;
    for (let i = 0; i < 1200; i++) {
      g.step();
      if (!g.p.cargo[0]) return g.tick;
    }
    return 9999;
  };
  const dry = time(false),
    wet = time(true);
  expect(wet).toBeGreaterThan(dry + 100);
  expect(wet).toBeLessThan(1200);
  expect(mired(canvas(), 0, 4)).toBe(false);
});
test("warm wet ground is a jungle with more food, and its gaps close", () => {
  const g = canvas();
  g.brush("Озеленить", 256, 256, 20);
  const chunk = g.w.chunks.get(41)!;
  expect(chunk.biome[0]).toBe(7);
  for (let i = -2; i <= 2; i++) g.w.write(262 + i, 262, 4, undefined, 182);
  const fruit = count(g, 14, 236, 236, 276, 276);
  expect(fieldBonus(g, 256, 256)).toBeGreaterThan(fieldBonus(g, 30, 30));
  run(g, 2400);
  expect(count(g, 14, 236, 236, 276, 276)).toBeGreaterThan(fruit);
  // Growth stops where the ground was changed.
  g.brush("Мостовая", 256, 256, 6);
  run(g, 400);
  expect(count(g, 17, 250, 256, 263, 257)).toBe(13);
});
test("bogs and jungles continue the same way after a save", () => {
  const g = canvas();
  g.brush("Озеленить", 300, 300, 18);
  g.brush("Река", 270, 300, 4);
  g.brush("Дождь", 270, 300, 14);
  run(g, 150);
  const copy = restore(save(g));
  for (const k of [g, copy]) run(k, 200);
  expect(save(copy)).toBe(save(g));
});
