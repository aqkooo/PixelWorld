import { expect, test } from "vitest";
import { Game } from "../src/sim/game";
import { Random } from "../src/sim/math/rng";
import { noise } from "../src/sim/math/noise";
import { ChunkStore, samplePixel } from "../src/sim/world/world";
import { save, restore } from "../src/sim/save";
import { Camera } from "../src/render/camera";
import { Clock } from "../src/app/clock";
import { line } from "../src/sim/registry/tools";
const titan = { width: 10000, height: 10000, seed: 742, template: 2 },
  flat = { ...titan, width: 512, height: 512, template: 4 };
test("seed", () => {
  const a = new Random(124),
    b = new Random(124);
  for (let i = 0; i < 20; i++) expect(a.next()).toBe(b.next());
  expect(noise(0.1, 2, 8)).toBe(noise(0.1, 2, 8));
  expect(noise(0.1, 2, 8)).not.toBe(noise(0.2, 2, 8));
});
test("Titan and LRU", () => {
  const start = performance.now(),
    w = new ChunkStore(titan, 2),
    ms = performance.now() - start;
  console.log("Titan ms", ms);
  expect(ms).toBeLessThan(500);
  expect(w.chunks.size).toBe(0);
  w.write(0, 0, 5);
  w.getOrCreateChunk(1, 2);
  w.getOrCreateChunk(3, 3);
  expect(w.chunks.has(81)).toBe(false);
  w.write(9999, 9999, 13);
  expect(w.chunks.size).toBe(2);
  expect(w.read(0, 0)).toBe(5);
  expect(w.read(9999, 9999)).toBe(13);
  expect(w.overview.material[249 * 256 + 249]).toBe(13);
  expect(w.read(9998, 9999)).toBe(samplePixel(titan, 9998, 9999).m);
  expect(() => new ChunkStore({ ...titan, width: 10001 })).toThrow();
});
test("clock and zoom", () => {
  const clock = new Clock();
  expect(clock.advance(99999, 10)).toBe(10);
  expect(clock.advance(1000, 0)).toBe(0);
  const c = new Camera(titan);
  c.w = 800;
  c.h = 600;
  c.fit();
  const a = c.screenToWorld(350, 300);
  c.zoom(350, 300, 4);
  expect(c.worldToScreen(a.x, a.y).x).toBeCloseTo(350);
});
test("brush and rain", () => {
  const g = new Game(flat);
  line(250, 2, 265, 2, (x, y) => g.brush("Огонь", x, y, 0));
  expect(g.w.fires.size).toBe(16);
  g.brush("Дождь", 258, 2, 8);
  expect(g.w.fires.size).toBe(0);
});
test("settlement and replay", () => {
  const g = new Game(flat);
  g.brush("Поселенцы", 80, 80, 0);
  g.found(190, 80, 8);
  for (let i = 0; i < 600; i++) g.step();
  expect(g.towns[0].pop).toBeGreaterThan(8);
  expect(g.towns[0].houses.length).toBeGreaterThan(5);
  const h = restore(save(g));
  for (let i = 0; i < 120; i++) {
    g.step();
    h.step();
  }
  expect(save(g) === save(h)).toBe(true);
});
test("20k residents on Titan", () => {
  const g = new Game({ ...titan, template: 4 });
  for (let j = 0; j < 50; j++) {
    const x = 100 + (j % 10) * 500,
      y = 100 + Math.floor(j / 10) * 500;
    g.found(x, y, 400);
    g.brush("Огонь", x + 30, y, 3);
    if (j) g.relation(j - 1, j, 3);
  }
  g.tick = 100;
  const start = performance.now();
  for (let i = 0; i < 120; i++) g.step();
  console.log(
    "120 ticks ms",
    performance.now() - start,
    "chunks",
    g.w.chunks.size,
    "population",
    g.p.count,
  );
  expect(g.towns.length).toBe(50);
  expect(g.p.count).toBeGreaterThanOrEqual(20000);
}, 30000);
