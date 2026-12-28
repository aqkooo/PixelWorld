import { test, expect } from "vitest";
import { Game } from "../src/sim/game";
import { save, restore } from "../src/sim/save";
import { People, capacity } from "../src/sim/entities/people";

const c = { width: 512, height: 512, seed: 122, template: 4 };
test.each(["Дождь", "Засуха"])(
  "dragging %s over consecutive ticks keeps a loadable weather front",
  (tool) => {
    const g = new Game(c);
    for (let i = 0; i < 6; i++) {
      g.brush(tool, 120 + i, 120, 12);
      expect(save(restore(save(g)))).toBe(save(g));
      g.step();
    }
    expect(g.fronts).toHaveLength(1);
    const old = JSON.parse(save(g));
    old.data.fronts[0].start -= 2;
    expect(save(restore(JSON.stringify(old)))).toBe(save(g));
    for (let j = 0; j < 79; j++) g.step();
    expect(g.fronts.length).toBe(0);
  },
);

test("revolution and conquest each leave a living domestic leader", () => {
  const g = new Game(c);
  g.found(80, 80, 18);
  g.found(200, 80, 14, 0);
  g.found(300, 80, 10);
  const [home, province, other] = g.towns;
  g.nations[0].king = province.mayor;
  province.loyalty = -1;
  // The second town keeps its books 83 ticks ahead of the first.
  g.tick = 117;
  g.manage(province, 1);
  expect(province.nation).not.toBe(0);
  expect(g.p.town[g.nations[0].king]).toBe(0);
  // A different surviving province becomes the old country's capital.
  g.found(120, 200, 5, 0);
  g.relation(1, 0, 3);
  g.trips = [
    {
      kind: "Армия",
      x: home.x,
      y: home.y,
      target: 0,
      source: 2,
      power: 900,
      round: 6,
      route: [],
    },
  ];
  g.travel();
  expect(home.nation).toBe(other.nation);
  expect(g.p.town[g.nations[0].king]).toBe(3);
  expect(save(restore(save(g)))).toBe(save(g));
});

test("the last resident's death frees territory for a new settlement", () => {
  const g = new Game(c);
  g.found(32, 32, 1);
  g.death(0);
  g.death(0);
  expect(g.towns[0].pop).toBe(0);
  expect(g.borders.size).toBe(0);
  g.found(32, 32, 6);
  expect(new Set(g.borders.values())).toEqual(new Set([1]));
});

test("slots beyond the first 65536 births preserve family, names and favourite identities", () => {
  const p = new People();
  for (let j = 0; j < capacity; j++) p.add(50, 50, 0, 1);
  p.stars = [0];
  p.hp[0] = 0;
  expect(p.canAdd(1)).toBe(false);
  p.hp[5] = 0;
  p.names[5] = "Руна";
  p.parent[8] = 5;
  p.sick[5] = 1;
  p.cargo[5] = 4;
  p.hunger[5] = 32;
  p.age[5] = 240;
  expect(p.canAdd(2)).toBe(false);
  expect(p.canAdd(1)).toBe(true);
  const child = p.add(12, 18, 0, 1);
  expect(child).toBe(5);
  expect(p.serial[child]).toBe(capacity);
  expect(p.name(child)).not.toBe("Руна");
  expect(p.nameOf(p.parent[8])).toBe("Руна");
  expect(p.sick[5] + p.cargo[5] + p.hunger[5] + p.age[5]).toBe(0);
  expect(p.add(1, 2, 3, 4)).toBe(-1);
});
test("old worlds receive serial numbers, malformed person and population data fail before load", () => {
  const g = new Game(c);
  g.found(240, 240, 6);
  const old = JSON.parse(save(g));
  for (const k of ["serial", "skill"]) delete old.people[k];
  delete old.cursor;
  delete old.nextSerial;
  expect(save(restore(JSON.stringify(old)))).toBe(save(g));
  for (const [k, v] of Object.entries({
    x: 65540,
    targetY: 1024,
    hp: -1,
    skill: 101,
    job: 26,
    town: 65536,
  })) {
    const data = JSON.parse(save(g));
    data.people[k][0] = v;
    expect(() => restore(JSON.stringify(data))).toThrow();
  }
  old.data.towns[0].pop++;
  expect(() => restore(JSON.stringify(old))).toThrow();
});
