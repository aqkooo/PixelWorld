import { expect, test } from "vitest";
import {
  almanac,
  citizen,
  family,
  lookup,
  maxSamples,
  measure,
  record,
  roster,
} from "../src/sim/almanac";
import { Game } from "../src/sim/game";
import { save, restore } from "../src/sim/save";
import { inspectAt, pickResident } from "../src/app/inspect";
import { buildSite } from "../src/sim/world/settlements";
import { serviceStart, services } from "../src/sim/registry/services";
import { demo } from "../src/sim/scenarios";

const flat = { width: 256, height: 256, seed: 8, template: 4 };
test("statistics and inspection do not change simulation or its saved state", () => {
  const g = new Game({ width: 512, height: 512, seed: 192, template: 7 });
  demo(g);
  const before = save(g),
    a = almanac(g);
  expect(a.now.towns).toBe(5);
  expect(a.series.at(-1)).toEqual(measure(g));
  expect(a.now.people).toEqual(
    a.census.adults + a.census.elders + a.census.children,
  );
  for (const t of a.towns) {
    expect(roster(g, t.id).residents).toHaveLength(t.pop);
    const h = inspectAt(g, t, t.id, -1, false, false);
    expect(h.place?.mayor).toBe(t.mayor);
    expect(h.house?.kind).toBe(0);
  }
  expect(save(g)).toBe(before);
  const copy = restore(before);
  for (let n = 0; n < 220; n++) {
    copy.step();
    g.step();
  }
  expect(save(copy)).toBe(save(g));
});
test("archive limits history, validates fields and accepts worlds without a graph", () => {
  const g = new Game(flat);
  for (let n = 1; n <= maxSamples + 4; n++) {
    g.tick = n * 40;
    record(g);
  }
  expect(g.series).toHaveLength(maxSamples);
  expect(g.series[0].tick).toBe(200);
  expect(almanac(g).series).toHaveLength(maxSamples);
  const d = JSON.parse(save(g));
  for (const bad of [
    null,
    {},
    [{}],
    [...g.series, g.series[0]],
    [{ ...g.series[0], people: -1 }],
    [{ ...g.series[0], tick: g.tick + 1 }],
    g.series.slice().reverse(),
  ]) {
    d.data.series = bad;
    expect(() => restore(JSON.stringify(d))).toThrow();
  }
  delete d.data.series;
  expect(restore(JSON.stringify(d)).series).toEqual([]);
});
test("a child has no profession, and the inspector links relatives by permanent identity", () => {
  const g = new Game(flat);
  g.found(40, 40, 4);
  const p = g.p;
  p.age[2] = 12;
  p.parent[2] = p.serial[0];
  p.names[p.serial[0]] = "Лев";
  p.stars.push(0);
  p.move(2, 43, 43);
  expect(citizen(g, 2).job).toBe(-1);
  expect(family(g, 2).parentName).toBe("Лев");
  expect(family(g, 0).children[0]?.serial).toBe(p.serial[2]);
  expect(lookup(g, 4)).toBe(-1);
  expect(pickResident(g, 43.5, 43, 16)).toBe(2);
  const d = JSON.parse(save(g));
  d.people.serial[0] = 9;
  d.nextSerial = 10;
  const r = restore(JSON.stringify(d));
  expect(lookup(r, 0)).toBe(-1);
  expect(lookup(r, 9)).toBe(0);
  expect(family(r, 2).parent).toBeUndefined();
  expect(family(r, 2).parentName).toBe("Лев");
  expect(family(r, 0).children).toEqual([]);
});
test("rebuilding works with no houses and no dry harbour fishing", () => {
  const g = new Game(flat);
  g.found(28, 32, 12);
  const t = g.towns[0];
  t.houses = [];
  t.port = { x: 31, y: 31 };
  expect(buildSite(g, t, 0)).toBeDefined();
  g.tick = 100;
  g.manage(t, 0);
  expect(t.houses.length).toBeGreaterThan(0);
  expect(t.port).toBeUndefined();
  expect(g.trips.filter((t) => t.kind === "Рыбаки")).toEqual([]);
});
test("the inspector recognises every civic building at its own coordinates", () => {
  const g = new Game(flat);
  g.found(100, 100, 10);
  const t = g.towns[0];
  services.forEach((_, k) => {
    const b = {
      kind: serviceStart + k,
      x: 104 + k * 3,
      y: 100,
      hp: 100,
      level: 1,
    };
    t.houses.push(b);
    const card = inspectAt(g, b, 0, -1, false, false);
    expect(card.house?.kind).toBe(b.kind);
    expect(card.place?.services).toContain(b.kind);
  });
});
