import { expect, test } from "vitest";
import { Game } from "../src/sim/game";
import { restore, save } from "../src/sim/save";
import { blessing, curse, marked, relocate } from "../src/sim/lineage";
import { clanName, gene, genes } from "../src/sim/registry/genes";
const c = { width: 512, height: 512, seed: 5, template: 4 };
const run = (g: Game, n: number) => { for (let i = 0; i < n; i++) g.step(); };
const living = (g: Game) => Array.from({ length: g.p.count }, (_, i) => i).filter((i) => g.p.hp[i]);

test("selected traits spread with generations and form a subspecies", () => {
  const g = new Game(c);
  g.found(80, 80, 30);
  g.towns[0].breed = 1;
  g.laws.expansion = false;
  const born = g.p.count;
  run(g, 3000);
  const young = living(g).filter((i) => g.p.serial[i] >= born);
  expect(young.length).toBeGreaterThan(20);
  expect(young.filter((i) => g.p.gene[i] & gene.swift).length / young.length).toBeGreaterThan(0.25);
  g.towns[0].stock[0] = 5000;
  run(g, 5000);
  expect(g.towns[0].strain).toBe(1);
  expect(g.history.some((h) => h.msg.startsWith("Новый подвид"))).toBe(true);
  const copy = restore(save(g));
  run(g, 300);
  run(copy, 300);
  expect(save(copy) === save(g)).toBe(true);
});
test("children keep the clan of their parent", () => {
  const g = new Game(c);
  g.found(80, 80, 40);
  run(g, 4000);
  expect(g.clans.length).toBeGreaterThan(0);
  const clan = g.clans[0];
  expect(living(g).filter((i) => g.p.clan[i] === clan.id + 1).length).toBeGreaterThan(1);
  for (const i of living(g))
    if (g.p.parent[i] >= 0) {
      const parent = g.p.serial.subarray(0, g.p.count).indexOf(g.p.parent[i]);
      if (parent >= 0) expect(g.p.clan[i]).toBe(g.p.clan[parent]);
    }
  expect(clanName(clan.id)).toMatch(/ /);
});
test("nobody mutates when the law is off", () => {
  const g = new Game(c);
  g.found(80, 80, 40);
  g.laws.mutations = false;
  run(g, 3000);
  expect(living(g).every((i) => g.p.gene[i] === 0)).toBe(true);
});
test("a curse and a blessing cancel each other and wear off", () => {
  const g = new Game(c);
  g.found(80, 80, 20);
  g.brush("Проклятие", 80, 80, 12);
  expect(marked(g, 0)).toBe(curse);
  g.brush("Благословение", 80, 80, 12);
  expect(marked(g, 0)).toBe(blessing);
  run(g, 961);
  expect(living(g).filter((i) => i < 20).every((i) => !marked(g, i))).toBe(true);
});
test("relocation moves people without copying or losing them", () => {
  const g = new Game(c);
  g.found(80, 80, 30);
  const folk = living(g).slice(0, 12);
  expect(folk).toContain(g.towns[0].mayor);
  relocate(g, folk, 200, 80);
  expect(living(g).length).toBe(30);
  expect(g.towns.map((t) => t.pop)).toEqual([18, 12]);
  expect(g.towns[1].nation).toBe(g.towns[0].nation);
  expect(folk.every((i) => g.p.town[i] === 1 && Math.abs(g.p.x[i] - 200) < 9)).toBe(true);
  expect(g.p.town[g.towns[0].mayor]).toBe(0);
  restore(save(g));
  relocate(g, living(g).filter((i) => g.p.town[i] === 1), 84, 80);
  expect(g.towns.map((t) => t.pop)).toEqual([30, 0]);
  const count = g.p.count;
  relocate(g, folk, 0, 0);
  expect(g.p.count).toBe(count);
  run(restore(save(g)), 50);
});
test("every trait has names and notes in both languages", () => {
  for (const a of genes) for (const s of [a.name, a.people, a.note]) expect(s[0] && s[1]).toBeTruthy();
});
