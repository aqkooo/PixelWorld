import { expect, test, vi } from "vitest";
import { Game } from "../src/sim/game";
import { restore, save } from "../src/sim/save";
import {
  census,
  fightFires,
  has,
  reserves,
  storeGoods,
} from "../src/sim/community";
import {
  clinic,
  firehouse,
  park,
  school,
  station,
  watchtower,
} from "../src/sim/registry/services";
import { develop } from "../src/sim/industry";
import { dispatch } from "../src/sim/exchange";
import { names, townAt } from "../src/render/labels";
import { Camera } from "../src/render/camera";
import type { Context } from "../src/render/pixel";
const c = { width: 512, height: 512, template: 4, seed: 123, startEra: 16 };
function village(count = 24) {
  const g = new Game(c);
  g.found(90, 90, count);
  g.towns[0].stock.fill(180);
  g.laws.expansion = g.laws.diplomacy = false;
  return g;
}
test("children have different parents, attend school, then start a job", () => {
  const g = village();
  for (let j = 0; j < 1600; j++) g.step();
  const p = g.p,
    t = g.towns[0],
    families = new Set<number>();
  let first = -1;
  for (let i = 0; i < p.count; i++)
    if (p.parent[i] >= 0) {
      expect(p.cargo[i]).toBe(0);
      expect(p.parent[i]).toBeLessThan(24);
      families.add(p.parent[i]);
      if (first < 0) first = i;
    }
  expect(families.size).toBeGreaterThan(3);
  expect(census(g).children).toBeGreaterThan(4);
  expect(p.skill[first]).toBeGreaterThan(0);
  for (const kind of [school, watchtower, clinic, firehouse, station, park])
    expect(has(t, kind)).toBe(true);
  const h = restore(save(g));
  let worked = false;
  for (let j = 0; j < 1800; j++) {
    g.step();
    h.step();
    if (p.cargo[first]) worked = true;
  }
  expect(worked).toBe(true);
  expect(save(g) === save(h)).toBe(true);
});
test("clinic and park have measurable effects, fire crews require a well and leave lava alone", () => {
  const g = village(),
    t = g.towns[0];
  t.stock.fill(0);
  t.economy.smog = 50;
  develop(g, t);
  const baseline = t.economy.health;
  for (const [j, kind] of [firehouse, clinic, park].entries())
    t.houses.push({ x: 91 + j, y: 90, kind, hp: 100, level: 1 });
  develop(g, t);
  expect(t.economy.health).toBeGreaterThan(baseline);
  expect(t.economy.smog).toBe(47);
  g.w.write(90, 85, 9);
  g.w.write(90, 80, 11);
  g.w.write(90, 110, 9);
  fightFires(g);
  expect(g.w.fires.size).toBe(3);
  t.houses.push({ x: 90, y: 92, kind: 4, hp: 100, level: 1 });
  fightFires(g);
  expect(g.w.read(90, 85)).toBe(10);
  expect(g.w.read(90, 80)).toBe(11);
  expect(g.w.read(90, 110)).toBe(9);
});
test("warehouse levels limit how much food can be stored", () => {
  const g = village(),
    t = g.towns[0];
  const limit = reserves(t);
  t.stock.fill(1e6);
  storeGoods(t);
  expect(t.stock[0]).toBe(limit);
  t.houses.push({ x: 90, y: 92, kind: 3, hp: 100, level: 3 });
  expect(reserves(t)).toBeGreaterThan(limit);
});
test("a non-adjacent partner gets a bridge and persistent road, and war closes the line", () => {
  const g = village();
  const a = g.towns[0];
  g.found(90, 120, 10);
  g.found(142, 90, 10);
  g.relation(0, 2, 1);
  for (let y = 0; y < 512; y++) g.w.write(113, y, 21);
  for (const t of [a, g.towns[2]])
    t.houses.push({ x: t.x, y: t.y - 3, kind: station, hp: 100, level: 1 });
  a.economy.coal = 20;
  g.w.write(105, 90, 4, 149);
  for (let i = 0; i < 4; i++) {
    g.tick += 100;
    dispatch(g, a, 0);
    expect(g.trips[0]?.target).toBe(2);
    expect(g.trips[0]?.mode).toBe(1);
    for (let j = 0; j < 20; j++) g.travel();
  }
  expect(g.links).toHaveLength(1);
  expect(g.links[0].deliveries).toBe(4);
  expect(g.links[0].volume).toBe(40);
  expect(g.w.read(113, 90)).toBe(24);
  expect(g.w.read(105, 90)).toBe(17);
  expect((g.w.changes.get(90 * 10000 + 105)! >> 8) & 255).toBe(149);
  expect(save(restore(save(g)))).toBe(save(g));
  g.relation(0, 2, 3);
  expect(g.links).toHaveLength(0);
});
test("a blocked caravan returns supplies once, detours use actual routes, laws can suspend trade", () => {
  const g = village();
  const a = g.towns[0];
  g.found(134, 90, 12);
  g.relation(0, 1, 1);
  const initial = a.stock[0];
  g.laws.trade = false;
  dispatch(g, a, 0);
  expect(g.trips).toHaveLength(0);
  g.laws.trade = true;
  dispatch(g, a, 0);
  g.w.write(112, 90, 6);
  for (let i = 0; i < 70; i++) g.travel();
  expect(a.stock[0]).toBe(initial);
  expect(g.links).toHaveLength(0);
  dispatch(g, a, 0);
  expect(g.links[0].via.some((p) => p.y !== 90)).toBe(true);
  expect(g.links[0].via.length).toBeLessThan(g.trips[0].route.length);
});
test("mobile nameplates never cover another city's pin and both targets respond to taps", () => {
  const g = village(),
    c1 = new Camera(c);
  c1.w = 375;
  c1.h = 700;
  c1.z = 1;
  c1.x = 90;
  c1.y = 90;
  g.found(90, 68, 5);
  const drawn: Array<[string, number, number]> = [];
  // The arms on a plate are painted once on a canvas of their own.
  vi.stubGlobal("OffscreenCanvas", class {
    getContext() {
      return { fillRect() {} };
    }
  });
  const ctx = {
    save() {},
    restore() {},
    beginPath() {},
    fill() {},
    stroke() {},
    fillRect() {},
    roundRect() {},
    scale() {},
    drawImage() {},
    measureText() {
      return { width: 76 };
    },
    fillText(...args: [string, number, number]) {
      drawn.push(args);
    },
  } as unknown as Context;
  names(ctx, g, c1, 1, 0, false, true);
  expect(townAt(188, 350)).toBe(0);
  expect(townAt(188, 328)).toBe(1);
  expect(drawn).toHaveLength(2);
  for (const [i, [, x, y]] of drawn.entries()) {
    expect(Math.abs(y - 328)).toBeGreaterThan(14);
    expect(Math.abs(y - 350)).toBeGreaterThan(14);
    expect(townAt(x, y)).toBe(i);
  }
  names(ctx, g, c1, 1, 0, false, false);
  expect(townAt(188, 350)).toBeUndefined();
});
