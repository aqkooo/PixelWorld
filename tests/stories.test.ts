import { expect, it } from "vitest";
import { Game } from "../src/sim/game";
import { save, restore } from "../src/sim/save";
import { beginStory } from "../src/sim/scenarios";
import { storyReport } from "../src/sim/story";
import { stories } from "../src/sim/registry/stories";
import { placeCamp, sendRelief } from "../src/sim/relief";
import { order } from "../src/sim/projects";
import { era } from "../src/sim/registry/eras";
function advance(g: Game, count: number) {
  for (let n = 0; n < count; n++) g.step();
}
function verify(g: Game, n: number) {
  const copy = restore(save(g));
  expect(save(copy) === save(g)).toBe(true);
  advance(copy, n);
  advance(g, n);
  expect(save(copy) === save(g)).toBe(true);
  expect(g.story?.done.every((x) => x >= g.story!.start)).toBe(true);
  expect(g.history.filter((e) => e.type === 9).length).toBe(3);
  expect(g.laws.research && g.laws.projects).toBe(true);
}
it("both hunter camps farm, grow and preserve food over the first generations", () => {
  const g = beginStory("hearths");
  expect(storyReport(g)?.values).toEqual([24, 0, 0]);
  expect(g.nations.map((n) => era(n.knowledge))).toEqual([0, 0]);
  verify(g, 1800);
});
it("six medieval ports count unloading, not the dispatch or the preview", () => {
  const g = beginStory("sails");
  expect(g.towns.filter((t) => t.port)).toHaveLength(6);
  expect(g.links.some((l) => l.sea)).toBe(true);
  expect(g.nations.every((n) => era(n.knowledge) === 5)).toBe(true);
  expect(storyReport(g)?.values).toEqual([0, 6, 0]);
  verify(g, 1600);
});
it("Earth has functioning airports and can build three working wind farms", () => {
  const g = beginStory("earth");
  expect(g.towns).toHaveLength(24);
  // Iberian and Ganges-delta origins used to collide with earlier capitals
  // and fall back to a random patch of Siberia.
  expect(Math.hypot(g.towns[21].x - 712, g.towns[21].y - 216)).toBeLessThan(30);
  expect(Math.hypot(g.towns[22].x - 1076, g.towns[22].y - 268)).toBeLessThan(
    30,
  );
  expect(g.links.some((l) => l.mode === 3)).toBe(true);
  expect(g.trips.some((a) => a.mode === 3)).toBe(true);
  expect(g.nations.filter((n) => n.satellite).length).toBeGreaterThan(20);
  expect(new Set(g.towns.map((t) => t.name)).size).toBe(24);
  for (const i of [0, 1, 4]) expect(order(g, g.towns[i], 15)).toBe("ready");
  verify(g, 800);
  const stamps = [...g.story!.done];
  advance(g, 100);
  expect(g.story!.done).toEqual(stamps);
});
it("an allied shipment reaches a safe camp after the flood and survives a mid-wave save", () => {
  const g = beginStory("flood");
  expect(g.surges).toHaveLength(1);
  expect(storyReport(g)?.values).toEqual([0, 0, 0]);
  expect(placeCamp(g, 193, 238)).toBeUndefined();
  expect(sendRelief(g, 0)).toBe(true);
  advance(g, 30);
  expect(g.surges[0].wet.length).toBeGreaterThan(0);
  expect(g.story!.done).toEqual([g.story!.start, -1, -1]);
  verify(g, 520);
  expect(g.surges).toHaveLength(0);
  expect(g.towns[0].camp).toBeUndefined();
});
it("the sandbox remains free and corrupted progress cannot activate a story", () => {
  const g = new Game({ ...stories[0].config });
  expect(storyReport(restore(save(g)))).toBeNull();
  const raw = JSON.parse(save(beginStory("hearths")));
  for (const invalid of [
    null,
    { id: "missing" },
    { id: "earth" },
    { deliveries: -1 },
    { start: 5 },
    { done: [] },
    { done: [1, -1, -1] },
    { done: [-2, -1, -1] },
  ]) {
    const data = {
      ...raw.data,
      story: invalid ? { ...raw.data.story, ...invalid } : null,
    };
    expect(() => restore(JSON.stringify({ ...raw, data }))).toThrow();
  }
});
