import { expect, test } from "vitest";
import { Game, type Town } from "../src/sim/game";
import { era, eras } from "../src/sim/registry/eras";
import {
  projects,
  sites,
  projectStart,
  materialsNeeded,
} from "../src/sim/registry/projects";
import {
  construct,
  order,
  projectStatus,
  cancelProject,
  support,
} from "../src/sim/projects";
import { restore, save } from "../src/sim/save";
import { buildSite } from "../src/sim/world/settlements";
import { develop } from "../src/sim/industry";
import { reserves, has } from "../src/sim/community";
import { almanac } from "../src/sim/almanac";
function settlement(age = 16) {
  const g = new Game({
    template: 4,
    seed: 52,
    width: 256,
    height: 256,
    startEra: age,
  });
  g.found(120, 120, 25);
  g.laws.projects = false;
  g.towns[0].stock.fill(800);
  return g;
}
function add(t: Town, kind: number) {
  t.houses.push({ x: t.x + t.houses.length, y: t.y, hp: 100, kind, level: 1 });
}
test("all seventeen eras unlock a distinct site and pay the stated construction costs", () => {
  const g = settlement(0),
    t = g.towns[0];
  expect(projects).toHaveLength(eras.length);
  expect(Object.values(sites)).toEqual(eras.map((_, i) => projectStart + i));
  for (let i = 0; i < eras.length; i++) {
    const n = g.nations[0];
    n.knowledge = 100 * i;
    const before = t.stock.slice();
    expect(order(g, t, i + 1)).toBe("age");
    expect(order(g, t, i)).toBe("ready");
    expect(order(g, t, i)).toBe("busy");
    const { x, y } = t.project!;
    for (let j = 0; j < projects[i].steps; j++) {
      g.tick += 20;
      construct(g, t, era(n.knowledge));
    }
    expect(t.project).toBeUndefined();
    expect(t.houses.at(-1)).toMatchObject({ x, y, kind: projectStart + i });
    expect(order(g, t, i)).toBe("built");
    expect(materialsNeeded.map((k) => before[k] - t.stock[k])).toEqual(
      projects[i].cost,
    );
    expect(g.history[0].type).toBe(7);
  }
  expect(almanac(g).towns[0].services).toHaveLength(17);
  expect(save(restore(save(g)))).toBe(save(g));
});
test("dry land, food and supplies are required, cancellation refunds only what was spent", () => {
  const g = settlement(),
    t = g.towns[0];
  order(g, t, 16);
  const p = t.project!;
  g.w.write(p.x, p.y, 1);
  expect(projectStatus(g, t, p)).toBe("ground");
  construct(g, t, 16);
  expect(p.work).toBe(0);
  g.w.write(p.x, p.y, 4);
  t.stock[0] = 0;
  expect(projectStatus(g, t, p)).toBe("food");
  t.stock[0] = 100;
  t.stock[1] = 0;
  expect(projectStatus(g, t, p)).toBe("timber");
  t.stock[1] = 80;
  const original = t.stock.slice();
  for (let j = 0; j < 7; j++) construct(g, t, 16);
  expect(t.stock[5]).toBeLessThan(original[5]);
  cancelProject(g, t);
  cancelProject(g, t);
  expect(t.stock).toEqual(original);
  expect(t.project).toBeUndefined();
});
test("a partially built landmark reserves its plot and continues identically after loading", () => {
  const g = settlement(),
    t = g.towns[0];
  order(g, t, 15);
  for (let i = 0; i < 104; i++) g.step();
  expect(t.project?.work).toBe(5);
  const site = buildSite(g, t, 10)!;
  expect(
    Math.hypot(site.x - t.project!.x, site.y - t.project!.y),
  ).toBeGreaterThan(4);
  const raw = save(g),
    copy = restore(raw);
  for (let i = 0; i < 400; i++) {
    g.step();
    copy.step();
  }
  expect(save(copy)).toBe(save(g));
  expect(has(t, sites.wind)).toBe(true);
  for (const invalid of [
    { work: -1 },
    { work: 20 },
    { x: 257 },
    { x: 5, y: 23 },
    { id: 17 },
    { auto: 1 },
    { x: t.x, y: t.y },
  ]) {
    const d = JSON.parse(raw);
    Object.assign(d.data.towns[0].project, invalid);
    expect(() => restore(JSON.stringify(d))).toThrow();
  }
});
test("civic projects can be manual or autonomous and do not crowd out data centres", () => {
  const g = settlement(),
    t = g.towns[0];
  for (let i = 0; i < 350; i++) g.step();
  expect(t.project).toBeUndefined();
  expect(t.houses.every((b) => b.kind < projectStart)).toBe(true);
  g.laws.projects = true;
  for (let i = 0; i < 1800; i++) g.step();
  expect(t.houses.some((b) => b.kind >= projectStart)).toBe(true);
  expect(t.houses.some((b) => b.kind === 19)).toBe(true);
  expect(new Set(t.houses.map((b) => b.x + "/" + b.y)).size).toBe(
    t.houses.length,
  );
});
test("buildings support food storage, repair, air rescue and research", () => {
  const g = settlement(7),
    t = g.towns[0];
  const base = reserves(t),
    points = develop(g, t);
  for (const k of [
    sites.silo,
    sites.smokehouse,
    sites.aqueduct,
    sites.observatory,
    sites.workshop,
    sites.airlift,
  ])
    add(t, k);
  expect(reserves(t)).toBe(base + 304);
  expect(develop(g, t)).toBeGreaterThan(points);
  expect(t.economy.health).toBe(26);
  t.houses[0].hp = 42;
  g.p.hp[0] = 50;
  t.economy.power = 1;
  t.economy.oil = 1;
  support(g, t);
  expect(t.houses[0].hp).toBe(54);
  expect(g.p.hp[0]).toBe(66);
  expect(t.economy.power + t.economy.oil).toBe(0);
  support(g, t);
  expect(g.p.hp[0]).toBe(66);
});
test("network, wind, chips and robotics depend on power, chips and working industries", () => {
  const g = settlement(),
    t = g.towns[0],
    e = t.economy;
  t.stock.fill(0);
  e.smog = 60;
  for (const k of [sites.robotics, sites.exchange, sites.lab, 17, 16, 19])
    add(t, k);
  develop(g, t);
  expect(e.ai + e.signal).toBe(0);
  add(t, sites.wind);
  t.stock[2] = 1;
  develop(g, t);
  expect(e.chips).toBe(4);
  expect(e.signal).toBe(1);
  expect(e.ai).toBe(1);
  // At the tax boundary two of the six goods are converted into four gold.
  expect(t.stock[5]).toBe(4);
  expect(t.stock[0]).toBe(12);
  expect(g.nations[0].gold).toBe(6 + 4);
  expect(e.smog).toBe(55);
});
