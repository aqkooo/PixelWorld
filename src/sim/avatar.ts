import type { Game, Town } from "./game";
import { climate } from "./climate";
import type { Point } from "./nature";
import { adultAge } from "./entities/people";
import { heightAt } from "./world/rivers";
import { route } from "./world/path";
import { water } from "./registry/materials";
import { races } from "./registry/races";
import { glory, heroOf, heroReport } from "./heroes";
import { slain } from "./monsters";

// The player can live as any resident. Orders arrive between ticks and are part
// of the world, so a saved game continues in the same body.
export type Avatar = {
  id: number; // lifelong serial number
  slot: number;
  dx: number;
  dy: number;
  path: Point[];
  act: boolean;
  ready: number; // tick of the next possible action
  call: number; // neighbours follow until this tick
  felled: number;
  said?: { tick: number; deed: number };
  fallen?: true;
};
export const deeds = [
  "Рядом дел нет",
  "Ударить",
  "Потушить огонь",
  "Рубить дерево",
  "Добыть камень",
  "Собрать ягоды",
  "Нести домой",
  "Лечить соседа",
  "Перевязать раны",
  "Собрать урожай",
] as const;
export const callTime = 300,
  callPause = 900;
export function enter(g: Game, i: number) {
  g.avatar = {
    id: g.p.serial[i],
    slot: i,
    dx: 0,
    dy: 0,
    path: [],
    act: false,
    ready: 0,
    call: 0,
    felled: 0,
  };
  g.p.safeUntil[i] = 0;
}
export function leave(g: Game) {
  const a = g.avatar;
  if (!a) return;
  const { p } = g,
    t = g.towns[p.town[a.slot]];
  if (p.serial[a.slot] === a.id && t) {
    p.targetX[a.slot] = t.x;
    p.targetY[a.slot] = t.y;
  }
  delete g.avatar;
}
export function steer(g: Game, dx: number, dy: number) {
  const a = g.avatar;
  if (!a) return;
  a.dx = Math.sign(dx);
  a.dy = Math.sign(dy);
  if (dx || dy) a.path = [];
}
export function walkTo(g: Game, x: number, y: number) {
  const a = g.avatar;
  if (!a || a.fallen || !g.w.inside(x, y)) return;
  a.dx = a.dy = 0;
  const from = { x: g.p.x[a.slot], y: g.p.y[a.slot] };
  let best: Point | undefined,
    range = Infinity;
  // A tap on water or a wall means the nearest spot next to it.
  for (let v = y - 3; v <= y + 3; v++)
    for (let u = x - 3; u <= x + 3; u++) {
      const d = (u - x) ** 2 + (v - y) ** 2;
      if (d < range && g.walk(u, v)) {
        best = { x: u, y: v };
        range = d;
      }
    }
  a.path = best ? route(g.w, from, best, false, 9000) : [];
}
const near = (a: Point, x: number, y: number, r: number) =>
  Math.abs(a.x - x) <= r && Math.abs(a.y - y) <= r;
// The closest thing worth hitting.
export function foe(g: Game, x: number, y: number) {
  const dead = g.undead.find((z) => near(z, x, y, 2));
  if (dead) return { dead };
  const dragon = g.dragons.find((d) => near(d, x, y, 5));
  if (dragon) return { dragon };
  const beast = g.animals.find(
    (a) => a.food > 0 && (a.kind === "Волк" || a.kind === "Медведь") && near(a, x, y, 2),
  );
  if (beast) return { beast };
  const nation = g.towns[g.p.town[g.avatar!.slot]].nation;
  const army = g.trips.find(
    (a) =>
      a.kind.includes("Армия") &&
      near(a, x, y, 3) &&
      g.relation(g.towns[a.source].nation, nation) === 3,
  );
  if (army) return { army };
  const titan = g.titans.find((t) => near(t, x, y, 4));
  if (titan) return { titan };
}
function ground(g: Game, x: number, y: number, fit: (m: number) => boolean) {
  for (let r = 0; r <= 2; r++)
    for (let v = y - r; v <= y + r; v++)
      for (let u = x - r; u <= x + r; u++)
        if (Math.max(Math.abs(u - x), Math.abs(v - y)) === r && fit(g.w.read(u, v)))
          return { x: u, y: v };
}
const tree = (m: number) => m === 5,
  ore = (m: number) => m === 12 || m === 13,
  rock = (m: number) => m === 6 || ore(m),
  berries = (m: number) => m === 14,
  flame = (m: number) => m === 9;
