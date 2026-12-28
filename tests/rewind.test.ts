import { expect, test } from "vitest";
import { Rewind } from "../src/app/rewind";
import { Game } from "../src/sim/game";
import { save } from "../src/sim/save";
import { order } from "../src/sim/projects";
function world() {
  const g = new Game({ width: 256, height: 256, seed: 501, template: 4 });
  g.found(128, 128, 24);
  return g;
}
test("undo restores the entire world and redo replays the exact snapshot, not just the brush", () => {
  const r = new Rewind();
  let g = world();
  const a = save(g);
  r.record(g, "Проекты", () => order(g, g.towns[0], 0) === "ready");
  for (let i = 0; i < 33; i++) g.step();
  const b = save(g);
  r.record(g, "Царь-бомба");
  g.brush("Царь-бомба", 138, 110, 0);
  for (let i = 0; i < 40; i++) g.step();
  const c = save(g);
  expect(g.hazards[0].ring).toBeGreaterThan(0);
  expect(r.state().undo).toEqual({ count: 2, tick: 33, label: "Царь-бомба" });
  g = r.move(g, "undo")!;
  expect(save(g)).toBe(b);
  g = r.move(g, "undo")!;
  expect(save(g)).toBe(a);
  expect(r.move(g, "undo")).toBeUndefined();
  g = r.move(g, "redo")!;
  expect(save(g)).toBe(b);
  g = r.move(g, "redo")!;
  expect(save(g)).toBe(c);
  r.clear();
  expect(r.usage).toBe(0);
  expect(r.move(g, "undo")).toBeUndefined();
});
test("a failed order keeps the redo stack; a new edit forks time", () => {
  const r = new Rewind(1024 * 1024, 3);
  let g = world();
  for (let i = 0; i < 6; i++) {
    r.record(g, "Лес");
    g.brush("Лес", 12, 12 + i, 1);
    g.step();
  }
  expect(r.state().undo?.count).toBe(3);
  g = r.move(g, "undo")!;
  r.record(g, "Проекты", () => order(g, g.towns[0], 16) === "ready");
  expect(r.state().redo?.count).toBe(1);
  r.record(g, "Море");
  g.brush("Море", 9, 9, 1);
  expect(r.state().undo?.count).toBe(3);
  expect(r.move(g, "redo")).toBeUndefined();
});
test("encoded points are byte bounded, and failure to capture the return point is non destructive", () => {
  const g = world();
  const bytes = new TextEncoder().encode(save(g)).length;
  const r = new Rewind(2 * bytes);
  for (let i = 0; i < 8; i++) r.record(g, "Река");
  expect(r.usage).toBe(2 * bytes);
  g.brush("Море", 60, 65, 40);
  expect(() => r.move(g, "undo")).toThrow();
  expect(r.state().undo?.count).toBe(2);
  expect(r.record(g, "Луг")).toBe(false);
  expect(r.usage).toBe(0);
});
