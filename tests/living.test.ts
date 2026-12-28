import { test, expect } from "vitest";
import { Game } from "../src/sim/game";
import { save, restore } from "../src/sim/save";
import { pixels, regions } from "../src/render/surface";
import { layers } from "../src/sim/registry/tools";
import { materials } from "../src/sim/registry/materials";
import { seasonAt } from "../src/sim/climate";
const c = { width: 512, height: 512, template: 4, seed: 742 };
test("workers pick up off site, return with goods and leave for another trip", () => {
  const g = new Game(c);
  g.found(120, 120, 16);
  const p = g.p,
    t = g.towns[0];
  let away = 0,
    returned = 0,
    restarted = 0;
  const started = new Set<number>(),
    deliveries = new Set<number>();
  for (let j = 0; j < 200; j++) {
    const last = p.cargo.slice(0, 16);
    g.step();
    const sites = new Set<number>();
    for (let i = 0; i < 16; i++) {
      const d = Math.hypot(p.x[i] - t.x, p.y[i] - t.y);
      sites.add(p.y[i] * 10000 + p.x[i]);
      if (d > 2 && p.cargo[i]) started.add(i);
      if (started.has(i) && last[i] && !p.cargo[i] && d < 4) {
        returned++;
        deliveries.add(i);
      }
      if (deliveries.has(i) && d > 4) restarted++;
    }
    away = Math.max(away, sites.size);
  }
  expect(away).toBeGreaterThan(9);
  expect(returned).toBeGreaterThan(8);
  expect(restarted).toBeGreaterThan(0);
});
test("a completely isolated villager cannot gather an infinite pile at home", () => {
  const g = new Game(c);
  g.found(150, 150, 1);
  for (let dx = -1; dx <= 1; dx++)
    for (let dy = -1; dy <= 1; dy++)
      if (dx || dy) g.w.write(150 + dx, 150 + dy, 1);
  for (let j = 0; j < 19; j++) g.step();
  expect(g.p.cargo[0]).toBe(0);
  expect(g.towns[0].stock[0]).toBe(8);
});
test("local texture updates match a complete redraw, including both edges", () => {
  const g = new Game(c),
    w = g.w,
    a = w.getOrCreateChunk(0, 0);
  for (const layer of [0, 4, 6, 7, 9, 10]) {
    const baseline = pixels(a, layer);
    for (const [x, y] of [
      [255, 0],
      [7, 37],
      [255, 255],
      [0, 255],
      [0, 0],
    ]) {
      a.rendered();
      w.write(x, y, w.read(x, y) === 21 ? 6 : 21);
      const areas = regions(a, false);
      expect(
        areas.reduce((n, r) => n + r.width * r.height, 0),
      ).toBeLessThanOrEqual(3 * 1024);
      for (const rect of areas) {
        const patch = pixels(a, layer, rect);
        for (let j = 0; j < rect.height; j++)
          baseline.set(
            patch.subarray(j * rect.width * 4, (j + 1) * rect.width * 4),
            ((rect.y + j) * 256 + rect.x) * 4,
          );
      }
      const expected = pixels(a, layer);
      expect(baseline.every((v, i) => v === expected[i])).toBe(true);
    }
  }
});
test("all materials render on every overlay, no dependency on camera for a replay", () => {
  const g = new Game(c),
    w = g.w;
  for (const m of materials) w.write(m.id, 0, m.id);
  const a = w.getOrCreateChunk(0, 0);
  const before = save(g);
  for (let i = 0; i < layers.length; i++) {
    const data = pixels(a, i);
    for (const m of materials) {
      const offset = 4 * m.id;
      expect(data[offset + 3]).toBe(255);
      expect(
        data[offset] + data[offset + 1] + data[offset + 2],
      ).toBeGreaterThan(0);
    }
  }
  expect(save(g)).toBe(before);
  expect(save(restore(before))).toBe(before);
});
test("the season and the displayed year share the same clock", () => {
  for (let i = 0; i < 160; i++) {
    expect(seasonAt(i, false, true)).toBe(Math.floor(i / 40));
    expect(seasonAt(i + 160, true, true)).toBe((Math.floor(i / 40) + 2) % 4);
  }
});
