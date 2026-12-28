import { expect, test } from "vitest";
import { grain, variants, grade } from "../src/render/grain";
import { ripple } from "../src/render/optics";
import { materials } from "../src/sim/registry/materials";

test("all material stamps have distinct pixel content and transparent negative space", () => {
  const stamps = new Set<string>();
  for (const m of materials)
    for (let i = 0; i < variants; i++) {
      const tile = grain(m.id, i);
      expect(tile.length).toBe(256);
      expect(tile.some((v, k) => k % 4 === 3 && !v)).toBe(true);
      stamps.add(tile.join());
    }
  expect(stamps.size).toBe(materials.length * variants);
  expect(stamps.size).toBeGreaterThanOrEqual(1000);
});
test("reflections move in discrete steps and stay within three pixels", () => {
  const frames = Array.from({ length: 120 }, (_, t) => ripple(114, t));
  expect(Math.max(...frames.map(Math.abs))).toBeLessThanOrEqual(3);
  expect(new Set(frames).size).toBeGreaterThan(4);
  expect(frames.every(Number.isInteger)).toBe(true);
});
test("graded neutral ramp never reverses brightness", () => {
  let before = -1;
  for (let i = 0; i < 256; i++) {
    const rgb = grade(i * 0x010101);
    const sum = (rgb >> 16) + ((rgb >> 8) & 255) + (rgb & 255);
    expect(sum).toBeGreaterThanOrEqual(before);
    before = sum;
  }
});
