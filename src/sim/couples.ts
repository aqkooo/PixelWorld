import type { Game, Town } from "./game";
import { adultAge } from "./entities/people";
import { hash } from "./math/rng";

// Two grown residents of one town share a home, an evening walk and children.
// A partner is stored as a lifelong serial, so a reused slot never inherits
// somebody's marriage. The record of a dead person keeps the last partner.
export const grief = 320; // two years of mourning
const reach = 26,
  crowd = 72;

// The living partner, or -1.
export function partner(g: Game, i: number) {
  const { p } = g;
  if (p.mate[i] < 0) return -1;
  const j = p.slot(p.mate[i]);
  return j >= 0 && p.hp[j] && p.mate[j] === p.serial[i] ? j : -1;
}
export const grieving = (g: Game, i: number) => g.p.mate[i] < 0 && g.p.vow[i] > g.tick;
// Parents, children, brothers and sisters never marry.
export function related(g: Game, i: number, j: number) {
  const { p } = g,
    a = p.serial[i],
    b = p.serial[j],
    mine = [p.parent[i], p.second[i]],
    theirs = [p.parent[j], p.second[j]];
  return mine.includes(b) || theirs.includes(a) || mine.some((s) => s >= 0 && theirs.includes(s));
}
const free = (g: Game, i: number) => {
  const { p } = g;
  return p.hp[i] > 0 && p.mate[i] < 0 && p.vow[i] <= g.tick && p.age[i] >= adultAge + 4 && p.age[i] < 4 * 62 && p.sick[i] !== 2;
};
export function wed(g: Game, i: number, j: number) {
  const { p } = g;
  if (i === j || p.town[i] !== p.town[j] || !free(g, i) || !free(g, j) || related(g, i, j)) return false;
  p.mate[i] = p.serial[j];
  p.mate[j] = p.serial[i];
  p.vow[i] = p.vow[j] = g.tick;
  for (const k of [i, j]) p.mood[k] = Math.min(100, p.mood[k] + 20);
  g.fx(p.x[i], p.y[i], 10);
  const t = g.towns[p.town[i]],
    king = g.nations[t.nation].king;
  // Only the weddings people talk about reach the chronicle.
  if ([i, j].some((k) => k === king || k === t.mayor || p.stars.includes(k)))
    g.log({ x: p.x[i], y: p.y[i] }, 6, "Свадьба · " + p.name(i) + " и " + p.name(j));
  return true;
}
// Twice a year a town looks who is alone. Ages have to be close, and a big
// town celebrates several weddings at once.
export function court(g: Game, t: Town, id: number) {
  const { p } = g,
    alone: number[] = [];
  p.near(t.x, t.y, reach, (i) => {
    if (alone.length < crowd && p.town[i] === id && free(g, i)) alone.push(i);
  });
  let feasts = 1 + Math.floor(t.pop / 30);
  const season = Math.floor(g.turn / 80);
  const order = alone.map((i) => [hash(p.serial[i], season, 51), i]).sort((a, b) => a[0] - b[0]);
  for (const [, i] of order) {
    if (!feasts) return;
    if (!free(g, i)) continue;
    let best = -1,
      cost = 41;
    for (const j of alone) {
      if (j === i || !free(g, j)) continue;
      const gap = Math.abs(p.age[i] - p.age[j]) + (p.race[i] === p.race[j] ? 0 : 16) + (hash(p.serial[i], p.serial[j], 7) % 12);
      if (gap < cost && !related(g, i, j)) {
        cost = gap;
        best = j;
      }
    }
    if (best >= 0 && wed(g, i, best)) feasts--;
  }
}
// The one who stays behind mourns and may find somebody again much later.
export function bereave(g: Game, i: number) {
  const { p } = g,
    j = p.mate[i] < 0 ? -1 : p.slot(p.mate[i]);
  if (j < 0 || p.mate[j] !== p.serial[i]) return;
  p.mate[j] = -1;
  p.vow[j] = g.tick + grief;
  p.mood[j] = Math.max(0, p.mood[j] - 45);
}
// The second parent of a newborn.
export function bond(g: Game, parent: number, child: number) {
  const { p } = g,
    j = partner(g, parent);
  if (j < 0 || p.town[j] !== p.town[parent]) return -1;
  p.second[child] = p.serial[j];
  return j;
}
// Everyone under one roof sleeps behind the same number: the lower serial of
// the couple, and children follow their parents.
export function household(g: Game, i: number) {
  const { p } = g;
  let who = i;
  if (p.age[i] < adultAge)
    for (const s of [p.parent[i], p.second[i]]) {
      const j = s < 0 ? -1 : p.slot(s);
      if (j >= 0 && p.hp[j] && p.town[j] === p.town[i]) {
        who = j;
        break;
      }
    }
  const mate = p.mate[who];
  return mate >= 0 ? Math.min(mate, p.serial[who]) : p.serial[who];
}
// Now and then a couple leaves the work and walks a round through the town.
// It depends on the calendar alone, so a reload changes nothing.
export const walkLength = 64;
export function strolling(g: Game, i: number) {
  const { p } = g;
  if (p.mate[i] < 0 || p.cargo[i]) return -1;
  const pair = Math.min(p.mate[i], p.serial[i]);
  if (hash(pair, Math.floor(g.tick / walkLength), 29) % 18) return -1;
  const j = partner(g, i);
  return j >= 0 && p.town[j] === p.town[i] && j !== g.avatar?.slot ? j : -1;
}
export function stroll(g: Game, t: Town, i: number) {
  const j = strolling(g, i);
  if (j < 0) return false;
  const { p } = g,
    apart = Math.max(Math.abs(p.x[i] - p.x[j]), Math.abs(p.y[i] - p.y[j]));
  let x = p.x[j] + 1,
    y = p.y[j];
  if (p.serial[i] < p.serial[j]) {
    // The elder number leads and waits for the other to catch up.
    const h = hash(p.serial[i], g.tick >> 5, 31);
    x = apart > 3 ? p.x[j] : t.x + (h % 13) - 6;
    y = apart > 3 ? p.y[j] : t.y + ((h >>> 6) % 11) - 5;
  } else if (!g.walk(x, y)) x = p.x[j];
  if (!g.walk(x, y)) return false;
  p.targetX[i] = x;
  p.targetY[i] = y;
  return true;
}
// Every living bond has to be mutual, and nobody is their own ancestor.
export function validCouples(g: Game) {
  const { p } = g;
  for (let i = 0; i < p.count; i++) {
    const own = p.serial[i];
    if (p.mate[i] === own || p.parent[i] === own || p.second[i] === own) return false;
    // A parent always came into the world first.
    if (p.second[i] >= 0 && (p.second[i] > own || p.parent[i] < 0 || p.second[i] === p.parent[i])) return false;
    if (!p.hp[i] || p.mate[i] < 0) continue;
    const j = p.slot(p.mate[i]);
    if (j < 0 || !p.hp[j] || p.mate[j] !== own) return false;
  }
  return true;
}
