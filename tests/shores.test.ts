import { expect, test } from "vitest";
import { Game } from "../src/sim/game";
import { restore, save } from "../src/sim/save";

const sea = () => {
  const g = new Game({ width: 512, height: 512, seed: 4, template: 4 });
  g.brush("Море", 256, 256, 40);
  return g;
};
const near = (g: Game, x: number, y: number, test: (m: number) => boolean) => {
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) if ((i || j) && test(g.w.read(x + i, y + j))) return true;
  return false;
};
test("land painted into the sea gets a beach without diagonal gaps, also across chunks", () => {
  const g = sea();
  // The island lies over the corner of four chunks.
  g.brush("Луг", 256, 256, 12);
  let sand = 0;
  for (let y = 236; y < 276; y++)
    for (let x = 236; x < 276; x++) {
      if (g.w.read(x, y) === 3) sand++;
      if (g.w.read(x, y) === 4) expect(near(g, x, y, (m) => m < 3)).toBe(false);
    }
  expect(sand).toBeGreaterThan(60);
  expect(g.w.read(256, 256)).toBe(4);
  // The same stamp again changes nothing.
  const before = new Map(g.w.changes);
  g.brush("Луг", 256, 256, 12);
  expect(new Map(g.w.changes)).toEqual(before);
});
test("a dragged stroke leaves no sand inside the land", () => {
  const g = sea();
  for (let x = 240; x <= 270; x += 4) g.brush("Луг", x, 256, 7);
  for (let y = 245; y < 268; y++)
    for (let x = 230; x < 280; x++) {
      if (g.w.read(x, y) !== 3) continue;
      let water = false;
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) water ||= g.w.read(x + i, y + j) < 3;
      expect(water).toBe(true);
    }
});
test("digging a bay makes beaches but spares roads, rocks and houses", () => {
  const g = new Game({ width: 512, height: 512, seed: 4, template: 4 });
  for (let i = 0; i < 30; i++) g.w.write(100 + i, 111, 17);
  g.brush("Скалы", 88, 100, 3);
  g.found(100, 89, 3);
  g.brush("Море", 100, 100, 10);
  for (let i = 0; i < 30; i++) expect(g.w.read(100 + i, 111)).toBe(17);
  expect(g.w.read(87, 100)).toBe(6);
  expect(g.w.read(100, 89)).toBe(4);
  expect(g.w.read(107, 92)).toBe(3);
});
test("single pixels and rivers keep what the player chose, and the coast survives a save", () => {
  const g = sea();
  g.brush("Луг", 256, 256, 1);
  expect(g.w.read(256, 255)).toBe(4);
  g.brush("Река", 100, 100, 6);
  expect(g.w.read(100, 93)).toBe(4);
  g.brush("Луг", 240, 250, 9);
  const copy = restore(save(g));
  for (let i = 0; i < 40; i++) {
    g.step();
    copy.step();
  }
  expect(save(copy)).toBe(save(g));
});
