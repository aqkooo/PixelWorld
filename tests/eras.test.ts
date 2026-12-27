import { expect, test } from "vitest";
import { Game } from "../src/sim/game";
import { restore, save } from "../src/sim/save";
import { era, lastEra } from "../src/sim/registry/eras";
import { advance } from "../src/sim/industry";
function setup(startEra = 0) {
  const g = new Game({
    width: 512,
    height: 512,
    template: 4,
    seed: 91,
    startEra,
  });
  g.found(250, 250, 16);
  return g;
}
test("stone to AI without interventions", () => {
  const g = setup();
  for (let i = 0; i < 14000 && g.nations[0].knowledge < 1600; i++) g.step();
  const t = g.towns[0];
  console.log("2026 tick", g.tick, "pop", t.pop, "cities", g.towns.length);
  expect(era(g.nations[0].knowledge)).toBe(lastEra);
  for (let i = 0; i < 400; i++) g.step();
  expect(t.economy.ai).toBe(1);
  expect(g.nations[0].satellite).toBe(true);
  expect(t.houses.some((h) => h.kind === 19)).toBe(true);
  expect(g.nations[0].knowledge).toBe(1600);
}, 30000);
test("legacy migration preserves residents and unlocks further research", () => {
  const g = setup(7),
    d = JSON.parse(save(g));
  d.version = 1;
  delete d.data.towns[0].economy;
  delete d.data.nations[0].policy;
  delete d.data.nations[0].satellite;
  delete d.c.startEra;
  const h = restore(JSON.stringify(d));
  advance(h);
  expect(h.nations[0].knowledge).toBeGreaterThan(700);
  expect(h.p.count).toBe(16);
});
test("policy and pollution", () => {
  const g = setup(9),
    t = g.towns[0];
  t.stock.fill(100);
  for (let i = 0; i < 20; i++) advance(g);
  expect(t.economy.smog).toBeGreaterThan(0);
  g.nations[0].policy = 3;
  for (let i = 0; i < 20; i++) advance(g);
  expect(t.economy.smog).toBe(0);
});
test("air trade over open water and reproducible modern save", () => {
  const g = setup(16);
  g.found(400, 250, 16);
  g.relation(0, 1, 2);
  for (const t of g.towns) t.stock.fill(120);
  for (let y = 0; y < 512; y++) g.w.write(325, y, 0);
  for (let j = 0; j < 200; j++) g.step();
  expect(g.trips.some((a) => a.mode === 3)).toBe(true);
  const h = restore(save(g));
  for (let i = 0; i < 100; i++) {
    g.step();
    h.step();
  }
  expect(save(g) === save(h)).toBe(true);
});
test("invalid era and policy cannot enter simulation", () => {
  expect(() => setup(17)).toThrow();
  const d = JSON.parse(save(setup()));
  d.data.nations[0].policy = 88;
  expect(() => restore(JSON.stringify(d))).toThrow();
});
test("taxes have a measurable social cost", () => {
  const a = setup(6),
    b = setup(6);
  a.nations[0].tax = 0;
  b.nations[0].tax = 2;
  for (const g of [a, b]) {
    g.towns[0].stock[5] = 100;
    for (let i = 1; i <= 8; i++) {
      g.tick = i * 100;
      advance(g);
    }
  }
  expect(a.nations[0].gold).toBeLessThan(b.nations[0].gold);
  expect(a.towns[0].economy.approval).toBeGreaterThan(
    b.towns[0].economy.approval,
  );
});
test("no power means no internet or AI", () => {
  const g = setup(16),
    t = g.towns[0];
  t.stock.fill(200);
  for (let i = 0; i < 12; i++) advance(g);
  expect(t.economy.ai).toBe(1);
  t.houses = t.houses.filter((b) => b.kind !== 12 && b.kind !== 18);
  t.stock[1] = 0;
  advance(g);
  expect(t.economy.signal + t.economy.ai).toBe(0);
});
test("scarce chips are shipped or returned on war", () => {
  const g = setup(16);
  g.found(350, 250, 10);
  g.relation(0, 1, 2);
  g.tick = 100;
  const [a, b] = g.towns;
  a.economy.chips = 30;
  g.manage(a, 0);
  expect(g.trips[0].freight).toBe("chips");
  expect(a.economy.chips).toBe(20);
  g.relation(0, 1, 3);
  expect(a.economy.chips).toBe(30);
  g.relation(0, 1, 2);
  g.manage(a, 0);
  for (let j = 0; j < 120; j++) g.travel();
  expect(b.economy.chips).toBe(10);
});
test("election changes the leader once per term", () => {
  const g = setup(12);
  g.tick = 600;
  g.towns[0].economy.approval = 20;
  advance(g);
  expect(g.nations[0].king).not.toBe(0);
  expect(g.history[0].type).toBe(1);
});
