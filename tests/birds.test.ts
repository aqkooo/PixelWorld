import { expect, test } from "vitest";
import { Game } from "../src/sim/game";
import { hasTree, perchAt } from "../src/sim/birds";
import { restore, save } from "../src/sim/save";

const field = (birds = 6) => {
  const g = new Game({ width: 512, height: 512, seed: 9, template: 4 });
  g.laws.wildfire = g.laws.regrowth = g.laws.weather = false;
  for (let y = 190; y < 212; y++) for (let x = 190; x < 212; x++) g.w.write(x, y, 5);
  for (let i = 0; i < birds; i++) g.brush("Птица", 198 + i, 200, 0);
  return g;
};
const day = (g: Game) => (g.tick = 400); // see solar.ts
const run = (g: Game, n: number) => {
  for (let i = 0; i < n; i++) g.step();
};
test("a flock crosses open water and sits down in real trees", () => {
  const g = field();
  for (let y = 180; y < 222; y++) for (let x = 216; x < 224; x++) g.w.write(x, y, 1);
  const seen = new Set<number>(),
    places = new Set<string>();
  let wet = 0;
  for (let i = 0; i < 900; i++) {
    g.step();
    g.animals.forEach((a, n) => {
      if (g.w.read(a.x, a.y) === 1) wet++;
      if (a.rest === undefined) return;
      expect(perchAt(g, a.x, a.y)).toBeDefined();
      seen.add(n);
      places.add(a.x + "/" + a.y);
    });
  }
  expect(seen.size).toBe(6);
  expect(places.size).toBeGreaterThan(8);
  expect(wet).toBeGreaterThan(0);
  // Nobody shares a seat.
  const seats = g.animals.filter((a) => a.rest !== undefined).map((a) => a.x + "/" + a.y);
  expect(new Set(seats).size).toBe(seats.length);
});
test("people, wolves and a felled tree send birds away, sleep ignores the clock", () => {
  const g = field(1),
    a = g.animals[0];
  const sit = () => {
    for (let y = 192; y < 210; y++)
      for (let x = 192; x < 210; x++)
        if (hasTree(g, x, y)) {
          Object.assign(a, { x, y, rest: g.tick + 100 });
          delete a.to;
          return;
        }
  };
  day(g);
  sit();
  run(g, 8);
  expect(a.rest).toBeDefined();
  g.found(a.x + 1, a.y, 1);
  run(g, 4);
  expect(a.rest).toBeUndefined();
  g.p.near(a.x, a.y, 400, (i) => g.p.move(i, 20, 20));
  sit();
  g.w.write(a.x, a.y, 8);
  run(g, 4);
  expect(a.rest).toBeUndefined();
  sit();
  g.animals.push({ x: a.x + 2, y: a.y, kind: "Волк", food: 200 });
  run(g, 4);
  expect(a.rest).toBeUndefined();
  g.animals.length = 1;
  // Midnight: the time to leave has passed, but it is dark.
  g.tick = 1055;
  sit();
  a.rest = 1056;
  run(g, 8);
  expect(a.rest).toBe(1056);
});
test("the target can vanish on the way and the flight goes on", () => {
  const g = field(1),
    a = g.animals[0];
  day(g);
  Object.assign(a, { x: 170, y: 200, to: { x: 200, y: 200 } });
  for (let y = 180; y < 220; y++) for (let x = 180; x < 220; x++) g.w.write(x, y, 4);
  run(g, 64);
  expect(a.rest).toBeUndefined();
  expect(a.to).toBeDefined();
});
test("resting birds survive a save, old birds and broken files are handled", () => {
  const g = field(12);
  run(g, 260);
  const copy = restore(save(g));
  for (const k of [g, copy]) run(k, 120);
  expect(save(copy)).toBe(save(g));
  const raw = JSON.parse(save(g));
  for (const a of raw.data.animals) {
    delete a.rest;
    delete a.to;
  }
  run(restore(JSON.stringify(raw)), 20);
  for (const bad of [{ rest: -1 }, { rest: 1e9 }, { to: { x: -4, y: 2 } }, { to: null }, { kind: "Волк", rest: 5 }]) {
    const broken = JSON.parse(save(g));
    Object.assign(broken.data.animals[0], bad);
    expect(() => restore(JSON.stringify(broken))).toThrow();
  }
});
