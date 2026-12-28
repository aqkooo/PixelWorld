import { expect, test } from "vitest";
import { Game } from "../src/sim/game";
import { restore, save } from "../src/sim/save";
import { populate } from "../src/sim/scenarios";
import { deedAt, embody, enter, leave, rally, steer, walkTo } from "../src/sim/avatar";
const c = { width: 512, height: 512, seed: 5, template: 4 };

test("each people founds its own realm and passes its nature on", () => {
  const g = new Game(c);
  g.brush("Эльфы", 100, 100, 8);
  g.brush("Орки", 200, 100, 8);
  g.brush("Гномы", 300, 100, 8);
  g.brush("Поселенцы", 400, 100, 8);
  expect(g.towns.map((t) => t.race ?? 0)).toEqual([1, 3, 2, 0]);
  expect(g.relation(0, 1)).toBe(3);
  expect(g.relation(1, 2)).toBe(3);
  expect(g.relation(0, 3)).toBe(0);
  for (let i = 0; i < 2400; i++) g.step();
  for (let i = 0; i < g.p.count; i++)
    if (g.p.hp[i] && g.p.parent[i] >= 0) {
      const parent = g.p.serial.indexOf(g.p.parent[i]);
      expect(g.p.race[i]).toBe(g.p.race[parent]);
    }
  expect(g.towns.every((t) => t.pop > 0)).toBe(true);
  expect(save(restore(save(g)))).toBe(save(g));
}, 20000);

test("worlds saved before there were peoples still open as human ones", () => {
  const g = new Game(c);
  g.found(80, 80, 12);
  const old = JSON.parse(save(g));
  delete old.people.race;
  const next = restore(JSON.stringify(old));
  expect(next.p.race.subarray(0, 12).every((r) => r === 0)).toBe(true);
  old.people.race = new Array(12).fill(9);
  expect(() => restore(JSON.stringify(old))).toThrow();
});

test("mixed worlds hold all four peoples and repeat by seed", () => {
  const make = () => {
    const g = new Game({ width: 1024, height: 1024, seed: 9, template: 0 });
    populate(g, 8, true, undefined, true);
    return g;
  };
  const g = make();
  expect(new Set(g.towns.map((t) => t.race ?? 0)).size).toBe(4);
  expect(save(make())).toBe(save(g));
});

test("a resident obeys the player, works, survives a reload and is let go", () => {
  const g = new Game(c);
  g.found(80, 80, 12);
  g.p.near(80, 80, 3, (i) => (g.p.age[i] = 100));
  enter(g, 3);
  steer(g, 1, 0);
  for (let i = 0; i < 20; i++) g.step();
  expect(g.p.x[3]).toBe(90);
  steer(g, 0, 0);
  g.w.write(91, 80, 5);
  expect(deedAt(g)).toBe(3);
  g.avatar!.act = true;
  g.step();
  expect(g.p.cargo[3]).toBe(2);
  const wood = g.towns[0].stock[1];
  walkTo(g, 80, 80);
  const copy = restore(save(g));
  for (let i = 0; i < 30; i++) {
    g.step();
    copy.step();
  }
  expect(save(copy)).toBe(save(g));
  expect(g.p.cargo[3]).toBe(0);
  expect(g.towns[0].stock[1]).not.toBe(wood);
  const x = g.p.x[3],
    y = g.p.y[3];
  g.towns[0].houses.push({ ...g.towns[0].houses[0], x: x + 1, y, kind: 2, hp: 100 });
  g.p.hp[3] = 100;
  g.p.sick[3] = 0;
  expect(deedAt(g)).toBe(9);
  g.avatar!.ready = 0;
  g.avatar!.act = true;
  g.step();
  expect(g.p.cargo[3]).toBe(1);
  expect(rally(g)).toBe(true);
  expect(rally(g)).toBe(false);
  g.death(3);
  expect(embody(g)).toBe(-1);
  expect(g.avatar!.fallen).toBe(true);
  leave(g);
  expect(g.avatar).toBeUndefined();
});
