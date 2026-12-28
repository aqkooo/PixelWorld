import { it, expect } from "vitest";
import { Game } from "../src/sim/game";
import { active, exposure, threatened, threats } from "../src/sim/forecast";
import { escapePlan } from "../src/sim/escape";
import {
  campLocation,
  placeCamp,
  selectSite,
  sendRelief,
} from "../src/sim/relief";
import { beginStory } from "../src/sim/scenarios";
import { restore, save } from "../src/sim/save";
import { floodwater, weatherEvents } from "../src/sim/waterCycle";

function valley() {
  const g = new Game({ width: 256, height: 256, template: 4, seed: 173 });
  for (let y = 90; y <= 166; y++)
    for (let x = 90; x <= 166; x++)
      g.w.write(x, y, x === 128 ? 21 : 4, x === 128 ? 92 : 105, 135);
  return g;
}
it.each(["Наводнение", "Цунами"])(
  "%s predicts the exact wet cells and their first arrival without changing a save",
  (tool) => {
    const g = valley();
    for (let y = 112; y < 134; y++) g.brush("Дамба", 133, y, 0);
    g.w.write(128, 127, 24);
    g.brush(tool, 128, 128, 4);
    const initial = save(g),
      first = threats(g),
      expected = first[0].flood!;
    expect(expected.size).toBeGreaterThan(200);
    expect(threats(g)).toBe(first);
    expect(save(g) === initial).toBe(true);
    const actual = new Map<number, number>();
    for (let i = 1; i < 80; i++) {
      g.tick++;
      weatherEvents(g);
      for (const f of g.surges)
        for (const [id] of f.wet) if (!actual.has(id)) actual.set(id, i);
    }
    expect(actual).toEqual(expected);
    expect(active(g)).toBe(false);
  },
);
it("rebuilds immediately for a raised bank or a gap while paused, including a loaded mid-wave front", () => {
  let g = valley();
  g.brush("Наводнение", 128, 128, 0);
  for (let i = 0; i < 4; i++) g.step();
  g = restore(save(g));
  const original = threats(g)[0];
  expect(original.arrival(130, 128)).toBe(0);
  expect(original.arrival(140, 128)).toBe(9);
  for (let y = 110; y < 146; y++) g.brush("Дамба", 134, y, 0);
  expect(threats(g)[0].arrival(140, 128)).toBe(Infinity);
  g.w.write(134, 128, 4, 159);
  expect(threats(g)[0].arrival(140, 128)).toBe(Infinity);
  g.w.write(134, 128, 4, 101);
  expect(threats(g)[0].arrival(140, 128)).toBe(9);
  for (let i = 0; i < 9; i++) g.step();
  expect(g.w.read(140, 128)).toBe(floodwater);
});
it("a paused cyclone preview follows the actual path, including an edge reflection", () => {
  const g = valley();
  g.brush("Вихрь", 255, 0, 4);
  const c = g.cyclones[0];
  c.dx = 1;
  c.dy = -1;
  const initial = save(g);
  const forecast = threats(g)[0].track!;
  expect(forecast.length).toBeGreaterThan(30);
  expect(save(g) === initial).toBe(true);
  let step = 0;
  for (let i = 1; i <= 65; i++) {
    g.step();
    if (forecast[step + 1]?.dt === i) step++;
    expect([c.x, c.y]).toEqual([forecast[step].x, forecast[step].y]);
  }
  g.step();
  expect(active(g)).toBe(false);
});
it("counts each resident only once per shower, ignores rescue tools, and handles simultaneous casts", () => {
  const g = valley();
  g.found(130, 128, 13);
  g.brush("Спасатели", 128, 128, 0);
  g.brush("Эвакуация", 128, 128, 0);
  expect(active(g)).toBe(false);
  g.brush("Метеоритный дождь", 128, 128, 0);
  g.brush("Метеоритный дождь", 220, 210, 0);
  const entries = threats(g);
  expect(entries.length).toBe(2);
  expect(exposure(g, entries[0])).toMatchObject({
    people: 13,
    impacts: 9,
    delay: 24,
    town: 0,
  });
  expect(exposure(g, entries[1]).people).toBe(0);
  g.brush("Чёрная дыра", 165, 128, 0);
  const hole = threats(g).at(-1)!;
  expect(hole.arrival(128, 128)).toBe(0);
  expect(hole.arrival(128, 128, true)).toBe(Infinity);
  expect(exposure(g, hole).people).toBe(13);
});
it("suggests a dry site for the exposed town, with supplies reachable before the camp closes", () => {
  const g = beginStory("flood"),
    risks = threats(g);
  const a = exposure(g, risks[0]);
  expect(a.town).toBe(0);
  expect(a.people).toBeGreaterThan(0);
  expect(a.houses).toBeGreaterThan(0);
  const t = g.towns[a.town],
    site = selectSite(g, t, true)!;
  expect(threatened(risks, site)).toBe(false);
  expect(campLocation(g, site.x, site.y)).toBe(t);
  expect(placeCamp(g, site.x, site.y)).toBeUndefined();
  expect(selectSite(g, t, true)).toBeUndefined();
  expect(sendRelief(g, 0)).toBe(true);
  for (let i = 0; i < 310; i++) g.step();
  expect(t.camp?.received).toBeGreaterThan(0);
  expect(g.story!.done[1]).toBeGreaterThan(0);
});
it("evacuation uses a shared exit to higher ground, one move per tick even with overlapping orders", () => {
  const g = valley();
  g.found(139, 128, 12);
  g.brush("Наводнение", 128, 128, 0);
  g.brush("Эвакуация", 141, 128, 0);
  g.brush("Эвакуация", 142, 128, 0);
  const before = save(g),
    e = escapePlan(g);
  expect(e.size).toBeGreaterThan(50);
  expect(save(g) === before).toBe(true);
  g.step();
  expect(Math.abs(g.p.x[0] - 139) + Math.abs(g.p.y[0] - 128)).toBe(1);
  const replay = restore(save(g));
  for (let i = 1; i <= 24; i++) {
    g.step();
    replay.step();
  }
  expect(save(replay) === save(g)).toBe(true);
  for (let i = 0; i < 12; i++) {
    expect(g.p.hp[i]).toBe(100);
    expect(g.w.read(g.p.x[i], g.p.y[i])).not.toBe(floodwater);
  }
});
it("rejects a saved flood with an unfinished queue past its last possible depth", () => {
  const g = valley();
  g.brush("Цунами", 128, 128, 0);
  const raw = JSON.parse(save(g)),
    f = raw.data.surges[0];
  f.depth = f.r + 1;
  expect(() => restore(JSON.stringify(raw))).toThrow();
});
