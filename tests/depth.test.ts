import { test, expect } from "vitest";
import { Game } from "../src/sim/game";
import { save, restore } from "../src/sim/save";
import { route } from "../src/sim/world/path";
import { pack, unpack } from "../src/ui/archive";
import { ChunkStore } from "../src/sim/world/world";
const c = { width: 512, height: 512, template: 4, seed: 91 };
test("land route avoids water", () => {
  const w = new ChunkStore(c);
  w.write(4, 5, 1);
  const a = route(w, { x: 0, y: 5 }, { x: 15, y: 5 }, false);
  expect(a.length).toBeGreaterThan(15);
  expect(a.some((q) => q.x === 4 && q.y === 5)).toBe(false);
});
test("delta save, gzip and rejection", async () => {
  const g = new Game({ ...c, width: 10000, height: 10000 });
  g.found(500, 500, 10);
  g.brush("Вулкан", 440, 500, 3);
  const blob = await pack(save(g));
  expect(blob.size).toBeLessThan(10000);
  const s = await unpack(blob);
  expect(save(restore(s))).toBe(s);
  const d = JSON.parse(s);
  d.data.towns[0].stock = null;
  expect(() => restore(JSON.stringify(d))).toThrow();
});
test("intermediate zoom cache", () => {
  const w = new ChunkStore({ ...c, width: 10000, height: 10000 });
  const a = w.detail(0, 0, 4);
  w.write(60, 36, 13);
  expect(a.material[9 * 256 + 15]).toBe(13);
});
test("war, trade and succession", () => {
  const g = new Game(c);
  g.found(80, 80, 8);
  g.found(141, 80, 8);
  g.brush("Мир", 80, 80, 0);
  for (let j = 0; j < 320; j++) g.step();
  expect(g.history.some((e) => e.msg.includes("→"))).toBe(true);
  g.brush("Война", 80, 80, 0);
  g.p.age[0] = 700;
  for (let j = 0; j < 100; j++) g.step();
  expect(g.trips.some((a) => a.kind === "Армия")).toBe(true);
  expect(g.nations[0].king).not.toBe(0);
});
test("port and fisheries", () => {
  const g = new Game(c);
  g.found(80, 80, 8);
  g.nations[0].knowledge = 420;
  for (let y = 50; y <= 110; y++)
    for (let x = 85; x < 120; x++) g.w.write(x, y, 1);
  for (let j = 0; j < 100; j++) g.step();
  expect(g.towns[0].port).toBeDefined();
  expect(g.trips.some((a) => a.kind === "Рыбаки")).toBe(true);
  const stock = g.towns[0].stock[0];
  for (let i = 0; i < 80; i++) g.travel();
  expect(g.towns[0].stock[0]).toBe(stock + 6);
});
test("settlements survive a generation", () => {
  const g = new Game(c);
  g.found(250, 250, 8);
  for (let i = 0; i < 3200; i++) g.step();
  expect(g.towns.length).toBeGreaterThan(1);
  expect(g.towns[0].pop).toBeGreaterThan(20);
  expect(g.nations[0].knowledge).toBeGreaterThanOrEqual(700);
}, 15000);
import { HomeField } from "../src/sim/world/path";
test("a worker carrying stock can return around a wall", () => {
  const w = new ChunkStore(c);
  for (let y = 0; y <= 8; y++) w.write(8, y, 1);
  const field = new HomeField({ x: 5, y: 5 }, w);
  let q = { x: 11, y: 5 };
  for (let j = 0; j < 15; j++) {
    q = field.next(q.x, q.y) ?? q;
    expect(w.read(q.x, q.y)).toBe(4);
  }
  expect(q).toEqual({ x: 5, y: 5 });
});
test("sea voyage settles a second island", () => {
  const g = new Game(c);
  g.found(80, 80, 30);
  const t = g.towns[0];
  for (let x = 85; x < 160; x++)
    for (let y = 0; y < 512; y++) g.w.write(x, y, 1);
  g.nations[0].knowledge = 450;
  for (let i = 0; i < 200; i++) g.step();
  expect(t.port).toBeDefined();
  g.tick = 499;
  // Fix the outbound bearing to the east.
  g.r.state = 7;
  g.manage(t, 0);
  g.tick = 500;
  g.manage(t, 0);
  expect(g.trips.some((a) => a.kind === "Корабль")).toBe(true);
  for (let i = 0; i < 150; i++) g.travel();
  expect(g.towns[1].x).toBeGreaterThanOrEqual(160);
  expect(g.towns[1].nation).toBe(0);
});
