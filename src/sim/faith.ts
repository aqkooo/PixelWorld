import type { Game, Nation, Town } from "./game";
import { has } from "./community";
import { accord } from "./culture";
import { hash } from "./math/rng";
import { creeds, omens, temple, wishes } from "./registry/faith";
import { reservedStone } from "./projects";
import { accessRoad, buildSite } from "./world/settlements";

export type Prayer = { wish: number; until: number };
export const patience = 600;
export const faithOf = (n: Nation) => n.faith ?? 50;
export const fearOf = (n: Nation) => n.fear ?? 0;
export const creedOf = (g: Game, id: number) =>
  g.nations[id].creed ?? hash(id, 71, g.w.c.seed) % creeds.length;
const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));

function sway(g: Game, id: number, love: number, fear: number) {
  const n = g.nations[id],
    before = faithOf(n);
  n.faith = clamp(before + love);
  n.fear = clamp(fearOf(n) + fear);
  const capital = g.towns.find((t) => t.pop && t.nation === id);
  if (!capital) return;
  if (before < 75 && n.faith >= 75)
    g.log(capital, 12, "Уверовали · " + n.name + " · " + creeds[creedOf(g, id)][0]);
  if (before > 15 && n.faith <= 15) g.log(capital, 12, "Отвернулись от веры · " + n.name);
}
// Called for every stroke of the player's brush.
export function witness(g: Game, tool: string, x: number, y: number, r: number) {
  const omen = omens[tool];
  if (!omen) return;
  const seen = new Set<number>();
  for (const t of g.towns) {
    if (!t.pop) continue;
    const d = Math.max(Math.abs(t.x - x), Math.abs(t.y - y));
    if (d > r + 34) continue;
    const n = g.nations[t.nation];
    if (t.prayer && wishes[t.prayer.wish].by.some((k) => k === tool)) {
      g.log(t, 12, "Молитва услышана · " + t.name);
      g.fx(t.x, t.y, 2);
      t.loyalty = Math.min(100, t.loyalty + 15);
      delete t.prayer;
      sway(g, t.nation, 20, 0);
    }
    if (seen.has(t.nation) || (n.omen !== undefined && g.tick - n.omen < 20)) continue;
    seen.add(t.nation);
    n.omen = g.tick;
    // Far away it is a rumour. Orcs respect whoever can break things.
    const near = d <= r + 14 ? 1 : 0.5,
      love = n.race === 3 && omen[0] < 0 ? omen[0] / 3 : omen[0];
    sway(g, t.nation, love * near, omen[1] * near);
  }
}
function need(g: Game, t: Town, i: number): number {
  if (g.dragons.some((d) => d.goal === i && d.mood > 0 && d.mood < 3)) return 3;
  if (g.titans.some((a) => Math.abs(a.x - t.x) < 40 && Math.abs(a.y - t.y) < 40)) return 4;
  if (g.undead.some((z) => Math.abs(z.x - t.x) < 24 && Math.abs(z.y - t.y) < 24)) return 2;
  let ill = 0;
  g.p.near(t.x, t.y, 14, (j) => {
    if (g.p.sick[j] && g.p.town[j] === i) ill++;
  });
  if (ill >= Math.max(3, t.pop / 8)) return 1;
  if (t.stock[0] < t.pop) return 0;
  if (g.trips.some((a) => a.target === i && a.round && a.kind.includes("Армия"))) return 5;
  return -1;
}
// Part of a town's own bookkeeping, so it follows the town's calendar.
export function worship(g: Game, t: Town, i: number, level: number) {
  const n = g.nations[t.nation],
    s = t.stock,
    faith = faithOf(n);
  if (t.prayer && g.tick >= t.prayer.until) {
    delete t.prayer;
    sway(g, t.nation, -5, 0);
  }
  if (g.turn % 100) return;
  const blessed = has(t, temple);
  if (blessed) {
    if (faith >= 60) t.loyalty = Math.min(100, t.loyalty + 2);
    if (faith <= 15) for (const b of t.houses) if (b.kind === temple) b.hp -= 25;
    if (!t.prayer) {
      const wish = need(g, t, i);
      if (wish >= 0) {
        t.prayer = { wish, until: g.tick + patience };
        g.log(t, 12, t.name + " молится · " + wishes[wish].name[0]);
      }
    }
  } else if (
    g.laws.projects &&
    faith >= 45 &&
    level >= 1 &&
    t.pop >= 14 &&
    t.houses.length >= 6 &&
    s[1] >= 9 &&
    s[2] >= 6 + reservedStone(g, t)
  ) {
    const site = buildSite(g, t, temple);
    if (site) {
      t.houses.push({ ...site, kind: temple, level: 1, hp: 100 });
      accessRoad(g, t, site, level);
      s[1] -= 6;
      s[2] -= 5;
      g.log(site, 12, "Храм · " + t.name + " · " + creeds[creedOf(g, t.nation)][0]);
    }
  }
  // Without signs from above faith settles: temples keep it, science cools it.
  if (g.towns.find((a) => a.pop && a.nation === t.nation) === t) {
    const rest = (blessed ? 66 : 42) - level * 1.5;
    if (Math.abs(faith - rest) >= 1) n.faith = clamp(faith + Math.sign(rest - faith));
    if (n.fear) n.fear--;
    if (!n.fear) delete n.fear;
  }
}
// Traders carry stories. A people that barely believes takes up a fervent creed.
export function preach(g: Game, from: number, to: number) {
  const a = g.nations[from],
    b = g.nations[to];
  if (from === to || faithOf(a) < faithOf(b) + 30 || creedOf(g, from) === creedOf(g, to)) return;
  b.creed = creedOf(g, from);
  b.faith = clamp(faithOf(b) + 12);
  const t = g.towns.find((t) => t.pop && t.nation === to);
  if (t) g.log(t, 12, b.name + " принимает веру · " + creeds[b.creed][0]);
}
// Shared faith brings realms together, and so does shared dread.
export function kinship(g: Game, a: number, b: number) {
  const m = g.nations[a],
    n = g.nations[b],
    fervour = Math.min(faithOf(m), faithOf(n)),
    seat = (id: number) => g.towns.find((t) => t.pop && t.nation === id);
  return (
    (fervour >= 60 ? (creedOf(g, a) === creedOf(g, b) ? 0.14 : -0.05) : 0) +
    Math.min(fearOf(m), fearOf(n)) / 400 +
    // People who understand each other quarrel less.
    (seat(a) && seat(b) ? accord(g, seat(a)!, seat(b)!) * 0.05 : 0)
  );
}
export function validFaith(g: Game) {
  const level = (v: unknown) => v === undefined || (Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 100);
  return (
    g.nations.every(
      (n) =>
        level(n.faith) &&
        level(n.fear) &&
        (n.creed === undefined || !!creeds[n.creed]) &&
        (n.omen === undefined || (Number.isSafeInteger(n.omen) && n.omen >= 0)),
    ) &&
    g.towns.every(
      (t) =>
        t.prayer === undefined ||
        (!!t.prayer && !!wishes[t.prayer.wish] && Number.isSafeInteger(t.prayer.until)),
    )
  );
}
