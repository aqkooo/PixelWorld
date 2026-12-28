import { expect, test } from "vitest";
import { tools } from "../src/sim/registry/tools";
import { enamel } from "../src/ui/enamel";
import { mark } from "../src/ui/controls";

test("each brush, category and map shortcut has its own pixel silhouette", () => {
  const names = new Set([
    ...Object.values(tools).flat(),
    ...Object.keys(tools).map(name => name === "Земля" ? "@Земля" : name),
    "Атлас", "Дипломатия", "Эпохи", "Летопись"
  ]);
  const art = new Set<string>();
  for (const name of names) {
    expect(enamel[name], name).toBeTruthy();
    expect(art.has(enamel[name]), name).toBe(false);
    art.add(enamel[name]);
    for (const layer of enamel[name].split("|")) expect(layer).toMatch(/^[wdnrogcbpv][0-9]/);
  }
});

test("refreshing an unchanged utility mark keeps its existing canvas", () => {
  const button = {firstElementChild: {getAttribute: () => "square"}} as unknown as Element;
  expect(() => mark(button, "square")).not.toThrow();
});
