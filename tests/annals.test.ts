import { expect, test } from "vitest";
import { annals, apply, chronicle as chronicleOnly, maxFrames, replay, validAnnals } from "../src/sim/annals";
import { demo } from "../src/sim/scenarios";
import { Game } from "../src/sim/game";
import { restore, save } from "../src/sim/save";

const valley = () => {
  const g = new Game({ width: 512, height: 512, seed: 192, template: 7 });
  demo(g);
  return g;
};
const today = (g: Game) =>
  new Map([...g.borders].filter(([, t]) => g.towns[t].pop).map(([c, t]) => [c, g.towns[t].nation + 1]));
const sorted = (m: Map<number, number>) => [...m].sort((a, b) => a[0] - b[0]);

test("replayed frames match the living borders, also after a reload", () => {
  let g = valley();
  for (let i = 0; i < 1600; i++) {
    g.step();
    if (i === 700) g = restore(save(g));
  }
  while (g.tick % 40) g.step();
  expect(g.annals.length).toBeGreaterThan(3);
  expect(sorted(replay(g.annals))).toEqual(sorted(today(g)));
  // A conquered or empty town changes hands on the next season.
  g.towns[0].nation = 1;
  for (let i = 0; i < 40; i++) g.step();
  expect(sorted(replay(g.annals))).toEqual(sorted(today(g)));
  expect(annals(g).realms.length).toBe(g.nations.length);
});
test("a very long history is thinned without losing the start or the end", () => {
  const g = valley();
  const cell = [...g.borders.keys()][0];
  for (let i = 0; i < 40; i++) g.step();
  const first = g.annals[0].tick;
  const town = g.borders.get(cell)!;
  for (let i = 0; i < 3 * maxFrames; i++) {
    g.tick += 40;
    g.towns[town].nation = i % 3;
    // The recorder reads only borders and towns, so the world can stand still.
    chronicleOnly(g);
  }
  expect(g.annals.length).toBeLessThanOrEqual(maxFrames);
  expect(g.annals[0].tick).toBe(first);
  expect(g.annals.at(-1)!.tick).toBe(g.tick);
  expect(sorted(replay(g.annals))).toEqual(sorted(today(g)));
  expect(validAnnals(g.annals, g)).toBe(true);
});
test("damaged histories are refused and old saves start a new one", () => {
  const g = valley();
  for (let i = 0; i < 80; i++) g.step();
  const raw = JSON.parse(save(g));
  delete raw.data.annals;
  const old = restore(JSON.stringify(raw));
  expect(old.annals).toEqual([]);
  while (old.tick % 40 || !old.annals.length) old.step();
  expect(sorted(replay(old.annals))).toEqual(sorted(today(old)));
  for (const bad of [
    [{ tick: g.tick + 1, cells: [0, 1] }],
    [{ tick: 1, cells: [0] }],
    [{ tick: 1, cells: [64, 1] }],
    [{ tick: 1, cells: [0, 99] }],
    [{ tick: 9, cells: [0, 1] }, { tick: 9, cells: [0, 2] }],
  ]) {
    const data = JSON.parse(save(g));
    data.data.annals = bad;
    expect(() => restore(JSON.stringify(data))).toThrow();
  }
  const map = new Map([[5, 1]]);
  apply(map, { tick: 1, cells: [5, 0, 6, 2] });
  expect([...map]).toEqual([[6, 2]]);
});
