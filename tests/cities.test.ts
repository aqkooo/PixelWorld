import { expect, test } from "vitest";
import { Game } from "../src/sim/game";
import { save, restore } from "../src/sim/save";
import { dwelling } from "../src/sim/registry/dwellings";
import { storageCapacity } from "../src/sim/registry/eras";
import { buildSite, accessRoad } from "../src/sim/world/settlements";
import { darkness, solarTime, localDay } from "../src/sim/solar";
import { develop } from "../src/sim/industry";
import { sites } from "../src/sim/registry/projects";
const c = { width: 256, height: 256, seed: 123, template: 4, startEra: 16 };
function city(kinds: number[] = []) {
  const g = new Game(c);
  g.found(120, 120, 20);
  const t = g.towns[0];
  g.laws.weather = false;
  t.stock.fill(0);
  t.stock[0] = 120;
  for (const [i, kind] of kinds.entries())
    t.houses.push({ x: 120 + i * 5, y: 126, kind, level: 1, hp: 100 });
  return { g, t, e: t.economy };
}
test("existing houses and inspections follow the era without overwriting their saved kind", () => {
  expect([0, 1, 4, 8, 10, 13, 16].map((age) => dwelling(1, age))).toEqual([
    "tent",
    "hut",
    "timber",
    "brick",
    "apartments",
    "apartments",
    "apartments",
  ]);
  expect(dwelling(10, 16)).toBe("highrise");
  expect(dwelling(3, 16)).toBeUndefined();
});
test("industrial plots have street frontages, retain old housing and leave public works intact", () => {
  const { g, t } = city();
  t.houses.push({ x: 116, y: 117, kind: 10, hp: 100, level: 3 });
  g.w.write(125, 120, 27);
  g.w.write(110, 121, 12);
  for (const kind of [
    1, 2, 4, 5, 6, 7, 11, 12, 14, 15, 16, 19, 23, 25, 26, 1, 1, 10,
  ]) {
    const point = buildSite(g, t, kind)!;
    expect(point).toBeDefined();
    expect(Math.abs(point.x - t.x) % 5).toBe(0);
    expect(Math.abs(point.y - t.y) % 6).toBe(0);
    expect(
      t.houses.every((h) => Math.hypot(h.x - point.x, h.y - point.y) >= 4),
    ).toBe(true);
    t.houses.push({ ...point, kind, hp: 100, level: 1 });
    accessRoad(g, t, point, 16);
    expect(g.w.read(point.x, point.y + 1)).toBe(17);
  }
  expect(t.houses[1].x).toBe(116);
  expect(g.w.read(125, 120)).toBe(27);
  expect(g.w.read(110, 121)).toBe(12);
  expect(save(restore(save(g)))).toBe(save(g));
});
test("the solar clock wraps at the date line and opposite meridians have different light", () => {
  const cfg = { ...c, template: 6, width: 1440, height: 720 };
  expect(localDay(22, 0)).toBe(0);
  expect(solarTime(cfg, 22, 720)).toBe("12:00");
  expect(solarTime(cfg, 442, 720)).toBe("12:00");
  expect(darkness(cfg, 22, 0, 360)).toBe(1);
  expect(darkness(cfg, 22, 720, 360)).toBe(0);
  expect(darkness(cfg, 22, 1440, 360)).toBe(darkness(cfg, 22, 0, 360));
  for (let t = 0; t <= 420; t += 5) {
    const v = darkness(cfg, t, 120.5, 290);
    expect(v).toBeGreaterThanOrEqual(0);
    expect(v).toBeLessThanOrEqual(1);
  }
});
test("solar charges during the day, then storage and coal take over in that order", () => {
  const { g, t, e } = city([12, 18]);
  for (let i = 0; i < 4; i++) {
    g.tick = i * 20;
    develop(g, t);
  }
  expect(e.solar).toBe(15);
  expect(e.battery).toBe(storageCapacity);
  expect(e.thermal).toBe(0);
  g.tick = 210;
  develop(g, t);
  expect(e.battery).toBe(storageCapacity - 12);
  expect(e.power).toBe(12);
  expect(e.solar + e.thermal).toBe(0);
  const replay = restore(save(g));
  for (let i = 1; i <= 3; i++) {
    g.tick = replay.tick = 210 + i * 20;
    develop(g, t);
    develop(replay, replay.towns[0]);
  }
  expect(e.thermal).toBe(14);
  expect(e.battery).toBe(0);
  expect(save(replay)).toBe(save(g));
});
test("a thunderstorm cuts solar output and a separate wind farm remains available", () => {
  const { g, t, e } = city([18, sites.wind]);
  g.fronts.push({ x: 120, y: 120, r: 10, start: 0, end: 80, kind: 4 });
  develop(g, t);
  expect(e.solar).toBe(4);
  expect(e.wind).toBe(8);
  expect(e.battery + e.power).toBe(12);
  t.houses[1].hp = 0;
  develop(g, t);
  expect(e.battery + e.solar).toBe(0);
  expect(e.power).toBe(8);
});
test("old economies start without a battery and corrupt charge is rejected", () => {
  const { g } = city([12, 18]);
  const d = JSON.parse(save(g));
  const e = d.data.towns[0].economy;
  for (const k of ["wind", "thermal", "solar", "battery"]) delete e[k];
  expect(restore(JSON.stringify(d)).towns[0].economy.battery).toBe(0);
  for (const q of [storageCapacity + 1, -1, 1.5, "17", null]) {
    e.battery = q;
    expect(() => restore(JSON.stringify(d))).toThrow();
  }
});
