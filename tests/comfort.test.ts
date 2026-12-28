import { expect, test } from "vitest";
import { Director, Inertia } from "../src/app/director";
import { Camera } from "../src/render/camera";
import { demo } from "../src/sim/scenarios";
import { Game } from "../src/sim/game";
import { restore, save } from "../src/sim/save";
import { colorOf, emblemOf, emblems, fillOf, ink, paints, plain } from "../src/sim/registry/heraldry";
import { fitting, grown, scales } from "../src/ui/comfort";

const world = () => {
  const g = new Game({ width: 512, height: 512, seed: 192, template: 7 });
  demo(g);
  return g;
};
test("realms differ without colour", () => {
  const n = { color: "#fff" };
  // Colour, hatching and emblem together never repeat among 64 realms.
  const looks = Array.from({ length: 64 }, (_, id) => [colorOf(n, id, true), fillOf(id)].join());
  expect(new Set(looks).size).toBe(64);
  for (let id = 0; id < 24; id++) {
    expect(fillOf(id)).not.toBe(fillOf(id + 1));
    expect(emblemOf(n, id)).not.toBe(emblemOf(n, id + 1));
  }
  expect(new Set(emblems.map((e) => e.rows.join())).size).toBe(emblems.length);
  for (const e of emblems) {
    expect(e.rows).toHaveLength(7);
    for (const row of e.rows) expect(row).toMatch(/^[#.]{8}$/);
  }
  expect(ink("#f0e442")).toBe("#17191a");
  expect(ink("#4b5fc4")).toBe("#fff7d6");
  expect(ink("hsl(60 86% 62%)")).toBe("#17191a");
  expect(new Set([...paints, ...plain]).size).toBe(paints.length + plain.length);
});
test("chosen arms are saved, damaged ones are refused", () => {
  const g = world();
  g.nations[0].emblem = 3;
  g.nations[0].color = paints[2];
  const text = save(g);
  expect(restore(text).nations[0]).toMatchObject({ emblem: 3, color: paints[2] });
  g.nations[0].emblem = 99;
  expect(() => restore(save(g))).toThrow();
});
test("the interface size keeps a phone usable", () => {
  for (const s of scales) {
    expect(fitting(s, 1440, 900)).toBe(s);
    expect(360 / fitting(s, 360, 740)).toBeGreaterThanOrEqual(329.9);
    expect(360 / fitting(s, 740, 360)).toBeGreaterThanOrEqual(329.9);
  }
  expect(grown("(max-width: 720px) and (orientation: portrait)", 1.5)).toBe("(max-width: 1080px) and (orientation: portrait)");
});
test("the director tours the world without touching it", () => {
  const g = world(),
    c = new Camera(g.w.c),
    d = new Director();
  Object.assign(c, { w: 1200, h: 700, x: 250, y: 250, z: 4 });
  const before = save(g);
  d.start(g, 0);
  const seen = new Set<string>();
  for (let now = 0; now < 120000; now += 16) {
    const s = d.update(g, c, 16, now, true);
    if (s) seen.add(s.x + "/" + s.y);
    expect(c.x).toBeGreaterThanOrEqual(0);
    expect(c.x).toBeLessThanOrEqual(512);
  }
  expect(seen.size).toBeGreaterThan(1);
  expect(save(g) === before).toBe(true);
  // A new event is shown next.
  g.log({ x: 40, y: 60 }, 3, "Молния");
  for (let now = 120000; now < 160000; now += 16) d.update(g, c, 16, now, true);
  expect(d.scenes(g).some(([, s]) => s.event?.msg === "Молния")).toBe(true);
  d.stop();
  const at = [c.x, c.y, c.z];
  expect(d.update(g, c, 16, 200000, true)).toBeUndefined();
  expect([c.x, c.y, c.z]).toEqual(at);
});
test("a chosen resident stays in view until death", () => {
  const g = world(),
    c = new Camera(g.w.c),
    d = new Director();
  Object.assign(c, { w: 800, h: 600, z: 10 });
  const i = g.p.hp.findIndex((hp) => hp > 0);
  d.start(g, 0, { x: g.p.x[i], y: g.p.y[i], zoom: 15, name: "x", at: () => (g.p.hp[i] ? { x: g.p.x[i], y: g.p.y[i] } : undefined) });
  for (let now = 0; now < 60000; now += 50) d.update(g, c, 50, now, true);
  expect(Math.abs(c.x - g.p.x[i])).toBeLessThan(1);
  g.p.hp[i] = 0;
  expect(d.update(g, c, 50, 60050, true)?.name).not.toBe("x");
});
test("a thrown map slows down and stops inside the world", () => {
  const c = new Camera({ width: 512, height: 512, seed: 1, template: 0 }),
    k = new Inertia();
  Object.assign(c, { w: 800, h: 600, x: 20, y: 256, z: 4 });
  k.throw(9, 0);
  let steps = 0;
  while (k.moving && steps++ < 1000) k.update(c, 16);
  expect(steps).toBeLessThan(120);
  expect(c.x).toBe(0);
  k.throw(0.05, 0.05);
  expect(k.moving).toBe(false);
});
