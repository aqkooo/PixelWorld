import type { Game } from "./game";
import type { Point } from "./nature";
import { forge } from "./culture";
import { adultAge } from "./entities/people";
import { hash } from "./math/rng";

// Residents who came out of a fight alive. Everything else about them stays an
// ordinary life: they age, work, marry and can be lived as.
export type Hero = {
  id: number;
  slot: number;
  fame: number;
  arms: number; // seed of the weapon and its name
  wins: number;
};
export const maxHeroes = 48;
const weapons = [
  [["Меч", "Sword"], ["Копьё", "Spear"], ["Булава", "Mace"], ["Топор", "Axe"]],
  [["Лук", "Bow"], ["Клинок", "Blade"], ["Глефа", "Glaive"]],
  [["Молот", "Hammer"], ["Секира", "Greataxe"], ["Кирка", "Pick"]],
  [["Тесак", "Cleaver"], ["Дубина", "Club"], ["Секира", "Greataxe"]],
];
const epithets = [
  ["Искра", "Spark"],
  ["Рассвет", "Daybreak"],
  ["Верность", "Loyalty"],
  ["Утёс", "Crag"],
  ["Жало", "Sting"],
  ["Полынь", "Wormwood"],
  ["Тишина", "Silence"],
  ["Медный смех", "Copper Laugh"],
  ["Зимний луч", "Winter Ray"],
  ["Последнее слово", "Last Word"],
  ["Ворон", "Raven"],
  ["Поводырь", "Pathfinder"],
];
export function weapon(arms: number, race: number, lang = 0) {
  const kinds = weapons[race];
  const name = epithets[(arms >>> 5) % epithets.length][lang];
  return kinds[arms % kinds.length][lang] + (lang ? " “" + name + "”" : " «" + name + "»");
}
export const ranks = [
  [0, "Боец", "Fighter"],
  [30, "Защитник", "Defender"],
  [80, "Герой", "Hero"],
  [160, "Легенда", "Legend"],
] as const;
export const rank = (fame: number) => ranks.findLast(([from]) => fame >= from)!;
export const feats = [
  { fame: 14, text: "отстоял" }, // defended a town
  { fame: 18, text: "взял" }, // took one
  { fame: 6, text: "против мёртвых" },
  { fame: 60, text: "драконоборец" },
  { fame: 45, text: "против титана" },
  { fame: 4, text: "охотник" },
] as const;
export function heroOf(g: Game, slot: number) {
  const h = g.heroes.find((h) => h.slot === slot);
  return h && g.p.serial[slot] === h.id ? h : undefined;
}
// Who did it? The player's own body first, then a known hero, then the ablest
// grown resident near the place.
function champion(g: Game, town: number, q: Point) {
  const { p, avatar } = g;
  const close = (i: number, d: number) =>
    Math.abs(p.x[i] - q.x) <= d && Math.abs(p.y[i] - q.y) <= d;
  if (avatar && !avatar.fallen && p.town[avatar.slot] === town && close(avatar.slot, 8))
    return avatar.slot;
  for (const h of g.heroes)
    if (p.hp[h.slot] && p.town[h.slot] === town && close(h.slot, 16)) return h.slot;
  let best = -1,
    top = -1;
  const judge = (i: number, bonus: number) => {
    if (p.town[i] !== town || !p.hp[i] || p.age[i] < adultAge || p.sick[i] === 2) return;
    const score = p.skill[i] + (p.job[i] === 6 ? 45 : 0) + (p.trait[i] === 4 ? 20 : 0) + bonus;
    if (score > top) {
      top = score;
      best = i;
    }
  };
  p.near(q.x, q.y, 14, (i) => judge(i, 60));
  if (best < 0) for (let i = 0; i < p.count; i++) judge(i, 0);
  return best;
}
export function glory(g: Game, town: number, q: Point, feat: number, slot = champion(g, town, q)) {
  if (slot < 0) return;
  const { p } = g,
    t = g.towns[town],
    { fame, text } = feats[feat];
  let h = heroOf(g, slot);
  const before = h ? rank(h.fame)[1] : "";
  if (!h) {
    // Small skirmishes only add to an existing name.
    if (feat === 5) return;
    if (g.heroes.length >= maxHeroes) {
      const least = g.heroes.reduce((a, b) => (a.fame <= b.fame ? a : b));
      g.heroes = g.heroes.filter((a) => a !== least);
    }
    h = { id: p.serial[slot], slot, fame: 0, arms: hash(p.serial[slot], g.tick, 61), wins: 0 };
    g.heroes.push(h);
    p.hp[slot] = 100;
  }
  // The first deeds make a name, later ones only polish it.
  h.fame = Math.min(999, h.fame + Math.ceil((fame * 120) / (120 + h.fame)));
  h.wins++;
  const now = rank(h.fame)[1];
  if (now !== before && h.fame >= 30 && !g.relics.some((r) => r.holder === h!.id))
    forge(g, [1, 0, 2, 3, 4, 2][feat], slot);
  if (now !== before)
    g.log({ x: p.x[slot], y: p.y[slot] }, 11,
      p.name(slot) + " · " + now + " · " + weapon(h.arms, p.race[slot]) + " · " + text +
        (feat < 2 ? " " + t.name : ""));
}
export function champions(g: Game, town: number) {
  let force = 0;
  for (const h of g.heroes)
    if (g.p.hp[h.slot] && g.p.town[h.slot] === town) force += 2 + h.fame / 40;
  return Math.min(12, force);
}
export function heroes(g: Game) {
  if (!g.heroes.length || g.tick % 8) return;
  const { p } = g;
  g.heroes = g.heroes.filter((h) => {
    if (p.serial[h.slot] === h.id && p.hp[h.slot]) return true;
    const at = p.serial[h.slot] === h.id ? { x: p.x[h.slot], y: p.y[h.slot] } : g.towns[0];
    if (h.fame >= 30)
      g.log(at, 11, "Ушёл в легенды · " + p.nameOf(h.id, p.race[h.slot]) + " · " + rank(h.fame)[1]);
    return false;
  });
  for (const h of g.heroes) {
    const i = h.slot,
      x = p.x[i],
      y = p.y[i];
    p.hp[i] = Math.min(100, p.hp[i] + 2);
    if (i === g.avatar?.slot) continue;
    const force = 10 + Math.floor(h.fame / 8);
    let foe: Point | undefined,
      range = 11;
    for (const z of g.undead) {
      const d = Math.max(Math.abs(z.x - x), Math.abs(z.y - y));
      if (d < range) {
        range = d;
        foe = z;
      }
    }
    for (const d of g.dragons)
      if (Math.max(Math.abs(d.x - x), Math.abs(d.y - y)) < 9) {
        foe = d;
        range = 0;
      }
    if (!foe) continue;
    p.targetX[i] = Math.max(0, foe.x);
    p.targetY[i] = Math.max(0, foe.y);
    if (range > 2) continue;
    (foe as Point & { hp: number }).hp -= force;
    g.fx(foe.x, foe.y, 4);
    // A fallen dragon is settled by its own step, together with the hoard.
    if ((foe as Point & { hp: number }).hp <= 0 && !g.dragons.includes(foe as never))
      glory(g, p.town[i], foe, 2, i);
  }
}
export function heroReport(g: Game, slot: number) {
  const h = heroOf(g, slot);
  return h && { fame: h.fame, wins: h.wins, arms: h.arms };
}
export function validHeroes(list: Hero[], serials: number, count: number) {
  return (
    Array.isArray(list) &&
    list.length <= maxHeroes &&
    list.every(
      (h) =>
        !!h &&
        [h.id, h.slot, h.fame, h.arms, h.wins].every(Number.isSafeInteger) &&
        h.id >= 0 &&
        h.id < serials &&
        h.slot >= 0 &&
        h.slot < count &&
        h.fame >= 0 &&
        h.fame <= 999 &&
        h.arms >= 0 &&
        h.wins >= 0,
    )
  );
}
