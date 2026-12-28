import type { Game, Trip } from "./game";
import { sites } from "./registry/projects";
import { storyById, type StoryState } from "./registry/stories";

// Count arrivals at their destination. A graph edge can disappear or
// change transport mode while two ships on that route are still at sea.
export function delivery(g: Game, a: Trip) {
  const s = g.story;
  if (!s) return;
  if (
    (s.id === "sails" && !a.aid && a.kind === "Флот · Караван") ||
    (s.id === "earth" && !a.aid && a.mode === 3) ||
    (s.id === "flood" && a.aid && a.target === 0)
  ) {
    s.deliveries++;
    trackStory(g);
  }
}
export function status(g: Game, s: StoryState) {
  const towns = g.towns.filter((t) => t.pop);
  const buildings = (kind: number) =>
    towns.reduce(
      (sum, t) =>
        sum + t.houses.filter((h) => h.hp > 0 && h.kind === kind).length,
      0,
    );
  const first = g.towns[0];
  switch (s.id) {
    case "hearths":
      return [
        towns.reduce((n, t) => n + t.pop, 0),
        buildings(2),
        buildings(sites.smokehouse),
      ];
    case "sails":
      return [s.deliveries, towns.length, buildings(sites.press)];
    case "earth":
      return [
        s.deliveries,
        buildings(sites.wind),
        towns.reduce((n, t) => n + (t.economy.ai ? t.pop : 0), 0),
      ];
    case "flood":
      return [
        +!!first?.camp,
        s.deliveries,
        g.surges.length ? 0 : (first?.pop ?? 0),
      ];
  }
}
export function trackStory(g: Game) {
  const s = g.story;
  if (!s || !s.done.includes(-1)) return;
  const story = storyById(s.id)!,
    values = status(g, s);
  for (const [i, goal] of story.goals.entries()) {
    if (s.done[i] !== -1 || values[i] < goal.goal) continue;
    s.done[i] = g.tick;
    const t = g.towns[story.focus];
    g.log(t, 9, story.title[0] + " · " + goal.name[0]);
  }
}
export function storyReport(g: Game) {
  const s = g.story;
  if (!s) return null;
  const story = storyById(s.id)!;
  const id = g.towns[story.focus]?.pop
    ? story.focus
    : g.towns.findIndex((t) => t.pop);
  const t = g.towns[id];
  return {
    id: s.id,
    values: status(g, s),
    done: s.done,
    focus: id,
    place: t?.name,
    elapsed: g.tick - s.start,
  };
}
export type StoryReport = ReturnType<typeof storyReport>;
export function validStory(g: Game, s: StoryState) {
  const story = storyById(s?.id);
  if (!story || !g.towns[story.focus]) return false;
  const { width, height, seed, template, startEra } = g.w.c;
  if (
    width !== story.config.width ||
    height !== story.config.height ||
    seed !== story.config.seed ||
    template !== story.config.template ||
    startEra !== story.config.startEra
  )
    return false;
  return (
    Number.isSafeInteger(s.start) &&
    s.start >= 0 &&
    s.start <= g.tick &&
    Number.isSafeInteger(s.deliveries) &&
    s.deliveries >= 0 &&
    s.deliveries <= g.tick * 65536 &&
    Array.isArray(s.done) &&
    s.done.length === story.goals.length &&
    s.done.every(
      (n) =>
        Number.isSafeInteger(n) && (n === -1 || (n >= s.start && n <= g.tick)),
    )
  );
}
