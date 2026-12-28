import { test, expect } from "vitest";
import { Game } from "../src/sim/game";
import { beginStory, demo, populate } from "../src/sim/scenarios";
import { restore, save } from "../src/sim/save";
import { measure } from "../src/sim/almanac";
import { stress } from "../src/sim/stress";
import { powers } from "../src/sim/registry/disasters";

// A reproducible end-to-end simulation with no wall clock or renderer input.
// Use a compact diff: a failed comparison must not print megabytes of terrain.
function exact(g: Game, other: Game) {
  const a = save(g),
    b = save(other);
  if (a === b) return;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const at = Math.max(i - 64, 0);
  throw Error(
    "replay diverged at tick " +
      g.tick +
      ", offset " +
      i +
      "\n" +
      a.slice(at, i + 90) +
      "\n" +
      b.slice(at, i + 90),
  );
}
function check(g: Game) {
  const counts = new Uint32Array(g.towns.length);
  const p = g.p;
  let alive = 0;
  for (let i = 0; i < p.count; i++) {
    if (!p.hp[i]) continue;
    alive++;
    counts[p.town[i]]++;
    if (
      !g.w.inside(p.x[i], p.y[i]) ||
      !p.grid.get((p.y[i] >> 4) * 1024 + (p.x[i] >> 4))?.has(i)
    )
      throw Error("resident outside grid at " + g.tick);
  }
  expect([...p.grid.values()].reduce((a, s) => a + s.size, 0)).toBe(alive);
  expect(g.towns.map((t) => t.pop)).toEqual([...counts]);
  for (const [id, t] of g.towns.entries()) {
    if (!t.pop) continue;
    const k = g.nations[t.nation].king;
    if (
      !p.hp[t.mayor] ||
      p.town[t.mayor] !== id ||
      !p.hp[k] ||
      g.towns[p.town[k]].nation !== t.nation
    )
      throw Error("leader mismatch at " + g.tick + " for " + id);
    if (t.stock.some((n) => !Number.isSafeInteger(n) || n < 0))
      throw Error("stock at " + g.tick + " for " + id);
  }
  expect(g.history.length).toBeLessThanOrEqual(500);
  expect(g.trips.every((a) => a.route.every((p) => g.w.inside(p.x, p.y)))).toBe(
    true,
  );
  expect(g.series.length).toBeLessThanOrEqual(120);
}
async function replay(g: Game, end: number, interval: number) {
  const start = g.tick;
  let peak = 0,
    checks = 0;
  while (g.tick < end) {
    const until = Math.min(end, g.tick + interval);
    while (g.tick < until - 120) g.step();
    check(g);
    const other = restore(save(g));
    exact(g, other);
    while (g.tick < until) {
      g.step();
      other.step();
    }
    exact(g, other);
    check(g);
    checks++;
    // Let Vitest flush progress without changing game ticks or RNG.
    await new Promise<void>(resolve => setTimeout(resolve, 0));
    peak = Math.max(peak, measure(g).people);
  }
  console.log(
    JSON.stringify({
      steps: g.tick - start,
      checks,
      peakSample: peak,
      final: measure(g),
      birthSerial: g.p.nextSerial,
      edits: g.w.changes.size,
      chunks: g.w.chunks.size,
    }),
  );
}
test("Bastion: three waves followed by a century of recovery", async () => {
  const g = beginStory("bastion");
  for(let i=0;i<720;i++){
    if(i%20===0) for(const t of g.titans) g.brush("Ледяная печать",t.x,t.y,1);
    g.step();
  }
  expect(g.story?.done).not.toContain(-1);
  {
    const other = restore(save(g));
    exact(g,other);
  }
  await replay(g,16000,2000);
  expect(g.towns[0].pop).toBeGreaterThan(0);
});
test("Spark of mind: from camp to AI with reloads", async () => {
  const g = beginStory("spark");
  await replay(g, 16000, 1600);
  console.log("milestones", g.story?.done);
  expect(g.story?.done).not.toContain(-1);
});
test("250 years in the five-town river valley", async () => {
  const g = new Game({ width: 512, height: 512, template: 7, seed: 192 });
  demo(g);
  await replay(g, g.tick + 40000, 4000);
  expect(measure(g).people).toBeGreaterThan(0);
});
test("100 years on Earth with industry and natural disasters", async () => {
  const g = new Game({
    width: 1440,
    height: 720,
    template: 6,
    seed: 192,
    startEra: 16,
  });
  populate(g, 24, true);
  expect(g.towns.length).toBe(24);
  for (let i = 0; i < 6; i++) {
    const t = g.towns[i];
    for (let j = 0; j < 310; j++) g.step();
    g.brush(powers[i].name, t.x + 8, t.y, 3);
    g.brush("Спасатели", t.x - 4, t.y, 8);
    g.brush("Эвакуация", t.x + 4, t.y, 8);
    const other = restore(save(g));
    for (let j = 0; j < 100; j++) {
      g.step();
      other.step();
    }
    exact(g, other);
    check(g);
  }
  const c = g.towns.find((t) => t.pop)!;
  g.brush("Вихрь", c.x, c.y, 3);
  g.brush("Наводнение", c.x, c.y, 8);
  await replay(g, 16000, 2000);
  expect(measure(g).modern).toBeGreaterThan(0);
});
test("20,000 residents, 50 states, fires and a Titan-sized map", async () => {
  const g = stress();
  expect(measure(g).people).toBe(20000);
  await replay(g, g.tick + 1600, 400);
  expect(g.w.chunks.size).toBeLessThan(400);
});
