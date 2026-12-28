import type { Game, Town } from "./game";
import { has } from "./community";
import { era } from "./registry/eras";
import {
  projectStart,
  projects,
  invested,
  materialsNeeded,
  sites,
  type Project,
  type projectReason,
} from "./registry/projects";
import { accessRoad, buildSite } from "./world/settlements";
import { water } from "./registry/materials";

type Reason = keyof typeof projectReason;
const supplied = (t: Town, id: number) =>
  materialsNeeded.every(
    (key, i) => t.stock[key] >= projects[id].cost[i] + (i < 2 ? 10 : 2),
  );
function due(p: Project, i: number) {
  return invested(p.id, p.work + 1, i) - invested(p.id, p.work, i);
}
// Keep only the next instalment for a player's order. A flooded or outdated
// construction site must not lock up supplies needed by the rest of town.
export function reservedStone(g: Game, t: Town) {
  const p = t.project;
  return p &&
    !p.auto &&
    g.walk(p.x, p.y) &&
    era(g.nations[t.nation].knowledge) >= p.id
    ? due(p, 1)
    : 0;
}
export function projectStatus(g: Game, t: Town, p: Project): Reason {
  if (!t.pop) return "noTown";
  if (era(g.nations[t.nation].knowledge) < p.id) return "age";
  if (
    !g.walk(p.x, p.y) ||
    water(g.w.read(p.x, p.y)) ||
    [24, 27].includes(g.w.read(p.x, p.y))
  )
    return "ground";
  if (!t.stock[0]) return "food";
  for (const [i, key] of materialsNeeded.entries())
    if (t.stock[key] < due(p, i))
      return (["timber", "stone", "goods"] as const)[i];
  return "ready";
}
export function order(g: Game, t: Town, id: number, auto = false): Reason {
  if (!t.pop) return "noTown";
  if (t.project) return "busy";
  if (
    !Number.isInteger(id) ||
    !projects[id] ||
    id > era(g.nations[t.nation].knowledge)
  )
    return "age";
  if (has(t, projectStart + id)) return "built";
  const place = buildSite(g, t, projectStart + id);
  if (!place) return "space";
  t.project = { id, x: place.x, y: place.y, work: 0, auto };
  return "ready";
}
export function cancelProject(g: Game, t: Town) {
  const p = t.project;
  if (!p) return;
  for (const [i, k] of materialsNeeded.entries())
    t.stock[k] += invested(p.id, p.work, i);
  delete t.project;
  t.nextProject = g.tick + 320;
}
// At most one autonomous project per four eras. The player can commission
// every unlocked landmark. Automatic orders leave building material in reserve.
function choose(g: Game, t: Town, age: number) {
  if (
    !g.laws.projects ||
    g.turn % 160 ||
    (t.nextProject ?? 0) > g.tick ||
    t.pop < 10 ||
    t.houses.length < 7 ||
    t.stock[0] < t.pop * 2
  )
    return;
  const count = t.houses.filter(
    (b) =>
      b.hp > 0 && b.kind >= projectStart && b.kind < projectStart + projects.length,
  ).length;
  if (count > Math.floor(age / 4)) return;
  // A town that starts on its own begins with the landmark its story asks for.
  const goal = { hearths: sites.smokehouse, sails: sites.press }[g.story?.id as string];
  if (goal !== undefined && goal - projectStart <= age && !g.towns.some((a) => has(a, goal) || a.project?.id === goal - projectStart)) {
    if (supplied(t, goal - projectStart)) order(g, t, goal - projectStart, true);
    return;
  }
  for (let k = age; k >= 0; k--) {
    if (!has(t, projectStart + k) && supplied(t, k)) {
      order(g, t, k, true);
      return;
    }
  }
}
export function construct(g: Game, t: Town, age: number) {
  if (!t.project) choose(g, t, age);
  const p = t.project;
  if (!p) return;
  const status = projectStatus(g, t, p);
  if (status !== "ready") {
    if (p.auto && (status === "ground" || status === "age"))
      cancelProject(g, t);
    return;
  }
  for (const [i, k] of materialsNeeded.entries()) t.stock[k] -= due(p, i);
  if (++p.work < projects[p.id].steps) return;
  const building = {
    x: p.x,
    y: p.y,
    kind: projectStart + p.id,
    level: 1,
    hp: 100,
  };
  t.houses.push(building);
  delete t.project;
  t.nextProject = g.tick + 320;
  accessRoad(g, t, building, age);
  g.fx(p.x, p.y, 1);
  g.log(p, 7, t.name + " · " + projects[p.id].name[0]);
}
export function validProject(g: Game, t: Town) {
  const p = t.project;
  if (
    t.nextProject !== undefined &&
    (!Number.isSafeInteger(t.nextProject) ||
      t.nextProject < 0 ||
      t.nextProject > g.tick + 320)
  )
    return false;
  if (p === undefined) return true;
  return (
    !!p &&
    Number.isInteger(p.id) &&
    !!projects[p.id] &&
    g.w.inside(p.x, p.y) &&
    Math.hypot(p.x - t.x, p.y - t.y) <= 26 &&
    Number.isSafeInteger(p.work) &&
    p.work >= 0 &&
    p.work < projects[p.id].steps &&
    typeof p.auto === "boolean" &&
    !has(t, projectStart + p.id) &&
    !t.houses.some((b) => b.x === p.x && b.y === p.y)
  );
}
export function support(g: Game, t: Town) {
  const e = t.economy;
  if (e.power && has(t, sites.workshop)) {
    let worst;
    for (const b of t.houses)
      if (
        b.hp > 0 &&
        b.hp < 100 &&
        g.walk(b.x, b.y) &&
        (!worst || b.hp < worst.hp)
      )
        worst = b;
    if (worst) {
      worst.hp = Math.min(100, worst.hp + 12);
      e.power--;
    }
  }
  if (e.oil && has(t, sites.airlift) && g.turn % 40 === 0) {
    let left = 4;
    g.p.near(t.x, t.y, 38, (i) => {
      if (!left || g.towns[g.p.town[i]] !== t || g.p.hp[i] >= 80) return;
      g.p.hp[i] = Math.min(100, g.p.hp[i] + 16);
      g.fx(g.p.x[i], g.p.y[i], 1);
      left--;
    });
    if (left < 4) e.oil--;
  }
}
