import { expect, test } from "vitest";
import { Game } from "../src/sim/game";
import { demo } from "../src/sim/scenarios";
import { restore, save } from "../src/sim/save";
import { accord, exchangeWords, forge, plunder } from "../src/sim/culture";
import { library } from "../src/sim/registry/culture";
const run = (g: Game, n: number) => { for (let i = 0; i < n; i++) g.step(); };
const c = { width: 512, height: 512, seed: 5, template: 4 };

test("towns of the valley write books, raise monuments and speak different tongues", () => {
  const g = new Game({ width: 512, height: 512, seed: 192, template: 7 });
  demo(g);
  expect(new Set(g.towns.map((t) => t.tongue)).size).toBeGreaterThan(1);
  run(g, 4200);
  const books = g.towns.flatMap((t) => t.books ?? []);
  expect(books.length).toBeGreaterThan(3);
  expect(books.every((b) => b.author && g.tongues[b.tongue])).toBe(true);
  expect(g.towns.some((t) => t.memorial)).toBe(true);
  const copy = restore(save(g));
  run(g, 200);
  run(copy, 200);
  expect(save(copy) === save(g)).toBe(true);
});
test("books cross a border only between people who understand each other", () => {
  const g = new Game(c);
  g.found(80, 80, 30);
  g.found(200, 80, 12);
  g.found(200, 200, 12, undefined, 2);
  const [a, b, d] = g.towns;
  b.tongue = a.tongue;
  expect(accord(g, a, b)).toBe(2);
  expect(accord(g, a, d)).toBe(0);
  a.books = [{ id: 1, topic: 1, author: "A", tick: 0, tongue: a.tongue!, about: "3" }];
  for (const t of [b, d]) t.houses.push({ x: t.x + 3, y: t.y, kind: library, level: 1, hp: 100 });
  d.pop = 30;
  for (let i = 0; i < 200; i++) { exchangeWords(g, a, b); exchangeWords(g, a, d); }
  expect(b.books).toHaveLength(1);
  expect(d.books).toBeUndefined();
});
test("a relic keeps its number through heirs, treasuries and conquerors", () => {
  const g = new Game(c);
  g.found(80, 80, 12);
  g.found(200, 80, 12);
  forge(g, 0, 3);
  const id = g.relics[0].id;
  g.p.parent[4] = g.p.serial[3];
  g.death(3);
  expect(g.relics[0].holder).toBe(g.p.serial[4]);
  g.death(4);
  expect(g.relics[0].town).toBe(0);
  plunder(g, 0, 1);
  expect([g.relics[0].id, g.relics[0].town]).toEqual([id, 1]);
  expect(g.relics[0].path.map((p) => p.how)).toEqual([0, 1, 2, 3]);
  for (let i = 12; i < 24; i++) g.death(i);
  run(g, 32);
  expect(g.relics).toHaveLength(1);
  restore(save(g));
});
