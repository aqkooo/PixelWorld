import { expect, test } from "vitest";
import { Game } from "../src/sim/game";
import { restore, save } from "../src/sim/save";
import { enter, rally } from "../src/sim/avatar";
import { glory } from "../src/sim/heroes";

// Whatever state the game can be saved in, it has to load again and go on alike.
const meadow = (width = 512) => new Game({ width, height: 512, seed: 5, template: 4 });
const twin = (g: Game, steps = 30) => {
  const other = restore(save(g));
  expect(save(other)).toBe(save(g));
  for (let i = 0; i < steps; i++) {
    g.step();
    other.step();
  }
  expect(save(other)).toBe(save(g));
};

test("a world saved in the tick when a hero fells the dead can be loaded", () => {
  const g = meadow();
  g.found(200, 200, 20);
  glory(g, 0, g.towns[0], 0);
  const h = g.heroes[0];
  while (g.tick % 8 !== 7) g.step();
  g.undead.push({ x: g.p.x[h.slot] + 1, y: g.p.y[h.slot], hp: 1, race: 0 });
  g.step();
  twin(g);
  expect(g.undead).toHaveLength(0);
});
test.each(["titan", "army"])("neighbours who answer the call may fell a %s", (kind) => {
  const g = meadow();
  g.found(200, 200, 20);
  g.found(300, 300, 8);
  g.relation(0, 1, 3);
  enter(g, 0);
  rally(g);
  while (g.tick % 16 !== 15) g.step();
  const at = { x: g.p.x[0], y: g.p.y[0] };
  if (kind === "titan") g.titans.push({ ...at, kind: 0, hp: 1, born: g.tick, frozen: 0 });
  else g.trips.push({ ...at, kind: "Армия", source: 1, target: 0, power: 1, route: [] });
  g.step();
  expect(g.trips.every((a) => a.power > 0)).toBe(true);
  twin(g);
  expect(g.titans).toHaveLength(0);
});
test("a dragon stays on the map above a town at its eastern edge", () => {
  const g = meadow();
  g.found(508, 200, 20);
  g.dragons.push({ x: 490, y: 200, hp: 500, born: 0, nest: { x: 490, y: 200 }, mood: 1, goal: 0, until: 0, hoard: 0 });
  for (let i = 0; i < 40; i++) {
    g.step();
    expect(g.dragons.every((d) => g.w.inside(d.x, d.y))).toBe(true);
  }
  twin(g);
  const old = JSON.parse(save(g));
  old.data.dragons[0].x = 514;
  expect(restore(JSON.stringify(old)).dragons[0].x).toBe(511);
});
