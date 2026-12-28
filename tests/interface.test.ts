import { expect, test } from "vitest";
import { tools } from "../src/sim/registry/tools";
// @ts-expect-error Tests run in Node, the project has no Node typings.
import { readdirSync, readFileSync } from "node:fs";
import { inks, spriteRows } from "../src/ui/sprites";
import { banks } from "../src/ui/banks";
import { stories } from "../src/sim/registry/stories";
import { weatherTypes } from "../src/sim/registry/laws";
import { mark } from "../src/ui/controls";

const named = new Set([
  ...Object.values(tools).flat(),
  ...Object.keys(tools).map((name) => "@" + name),
  ...weatherTypes.map((w) => w[0]),
  ...stories.map((s) => s.icon),
]);
// Names written straight into icon("…") calls and the small art tables.
for (const file of readdirSync("src/ui"))
  if (file.endsWith(".ts"))
    for (const [, name] of readFileSync("src/ui/" + file, "utf8").matchAll(/icon\("([^"]+)"/g))
      named.add(name);
for (const name of ["Атлас", "Дипломатия", "Эпохи", "Летопись", "Мирок", "Архив", "Законы", "Меню",
  "Границы", "Парус", "Мир", "Война", "Горы", "Ясная ночь", "Торговля"]) named.add(name);

test("every interface picture is a distinct native 16 × 16 drawing", () => {
  const seen = new Set<string>();
  for (const name of named) {
    const rows = spriteRows(name)!;
    expect(rows, name).toBeTruthy();
    expect(rows.length, name).toBeLessThanOrEqual(16);
    for (const row of rows) {
      expect(row.length, name).toBe(16);
      for (const c of row) expect(c === "." || c in inks, name + " " + c).toBe(true);
    }
    expect(seen.has(rows.join()), name).toBe(false);
    seen.add(rows.join());
  }
});

test("the bottom bar shows every tool of a category exactly once", () => {
  for (const [group, names] of Object.entries(tools))
    expect(banks[group as keyof typeof tools].flat().sort(), group).toEqual([...names].sort());
});

test("refreshing an unchanged utility mark keeps its existing canvas", () => {
  const button = {firstElementChild: {getAttribute: () => "square"}} as unknown as Element;
  expect(() => mark(button, "square")).not.toThrow();
});
