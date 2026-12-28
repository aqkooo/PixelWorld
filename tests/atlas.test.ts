import { test, expect } from "vitest";
import { Game } from "../src/sim/game";
import { samplePixel, ChunkStore } from "../src/sim/world/world";
import { latLon } from "../src/sim/world/atlas";
import { save, restore } from "../src/sim/save";
import { climate } from "../src/sim/climate";
import { water, materials } from "../src/sim/registry/materials";
import { populate, demo } from "../src/sim/scenarios";
import { biomes } from "../src/sim/registry/biomes";
import { route } from "../src/sim/world/path";
import { fishRoute, harbour } from "../src/sim/world/settlements";
import { roam } from "../src/sim/wildlife";
const earth = { width: 1440, height: 720, seed: 192, template: 6 };
const valley = { ...earth, width: 512, height: 512, template: 7 };
const flat = { ...valley, template: 4 };
const at = (lon: number, lat: number) =>
  samplePixel(earth, (lon + 180) * 4, (90 - lat) * 4);

test("Earth is oriented north up, relief follows oceans, mountains, deserts and ice", () => {
  expect(latLon(earth, 0, 0)).toEqual({ lat: 89.875, lon: -179.875 });
  expect(water(at(-35, 19).m)).toBe(true);
  expect(water(at(-142, 8).m)).toBe(true);
  expect(water(at(15, 52).m)).toBe(false);
  expect(at(90, 31).e).toBeGreaterThan(190);
  expect(at(26, 23).m).toBe(26);
  expect(at(-62, -6).h).toBeGreaterThan(at(26, 23).h);
  expect(at(17, -78).m).toBe(7);
  expect(at(-87, 47).m).toBe(21);
  expect(at(51, 42).m).toBe(1); // Caspian Sea
  expect(at(33, -1).m).toBe(21); // Lake Victoria
  expect(at(-70, -4).m).toBe(21); // Amazon
});
test("Earth and the delta are deterministic and sparse at maximum size", () => {
  for (const template of [6, 7]) {
    const w = new ChunkStore({
      ...earth,
      width: 10000,
      height: 10000,
      template,
    });
    expect(w.chunks.size).toBe(0);
    const a = w.getOrCreateChunk(39, 39);
    expect(a.width).toBe(16);
    for (let i = 0; i < 10000; i += 19) {
      const p = samplePixel(w.c, i, 9999 - i);
      expect(materials[p.m]).toBeDefined();
      expect(biomes[p.b]).toBeDefined();
      expect(w.read(i, 9999 - i)).toBe(p.m);
    }
    expect(w.chunks.size).toBe(1);
  }
});
test("four seasons alternate across the equator and can be disabled", () => {
  const g = new Game(earth);
  const local = (tick: number, y: number) =>
    climate(g.w, tick, g.laws, [], 600, y);
  expect(local(60, 210).season).toBe(1);
  expect(local(60, 510).season).toBe(3);
  expect(local(140, 210).degrees).toBeLessThan(local(60, 210).degrees);
  g.laws.seasons = false;
  g.laws.weather = false;
  expect(local(140, 210).degrees).toBe(local(60, 210).degrees);
  expect(local(60, 210).sky).toBe(0);
});
test("local rain and drought alter farming, expire and restore exactly", () => {
  const g = new Game(flat);
  g.laws.weather = false;
  const local = (x: number) => climate(g.w, g.tick, g.laws, g.fronts, x, 123);
  g.brush("Дождь", 144, 123, 5);
  g.brush("Засуха", 155, 123, 5);
  expect(local(144).yield).toBeGreaterThan(local(155).yield);
  expect(local(155).sky).toBe(2);
  expect(local(200).sky).toBe(0);
  const h = restore(save(g));
  expect(save(h)).toBe(save(g));
  for (let i = 0; i < 80; i++) {
    g.step();
    h.step();
  }
  expect(g.fronts.length).toBe(0);
  expect(save(h)).toBe(save(g));
});
test("rivers cross chunk boundaries, bridges carry people and ice thaws", () => {
  const g = new Game(flat);
  // Cut a channel below the surrounding flatland (height 123).
  for (let x = 240; x < 280; x++) g.w.write(x, 121, 4, 122 - x + 240);
  g.w.write(280, 121, 1);
  g.brush("Исток", 252, 121, 0);
  expect(g.w.read(257, 121)).toBe(21);
  for (let x = 252; x < 280; x++) expect(g.w.read(x, 121)).toBe(21);
  g.brush("Заморозить", 257, 121, 0);
  expect(g.w.read(257, 121)).toBe(23);
  g.brush("Оттепель", 257, 121, 0);
  expect(g.w.read(257, 121)).toBe(21);
  g.brush("Мост", 257, 121, 0);
  expect(g.walk(257, 121)).toBe(true);
  expect(
    route(g.w, { x: 257, y: 120 }, { x: 257, y: 122 }, false),
  ).toHaveLength(3);
  expect(save(restore(save(g)))).toBe(save(g));
});
test("harbours face every cardinal direction and crews return to water", () => {
  for (const [dx, dy] of [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ]) {
    const g = new Game(flat);
    g.found(50, 50, 10);
    for (let k = 4; k < 18; k++) g.w.write(50 + dx * k, 50 + dy * k, 1);
    const port = harbour(g, g.towns[0])!.water;
    const path = fishRoute(g, port);
    expect(path[0]).toEqual(port);
    expect(path.length).toBeGreaterThan(20);
    expect(path.every((q) => water(g.w.read(q.x, q.y)))).toBe(true);
  }
});
test("settlement starts remain deterministic and allow an empty world", () => {
  const g = new Game(earth),
    h = new Game(earth);
  populate(g, 12, true);
  populate(h, 12, true);
  expect(g.towns).toHaveLength(12);
  expect(g.animals.length).toBeGreaterThan(40);
  expect(g.towns.every((t) => g.walk(t.x, t.y))).toBe(true);
  expect(save(g)).toBe(save(h));
  const empty = new Game(earth);
  populate(empty, 0, false);
  expect(empty.p.count + empty.animals.length).toBe(0);
});
test("world laws suspend ageing, births, expansion, infection and research", () => {
  const g = new Game(flat);
  g.found(100, 100, 26);
  const initialAge = g.p.age[1];
  g.laws.aging =
    g.laws.births =
    g.laws.research =
    g.laws.expansion =
    g.laws.infection =
      false;
  g.p.sick[0] = 1;
  for (let i = 0; i < 500; i++) g.step();
  expect(g.p.count).toBe(26);
  expect(g.p.age[1]).toBe(initialAge);
  expect(g.towns).toHaveLength(1);
  expect(g.nations[0].knowledge).toBe(0);
  expect(g.p.sick.slice(1, 26).some(Boolean)).toBe(false);
  const d = JSON.parse(save(g));
  expect(restore(JSON.stringify(d)).laws).toEqual(g.laws);
  d.data.laws.research = "on";
  expect(() => restore(JSON.stringify(d))).toThrow();
  delete d.data.laws;
  delete d.data.fronts;
  expect(restore(JSON.stringify(d)).laws.research).toBe(true);
});
test("hunting can be toggled and fish require water", () => {
  const g = new Game(flat);
  g.brush("Стая рыб", 50, 50, 0);
  expect(g.animals.length).toBe(0);
  g.brush("Волк", 45, 45, 0);
  g.brush("Заяц", 45, 45, 0);
  g.laws.foodChain = false;
  roam(g);
  expect(g.animals.length).toBe(2);
  g.laws.foodChain = true;
  g.animals[1].x = g.animals[0].x;
  g.animals[1].y = g.animals[0].y;
  roam(g);
  expect(g.animals).toHaveLength(1);
});
test("the starting valley survives a save, a storm and several seasons of play", () => {
  const g = new Game(valley);
  demo(g);
  expect(g.towns).toHaveLength(5);
  expect(g.towns.filter((t) => t.port).length).toBeGreaterThanOrEqual(2);
  expect([...g.w.changes.values()].some((p) => (p & 255) === 24)).toBe(true);
  g.brush("Гроза", 211, 235, 18);
  const h = restore(save(g));
  for (let i = 0; i < 480; i++) {
    g.step();
    h.step();
  }
  expect(save(g)).toBe(save(h));
  expect(g.towns[0].pop).toBeGreaterThan(10);
});
