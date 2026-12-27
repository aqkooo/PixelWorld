import { test, expect } from "vitest";
import { Game } from "../src/sim/game";
import { save, restore } from "../src/sim/save";
import { powers } from "../src/sim/registry/disasters";
function setup() {
  const g = new Game({ width: 512, height: 512, template: 4, seed: 91 });
  g.found(200, 200, 20);
  return g;
}
function run(g: Game, n: number) {
  for (let j = 0; j < n; j++) g.step();
}
test.each(powers.slice(0, 6))(
  "$name causes delayed damage and expires",
  ({ name, delay }) => {
    const g = setup();
    g.brush(name, 200, 200, 1);
    expect(g.hazards.length).toBe(name === "Метеоритный дождь" ? 9 : 1);
    run(g, delay - 1);
    expect([4, 16]).toContain(g.w.read(200, 200));
    expect(g.hazards[0].ring).toBe(-1);
    run(g, 1);
    expect(g.w.read(200, 200)).toBe(
      name === "Чёрная дыра"
        ? 0
        : name === "Царь-бомба"
          ? 1
          : name.startsWith("Метеорит")
            ? 19
            : 10,
    );
    if (name === "Чёрная дыра") expect(g.towns[0].pop).toBe(0);
    run(g, 100);
    expect(g.hazards).toHaveLength(0);
    expect(g.towns[0].pop).toBe(g.p.hp.filter(Boolean).length);
    expect(() => restore(save(g))).not.toThrow();
  },
);
test("replay from a warning and an expanding shock wave", () => {
  const g = setup();
  g.brush("Царь-бомба", 200, 200, 3);
  run(g, 12);
  const b = restore(save(g));
  run(g, 26);
  run(b, 26);
  const c = restore(save(g));
  run(g, 33);
  run(b, 33);
  run(c, 33);
  for (const game of [b, c]) {
    expect(game.w.changes.size).toBe(g.w.changes.size);
    expect(game.r.state).toBe(g.r.state);
    expect(game.towns).toEqual(g.towns);
    expect([...game.w.changes]).toEqual([...g.w.changes]);
  }
});
test("medical aid, firefighting and evacuation", () => {
  const g = setup();
  g.p.hp[0] = 40;
  g.p.sick[0] = 1;
  g.w.write(203, 201, 9);
  g.brush("Спасатели", 200, 200, 1);
  g.brush("Эвакуация", 200, 200, 1);
  run(g, 10);
  expect(g.p.hp[0]).toBeGreaterThan(40);
  expect(g.p.sick[0]).toBe(0);
  expect(g.w.read(203, 201)).not.toBe(9);
  expect(Math.hypot(g.p.x[0] - 200, g.p.y[0] - 200)).toBeGreaterThan(4);
});
test("Titan corners, bounded queue, old and invalid saves", () => {
  const g = new Game({ width: 10000, height: 10000, template: 4, seed: 7 });
  for (let j = 0; j < 60; j++) g.brush("Метеоритный дождь", 9999, 9999, 0);
  expect(g.hazards.length).toBe(45);
  expect(g.hazards.every((h) => g.w.inside(h.x, h.y))).toBe(true);
  const d = JSON.parse(save(g));
  d.data.hazards[0].r = 99999;
  expect(() => restore(JSON.stringify(d))).toThrow();
  delete d.data.hazards;
  expect(restore(JSON.stringify(d)).hazards).toEqual([]);
  run(g, 120);
  expect(g.hazards).toHaveLength(0);
  expect(g.w.chunks.size).toBeLessThan(10);
});
