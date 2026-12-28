import { expect, test } from "vitest";
import { Game } from "../src/sim/game";
import { dispatch } from "../src/sim/exchange";
import { restore, save } from "../src/sim/save";
import { journey, channel, navigable } from "../src/sim/world/navigation";
import { beginStory } from "../src/sim/scenarios";
import { materials } from "../src/sim/registry/materials";
import { order } from "../src/sim/projects";
import { projects } from "../src/sim/registry/projects";

function strait() {
  const g = new Game({
    width: 256,
    height: 256,
    seed: 82,
    template: 4,
    startEra: 5,
  });
  for (let y = 0; y < 256; y++) {
    for (let x = 117; x <= 137; x++) {
      const island = x >= 123 && x <= 130 && y >= 120 && y <= 138;
      g.w.write(x, y, island ? 4 : 1);
    }
  }
  g.found(111, 128, 12);
  g.found(144, 128, 12);
  g.towns[0].port = { x: 117, y: 128 };
  g.towns[1].port = { x: 137, y: 128 };
  g.laws.diplomacy = false;
  g.relation(0, 1, 2);
  return g;
}
test("a cargo vessel detours around an island and unloads after exactly one sea leg", () => {
  const g = strait();
  const [t, b] = g.towns,
    food = b.stock[0];
  dispatch(g, t, 0);
  const a = g.trips[0];
  expect(a.kind).toBe("Флот · Караван");
  const [low, high] = a.seaLeg!;
  expect(a.route[high]).toEqual(t.port);
  expect(a.route[low]).toEqual(b.port);
  const link = g.links[0];
  expect(link.berths!.map((i) => link.via[i])).toEqual([t.port, b.port]);
  expect(a.route.some((q) => q.y < 120 || q.y > 138)).toBe(true);
  for (const [i, q] of a.route.entries()) {
    const material = g.w.read(q.x, q.y);
    expect(
      i >= low && i <= high ? navigable(material) : materials[material].walk,
    ).toBe(true);
    if (i)
      expect(
        Math.hypot(q.x - a.route[i - 1].x, q.y - a.route[i - 1].y),
      ).toBeLessThan(1.5);
  }
  for (let i = 0; i < 13; i++) g.travel();
  const copy = restore(save(g));
  for (let i = 0; i < 80; i++) {
    g.travel();
    copy.travel();
  }
  expect(b.stock[0]).toBe(food + 10);
  expect(g.links[0].deliveries).toBe(1);
  expect(save(copy)).toEqual(save(g));
});
test("a reclaimed channel invalidates the sailing route and refunds its cargo just once", () => {
  const g = strait(),
    [t, b] = g.towns,
    food = t.stock[0],
    dest = b.stock[0];
  dispatch(g, t, 0);
  expect(t.stock[0]).toBe(food - 10);
  const a = g.trips[0],
    q = a.route[a.seaLeg![1] - 4];
  for (let j = 0; j < 9; j++) g.travel();
  g.w.write(q.x, q.y, 4);
  for (let j = 0; j < 100; j++) g.travel();
  expect(g.trips).toHaveLength(0);
  expect(g.links).toHaveLength(0);
  expect([t.stock[0], b.stock[0]]).toEqual([food, dest]);
});
test("traders require a port, aid can use the beach, isolated lakes cannot exchange cargo", () => {
  const g = strait(),
    [a, b] = g.towns;
  delete b.port;
  expect(journey(g.w, a, b).path).toEqual([]);
  expect(journey(g.w, a, b, true).seaLeg).toBeDefined();
  for (let y = 0; y < 256; y++) g.w.write(124, y, 27);
  expect(journey(g.w, a, b, true).path).toEqual([]);
});
test("ships cannot cut a diagonal through two headlands or sail over floodwater", () => {
  const { w } = strait();
  const a = { x: 45, y: 45 },
    b = { x: 46, y: 46 };
  w.write(a.x, a.y, 1);
  w.write(b.x, b.y, 1);
  w.write(45, 46, 28);
  expect(channel(w, a, b)).toEqual([]);
  w.write(45, 46, 24);
  expect(channel(w, a, b)).toEqual([b, a]);
  expect(channel(w, a, b, 1)).toEqual([]);
});
test("saved channel bounds are validated, and old trips still load", () => {
  const g = strait();
  dispatch(g, g.towns[0], 0);
  const data = JSON.parse(save(g));
  const link = data.data.links[0];
  link.berths = [1, link.via.length];
  expect(() => restore(JSON.stringify(data))).toThrow();
  delete link.berths;
  for (const bounds of [[-1, 3], [1, 10000], [4, 2], [0.1, 2], [1], true]) {
    data.data.trips[0].seaLeg = bounds;
    expect(() => restore(JSON.stringify(data))).toThrow();
  }
  delete data.data.trips[0].seaLeg;
  expect(restore(JSON.stringify(data)).trips[0].route).toEqual(
    g.trips[0].route,
  );
});
test("the archipelago starts with active voyages using genuine navigable channels", () => {
  const g = beginStory("sails");
  const ships = g.trips.filter((a) => a.seaLeg);
  expect(ships.length).toBeGreaterThan(3);
  for (const a of ships) {
    const [l, h] = a.seaLeg!;
    expect(
      a.route.slice(l, h + 1).every((q) => navigable(g.w.read(q.x, q.y))),
    ).toBe(true);
  }
});
test("manual work gets the stone delivered that turn before speculative house upgrades", () => {
  const g = new Game({
    width: 256,
    height: 256,
    seed: 82,
    template: 4,
    startEra: 16,
  });
  g.found(90, 90, 12);
  const t = g.towns[0];
  t.stock.fill(20);
  expect(order(g, t, 15)).toBe("ready");
  for (let j = 0; j < projects[15].steps; j++) {
    g.tick += 20;
    t.stock[1] = 4;
    t.stock[2] = 2;
    g.manage(t, 0);
    if (t.project) expect(t.project.work).toBe(j + 1);
  }
  expect(t.project).toBeUndefined();
  expect(t.stock.every((n) => n >= 0)).toBe(true);
});
