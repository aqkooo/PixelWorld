import { expect, test } from "vitest";
import { Game } from "../src/sim/game";
import { restore, save } from "../src/sim/save";
import { faithOf, fearOf, creedOf, preach, worship } from "../src/sim/faith";
import { omens, temple, wishes } from "../src/sim/registry/faith";
import { tools } from "../src/sim/registry/tools";
const c = { width: 512, height: 512, seed: 5, template: 4 };

test("every omen and every answer is a real tool", () => {
  const names = new Set(Object.values(tools).flat());
  for (const name of [...Object.keys(omens), ...wishes.flatMap((w) => [...w.by])])
    expect(names.has(name), name).toBe(true);
});

test("miracles raise faith, disasters bring fear, distance dulls both", () => {
  const g = new Game(c);
  g.found(80, 80, 20);
  g.found(400, 400, 20);
  g.brush("Исцеление", 82, 80, 6);
  expect(faithOf(g.nations[0])).toBe(58);
  expect(faithOf(g.nations[1])).toBe(50);
  // One long stroke is one sign.
  g.brush("Исцеление", 83, 80, 6);
  expect(faithOf(g.nations[0])).toBe(58);
  g.tick += 30;
  g.brush("Молния", 100, 80, 1);
  expect(faithOf(g.nations[0])).toBe(56);
  expect(fearOf(g.nations[0])).toBe(4);
});

test("a town builds a temple, prays in need and hears the answer", () => {
  const g = new Game(c);
  g.found(80, 80, 40);
  const t = g.towns[0];
  g.nations[0].knowledge = 200;
  for (let i = 0; i < 1500; i++) {
    t.stock[1] = t.stock[2] = 60;
    t.stock[0] = 400;
    g.step();
  }
  expect(t.houses.some((b) => b.kind === temple)).toBe(true);
  expect(g.history.some((e) => e.type === 12)).toBe(true);
  t.stock[0] = 0;
  while (g.at(0) % 100) g.tick++;
  worship(g, t, 0, 2);
  expect(t.prayer?.wish).toBe(0);
  const copy = restore(save(g));
  expect(save(copy) === save(g)).toBe(true);
  const before = faithOf(g.nations[0]);
  g.brush("Дождь", t.x, t.y, 5);
  expect(t.prayer).toBeUndefined();
  expect(faithOf(g.nations[0])).toBeGreaterThan(before + 15);
});

test("a fervent creed travels with trade, doubt pulls temples down", () => {
  const g = new Game(c);
  g.found(80, 80, 20);
  g.found(200, 80, 20);
  g.nations[0].faith = 90;
  g.nations[1].faith = 20;
  g.nations[0].creed = 1;
  g.nations[1].creed = 2;
  preach(g, 0, 1);
  expect(creedOf(g, 1)).toBe(1);
  const t = g.towns[0];
  t.houses.push({ x: 84, y: 80, kind: temple, level: 1, hp: 50 });
  g.nations[0].faith = 5;
  while (g.at(0) % 100) g.tick++;
  worship(g, t, 0, 2);
  expect(t.houses.at(-1)!.hp).toBe(25);
  const d = JSON.parse(save(g));
  d.data.nations[0].faith = 101;
  expect(() => restore(JSON.stringify(d))).toThrow();
});
