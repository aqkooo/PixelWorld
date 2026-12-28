import { expect, test } from "vitest";
import { Game } from "../src/sim/game";
import { restore, save } from "../src/sim/save";
import { dragonLife, hatch, raise } from "../src/sim/monsters";
import { glory, heroOf, rank } from "../src/sim/heroes";
const c = { width: 512, height: 512, seed: 5, template: 4 };
const twin = (g: Game, n: number) => {
  const copy = restore(save(g));
  for (let i = 0; i < n; i++) {
    g.step();
    copy.step();
  }
  expect(save(copy) === save(g)).toBe(true);
};

test("the bitten rise again, and a blessing lays them to rest", () => {
  const g = new Game(c);
  g.found(80, 80, 30);
  g.laws.monsters = false;
  for (let k = 0; k < 12; k++) raise(g, 84 + (k % 3), 80 + (k % 4));
  let peak = 0;
  for (let i = 0; i < 400; i++) {
    g.step();
    peak = Math.max(peak, g.undead.length);
  }
  expect(peak).toBeGreaterThan(12);
  expect(g.towns[0].pop).toBeLessThan(30);
  twin(g, 60);
  g.brush("Благословение", 80, 80, 80);
  expect(g.undead.length).toBe(0);
});

test("a garrison stops a small outbreak and a hero comes out of it", () => {
  // Bites spread by chance, so the seed picks an ordinary outbreak.
  const g = new Game({ ...c, seed: 1 });
  g.found(80, 80, 40);
  g.towns[0].soldiers = 9;
  g.towns[0].houses.push({ x: 82, y: 80, kind: 6, hp: 100, level: 1 });
  for (let k = 0; k < 5; k++) raise(g, 100, 78 + k);
  for (let i = 0; i < 2600; i++) g.step();
  expect(g.undead.length).toBe(0);
  expect(g.towns[0].pop).toBeGreaterThan(25);
  expect(g.heroes.length).toBeGreaterThan(0);
});

test("a dragon hunts, comes home and falls to a strong town", () => {
  const g = new Game(c);
  g.found(80, 80, 30);
  g.found(200, 80, 30, 0);
  g.nations[0].gold = 500;
  for (let v = 0; v < 5; v++) for (let u = 0; u < 5; u++) g.w.write(300 + u, 80 + v, 6);
  expect(hatch(g, 290, 80)).toBe(true);
  const moods = new Set<number>();
  for (let i = 0; i < 1400; i++) {
    g.step();
    moods.add(g.dragons[0]?.mood ?? 0);
    if (i === 300) twin(g, 40);
  }
  expect([...moods].sort()).toEqual([0, 1, 2, 3]);
  expect(g.dragons[0].hoard).toBeGreaterThan(0);
  g.dragons[0].hp = 60;
  g.dragons[0].x = 82;
  g.dragons[0].y = 80;
  g.dragons[0].mood = 2;
  g.dragons[0].goal = 0;
  g.dragons[0].until = g.tick + 90;
  g.towns[0].soldiers = 40;
  for (let i = 0; i < 40; i++) g.step();
  expect(g.dragons.length).toBe(0);
  expect(g.heroes.some((h) => h.fame >= 60)).toBe(true);
  expect(g.history.some((e) => e.type === 11)).toBe(true);
});

test("fame grows by rank and dies with the body", () => {
  const g = new Game(c);
  g.found(80, 80, 12);
  glory(g, 0, g.towns[0], 0);
  const h = g.heroes[0];
  expect(rank(h.fame)[1]).toBe("Боец");
  for (let i = 0; i < 9; i++) glory(g, 0, g.towns[0], 0);
  expect(g.heroes.length).toBe(1);
  expect(rank(h.fame)[1]).toBe("Герой");
  twin(g, 40);
  g.death(h.slot);
  for (let i = 0; i < 8; i++) g.step();
  expect(heroOf(g, h.slot)).toBeUndefined();
  expect(g.history.some((e) => e.msg.startsWith("Ушёл в легенды"))).toBe(true);
});

test("damaged creatures and heroes are refused", () => {
  const g = new Game(c);
  g.found(80, 80, 12);
  hatch(g, 90, 90);
  raise(g, 100, 100);
  glory(g, 0, g.towns[0], 0);
  const break1 = (edit: (d: any) => void) => {
    const d = JSON.parse(save(g));
    edit(d.data);
    expect(() => restore(JSON.stringify(d))).toThrow();
  };
  break1((d) => (d.dragons[0].hp = dragonLife + 1));
  break1((d) => (d.undead[0].x = 9999));
  break1((d) => (d.heroes[0].slot = 77));
  break1((d) => (d.nations[0].race = 7));
});
