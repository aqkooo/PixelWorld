import { test, expect } from "vitest";
import { brushInfo, targets } from "../src/sim/registry/brushes";
import { catalog, searchTools, hints } from "../src/ui/toolNotes";
import { tools } from "../src/sim/registry/tools";
import { Game } from "../src/sim/game";
test("the tool catalogue has a unique entry and a bilingual hint for every brush", () => {
  expect(catalog.length).toBe(new Set(Object.values(tools).flat()).size);
  for (const { name, group } of catalog) {
    expect(
      hints[name]?.every((s) => s.length > 10),
      name,
    ).toBe(true);
    expect(tools[group]).toContain(name);
  }
  const find = (text: string) =>
    searchTools(text, new Set(["Исток"]), (s) => s);
  expect(find("")[0].name).toBe("Исток");
  expect(find("черная   дЫра")[0].name).toBe("Чёрная дыра");
  expect(find("царь бомба")[0].name).toBe("Царь-бомба");
  expect(find("поля пчёл").some((t) => t.name === "Пчёлы")).toBe(true);
  expect(find("камень")[0].name).toBe("Скалы");
  expect(find("люди").some((t) => t.name === "Человек")).toBe(true);
  expect(find("zzqqq")).toHaveLength(0);
});
test("targeting uses the same dimensions and edge clamping as the simulation", () => {
  const g = new Game({ width: 256, height: 256, seed: 10, template: 4 });
  for (const name of [
    "Метеоритный дождь",
    "Чёрная дыра",
    "Спасатели",
    "Ракета",
  ]) {
    const { reach, id } = brushInfo(name, 80);
    g.hazards = [];
    g.brush(name, 254, 0, 80);
    expect(g.hazards.map((h) => ({ x: h.x, y: h.y }))).toEqual(
      targets(256, 256, id, 254, 0, reach),
    );
    expect(g.hazards.every((h) => h.r === reach)).toBe(true);
  }
  g.w.write(128, 125, 1);
  for (const name of ["Цунами", "Наводнение", "Вихрь"]) {
    g.brush(name, 128, 125, 32);
    const { reach, shape } = brushInfo(name, 32);
    expect(shape).toBe(false);
    expect(name === "Вихрь" ? g.cyclones[0].r : g.surges.at(-1)!.r).toBe(reach);
  }
  expect(brushInfo("Исток", 80).reach).toBe(4);
  expect(brushInfo("Поселенцы", 80).reach).toBe(0);
  expect(brushInfo("Птица", 80).r).toBe(0);
  expect(brushInfo("Луг", 12)).toMatchObject({ shape: true, reach: 12 });
});
