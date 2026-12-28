import type { Game, Nation, Town } from "./game";
import { hash } from "./math/rng";
import { era } from "./registry/eras";
import { discoveries, ageOf, byDiscovery, researchSteps, type Academy } from "./registry/discoveries";

const empty = (): Academy => ({
  learned: discoveries.map(() => null),
  current: null,
  work: 0,
  auto: false,
});

// New nations inherit knowledge already in use, never an unfinished order
// from the former capital or a shared reference to the same research state.
export function inherit(a?: Academy): Academy | undefined {
  if (a) return { ...empty(), learned: a.learned.slice(), auto: a.auto };
}

export function validAcademy(n: Nation) {
  const a = n.academy;
  if (a === undefined) return true;
  const age = era(n.knowledge);
  if (!a || typeof a.auto !== "boolean" || !Array.isArray(a.learned) ||
      a.learned.length !== discoveries.length ||
      !Number.isSafeInteger(a.work) || a.work < 0 ||
      a.learned.some((id, i) => id !== null && (ageOf(id) !== i || i > age))) return false;
  if (a.current === null) return a.work === 0;
  const i = ageOf(a.current);
  return i >= 0 && i <= age && a.learned[i] !== a.current && a.work < researchSteps(i);
}

// A change is commissioned on pause, then completed by ordinary simulation
// ticks. Replacing an idea leaves its predecessor active until the last step.
export function research(g: Game, nation: number, action: unknown) {
  const n = g.nations[nation];
  if (!n || !Number.isInteger(nation) || !g.towns.some((t) => t.nation === nation && t.pop)) return false;
  const a = n.academy ?? empty();
  if (action === "cancel") {
    if (!a.current) return false;
    a.work = 0;
    a.current = null;
    a.auto = false;
  } else if (typeof action === "boolean") {
    if (a.auto === action) return false;
    a.auto = action;
  } else {
    const idea = byDiscovery(action);
    if (!idea || a.current || ageOf(idea.id) > era(n.knowledge) || a.learned.includes(idea.id)) return false;
    a.current = idea.id;
  }
  n.academy = a;
  return true;
}

// No shared RNG draws. Food shortages, industry and public policy matter
// more than the deterministic culture preference for a balanced country.
function choose(g: Game, t: Town, n: Nation, a: Academy) {
  for (let i = era(n.knowledge); i >= 0; i--) {
    if (a.learned[i]) continue;
    const pair = discoveries[i];
    if (t.stock[0] < 2 * t.pop && [0, 1, 3, 4, 12, 16].includes(i)) return pair[+(i === 0 || i === 12)].id;
    if (n.policy === 1 && [5,6,7,13].includes(i)) return pair[+(i === 7)].id;
    if (n.policy === 2) return pair[+[1,4,6,7,8,10,13,14,16].includes(i)].id;
    if (n.policy === 3 && [8,9,11,15].includes(i)) return pair[+(i >= 11)].id;
    if (n.policy === 4 && [5,7,9,14].includes(i)) return pair[+(i === 5 || i === 9)].id;
    return pair[hash(i, n.culture, g.w.c.seed + t.nation) % 2].id;
  }
  return null;
}

export function study(g: Game, capital: Town) {
  const n = g.nations[capital.nation], a = n.academy;
  if (!a || !g.laws.research || !capital.pop) return;
  if (!a.current && a.auto) a.current = choose(g, capital, n, a);
  if (!a.current) return;
  const i = ageOf(a.current);
  if (++a.work < researchSteps(i)) return;
  a.learned[i] = a.current;
  g.log(capital, 10, n.name + " · " + byDiscovery(a.current)!.name[0]);
  g.fx(capital.x, capital.y, 1);
  a.current = null;
  a.work = 0;
}