function patient(g: Game, x: number, y: number) {
  let found = -1;
  g.p.near(x, y, 2, (j) => {
    if (found < 0 && j !== g.avatar!.slot && (g.p.hp[j] < 70 || g.p.sick[j])) found = j;
  });
  return found;
}
// Fields feed whoever comes to work on them, except in frost.
const ripe = (g: Game, t: Town, x: number, y: number) =>
  t.houses.some((h) => h.kind === 2 && h.hp > 0 && near(h, x, y, 3)) &&
  climate(g.w, g.tick, g.laws, g.fronts, t.x, t.y).degrees >= 0;
// What the action button would do here and now.
export function deedAt(g: Game): number {
  const a = g.avatar;
  if (!a || a.fallen) return 0;
  const { p } = g,
    x = p.x[a.slot],
    y = p.y[a.slot];
  if (foe(g, x, y)) return 1;
  if (ground(g, x, y, flame)) return 2;
  const t = g.towns[p.town[a.slot]];
  if ((p.sick[a.slot] || p.hp[a.slot] < 60) && near(t, x, y, 3)) return 8;
  if (p.cargo[a.slot]) return 6;
  if (patient(g, x, y) >= 0) return 7;
  if (ground(g, x, y, berries)) return 5;
  if (ripe(g, t, x, y)) return 9;
  if (ground(g, x, y, rock)) return 4;
  if (ground(g, x, y, tree)) return 3;
  return 0;
}
function perform(g: Game, a: Avatar) {
  const { p, w, tick } = g,
    i = a.slot,
    x = p.x[i],
    y = p.y[i],
    deed = deedAt(g),
    adult = p.age[i] >= adultAge;
  a.ready = tick + 4;
  a.said = { tick, deed };
  const take = (q: Point | undefined, cargo: number, left: number) => {
    if (!q) return;
    w.write(q.x, q.y, left, heightAt(w, q.x, q.y), undefined, false);
    p.cargo[i] = cargo;
    p.skill[i] = Math.min(100, p.skill[i] + 1);
    g.fx(q.x, q.y, 4);
  };
  if (deed === 1) {
    const target = foe(g, x, y)!;
    const force =
      (adult ? 16 : 6) +
      Math.floor(p.skill[i] / 8) +
      races[p.race[i]].attack * 2 +
      Math.floor((heroOf(g, i)?.fame ?? 0) / 8);
    let at: Point = { x, y };
    if (target.dead) {
      at = target.dead;
      target.dead.hp -= force;
      if (target.dead.hp <= 0) {
        a.felled++;
        g.undead = g.undead.filter((z) => z !== target.dead);
        glory(g, p.town[i], at, 2, i);
      }
    } else if (target.dragon) {
      at = target.dragon;
      target.dragon.hp -= force;
      if (target.dragon.hp <= 0) {
        a.felled++;
        g.dragons = g.dragons.filter((d) => d !== target.dragon);
        slain(g, target.dragon, p.town[i]);
      }
    } else if (target.beast) {
      at = target.beast;
      target.beast.food -= force * 4;
      if (target.beast.food <= 0) {
        a.felled++;
        g.towns[p.town[i]].stock[0] += 6;
        glory(g, p.town[i], at, 5, i);
      }
    } else if (target.army) {
      at = target.army;
      if (--target.army.power <= 0) {
        a.felled++;
        glory(g, p.town[i], at, 0, i);
        g.trips = g.trips.filter((t) => t !== target.army);
      }
      // Soldiers strike back.
      p.hp[i] = Math.max(1, p.hp[i] - 4);
    } else if (target.titan) {
      at = target.titan;
      target.titan.hp -= Math.max(1, Math.round(force / 4));
      if (target.titan.hp <= 0) {
        a.felled++;
        glory(g, p.town[i], at, 4, i);
      }
    }
    g.fx(at.x, at.y, 4);
  } else if (deed === 2) {
    const q = ground(g, x, y, flame)!;
    w.write(q.x, q.y, 10, heightAt(w, q.x, q.y), 190, false);
    g.fx(q.x, q.y, 3);
  } else if (deed === 3) take(ground(g, x, y, tree), 2, 15);
  else if (deed === 4) {
    const q = ground(g, x, y, rock)!,
      m = w.read(q.x, q.y);
    take(q, m === 12 ? 4 : m === 13 ? 5 : 3, 6);
  } else if (deed === 5) take(ground(g, x, y, berries), 1, 15);
  else if (deed === 9) {
    p.cargo[i] = 1;
    p.skill[i] = Math.min(100, p.skill[i] + 1);
    a.ready = tick + 20;
    g.fx(x, y, 4);
  } else if (deed === 7) {
    const j = patient(g, x, y);
    p.hp[j] = Math.min(100, p.hp[j] + 25);
    p.sick[j] = 0;
    g.fx(p.x[j], p.y[j], 3);
  } else if (deed === 8) {
    p.hp[i] = Math.min(100, p.hp[i] + 30);
    p.sick[i] = 0;
    g.fx(x, y, 3);
  } else if (deed === 6) {
    const t = g.towns[p.town[i]];
    walkTo(g, t.x, t.y);
  }
}
export function rally(g: Game) {
  const a = g.avatar;
  if (!a || a.fallen || (a.call && g.tick < a.call + callPause - callTime)) return false;
  a.call = g.tick + callTime;
  g.fx(g.p.x[a.slot], g.p.y[a.slot], 2);
  return true;
}
// Runs before everybody else moves. Answers the slot the crowd must skip.
export function embody(g: Game) {
  const a = g.avatar!,
    { p, tick } = g;
  if (a.fallen) return -1;
  const i = a.slot;
  if (p.serial[i] !== a.id || !p.hp[i]) {
    a.fallen = true;
    a.path = [];
    return -1;
  }
  if (tick % 2 === 0) {
    const x = p.x[i],
      y = p.y[i];
    let q: Point | undefined;
    if (a.dx || a.dy)
      q = [
        { x: x + a.dx, y: y + a.dy },
        { x: x + a.dx, y },
        { x, y: y + a.dy },
      ].find((s) => (s.x !== x || s.y !== y) && g.walk(s.x, s.y));
    else if (a.path.length) {
      q = a.path.pop()!;
      if (!g.walk(q.x, q.y) || Math.abs(q.x - x) > 1 || Math.abs(q.y - y) > 1) {
        a.path = [];
        q = undefined;
      }
    }
    if (q) p.move(i, q.x, q.y);
  }
  const x = p.x[i],
    y = p.y[i],
    t = g.towns[p.town[i]];
  if (p.cargo[i] && near(t, x, y, 2)) {
    const kind = p.cargo[i];
    t.stock[kind - 1] += 8 + (kind <= 2 ? races[p.race[i]].crops : races[p.race[i]].ores);
    p.skill[i] = Math.min(100, p.skill[i] + 2);
    p.cargo[i] = 0;
    g.fx(t.x, t.y, 1);
  }
  if (a.act && tick >= a.ready) {
    a.act = false;
    perform(g, a);
  }
  if (a.call > tick && tick % 8 === 0)
    p.near(x, y, 12, (j) => {
      if (j === i || g.towns[p.town[j]].nation !== t.nation || p.age[j] < adultAge) return;
      p.targetX[j] = x;
      p.targetY[j] = y;
      if (tick % 16 === 0) {
        const d = Math.max(Math.abs(p.x[j] - x), Math.abs(p.y[j] - y));
        if (d > 3) return;
        const enemy = foe(g, p.x[j], p.y[j]);
        if (enemy?.beast) enemy.beast.food -= 40;
        if (enemy?.army && g.r.next() < 0.3 && --enemy.army.power <= 0) g.trips = g.trips.filter((t) => t !== enemy.army);
        if (enemy?.titan) enemy.titan.hp -= 2;
        if (enemy?.dead) enemy.dead.hp -= 12;
        if (enemy?.dragon) enemy.dragon.hp -= 3;
      }
    });
  return i;
}
export function avatarReport(g: Game) {
  const a = g.avatar;
  if (!a) return;
  const { p } = g,
    i = a.slot,
    t = g.towns[p.town[i]];
  return {
    id: a.id,
    name: p.nameOf(a.id, p.race[i]),
    town: t.name,
    race: p.race[i],
    hp: a.fallen ? 0 : p.hp[i],
    hungry: p.hunger[i] > 10,
    sick: p.sick[i],
    cargo: p.cargo[i],
    skill: p.skill[i],
    child: p.age[i] < adultAge,
    ruler: g.nations[t.nation].king === i,
    deed: deedAt(g),
    call: a.call > g.tick ? 2 : g.tick >= a.call + callPause - callTime || !a.call ? 1 : 0,
    felled: a.felled,
    hero: heroReport(g, i),
    fallen: !!a.fallen,
    swim: water(g.w.read(p.x[i], p.y[i])),
  };
}
export type AvatarReport = NonNullable<ReturnType<typeof avatarReport>>;
export function validAvatar(g: Game, a: Avatar, serials: number, count: number) {
  return (
    !!a &&
    [a.id, a.slot, a.dx, a.dy, a.ready, a.call, a.felled].every(Number.isSafeInteger) &&
    a.id >= 0 &&
    a.id < serials &&
    a.slot >= 0 &&
    a.slot < count &&
    Math.abs(a.dx) <= 1 &&
    Math.abs(a.dy) <= 1 &&
    typeof a.act === "boolean" &&
    Array.isArray(a.path) &&
    a.path.length <= 20000 &&
    a.path.every((q) => q && g.w.inside(q.x, q.y))
  );
}
