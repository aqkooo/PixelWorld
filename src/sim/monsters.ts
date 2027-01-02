import type { Game } from "./game";
import type { Point } from "./nature";
import { adultAge } from "./entities/people";
import { has } from "./community";
import { gene } from "./registry/genes";
import { repelled, walled } from "./walls";
import { glory } from "./heroes";
import { hash } from "./math/rng";
import { sites } from "./registry/projects";
import { watchtower } from "./registry/services";
import { materials } from "./registry/materials";

export type Undead = Point & { hp: number; race: number };
export type Dragon = Point & {
  hp: number;
  born: number;
  nest: Point;
  mood: 0 | 1 | 2 | 3; // asleep, on the hunt, over a town, on the way home
  goal: number;
  until: number;
  hoard: number;
};
export const maxUndead = 400,
  maxDragons = 6,
  dragonLife = 500,
  undeadLife = 60;
export const dragonName = (d: Dragon) =>
  ["Угольмар", "Зной", "Ашварр", "Пепелар", "Рдяной", "Сумрень", "Искрогон", "Жаровей"][
    hash(d.born, d.nest.x, d.nest.y) % 8
  ];
const rocky = (m: number) => m === 6 || m === 7 || m === 12 || m === 13;

export function raise(g: Game, x: number, y: number, race = 0) {
  if (g.undead.length < maxUndead && g.walk(x, y))
    g.undead.push({ x, y, hp: undeadLife, race });
}
// A bitten resident who dies gets up again.
export function turn(g: Game, i: number) {
  raise(g, g.p.x[i], g.p.y[i], g.p.race[i]);
  g.fx(g.p.x[i], g.p.y[i], 0);
}
function shamble(g: Game) {
  const { p, tick, r, w } = g,
    forts = walled(g);
  for (let k = tick % 5; k < g.undead.length; k += 5) {
    const z = g.undead[k];
    if (z.hp <= 0) continue;
    const m = w.read(z.x, z.y);
    if (m === 9 || m === 11) z.hp -= 25;
    if (tick % 50 < 5) z.hp--;
    let prey = -1,
      range = Infinity;
    p.near(z.x, z.y, 9, (i) => {
      const d = (p.x[i] - z.x) ** 2 + (p.y[i] - z.y) ** 2;
      if (d < range) {
        range = d;
        prey = i;
      }
      // Whoever is not a warrior runs.
      if (d < 26 && p.job[i] !== 6 && i !== g.avatar?.slot) {
        const u = p.x[i] + Math.sign(p.x[i] - z.x) * 7,
          v = p.y[i] + Math.sign(p.y[i] - z.y) * 7;
        if (g.walk(u, v)) {
          p.targetX[i] = u;
          p.targetY[i] = v;
        }
      }
    });
    if (prey >= 0 && range <= 2) {
      const adult = p.age[prey] >= adultAge;
      z.hp -= adult && (p.job[prey] === 6 || p.gene[prey] & gene.horns) ? 15 : adult ? 6 : 1;
      if (prey !== g.avatar?.slot || r.next() < 0.6) p.sick[prey] = 2;
      if (p.hp[prey] <= 18) g.death(prey);
      else p.hp[prey] -= 18;
      continue;
    }
    let goal: Point | undefined =
      prey >= 0 ? { x: p.x[prey], y: p.y[prey] } : undefined;
    if (!goal) {
      const t = g.towns[g.nearest(z)];
      if (t && Math.abs(t.x - z.x) + Math.abs(t.y - z.y) < 170) goal = t;
    }
    let dx = goal ? Math.sign(goal.x - z.x) : Math.floor(r.next() * 3) - 1,
      dy = goal ? Math.sign(goal.y - z.y) : Math.floor(r.next() * 3) - 1;
    if (r.next() < 0.2) {
      dx = Math.floor(r.next() * 3) - 1;
      dy = Math.floor(r.next() * 3) - 1;
    }
    if (forts.length && repelled(g, forts, z, z.x + dx, z.y + dy)) continue;
    if (g.walk(z.x + dx, z.y + dy)) {
      z.x += dx;
      z.y += dy;
    } else if (g.walk(z.x + dx, z.y)) z.x += dx;
    else if (g.walk(z.x, z.y + dy)) z.y += dy;
  }
  if (tick % 10 === 0)
    for (const [i, t] of g.towns.entries()) {
      if (!t.pop) continue;
      let shots =
        Math.ceil(t.soldiers / 3) + (has(t, watchtower) ? 2 : 0) + (has(t, sites.fortress) ? 2 : 0);
      if (!shots) continue;
      const reach = has(t, watchtower) || has(t, sites.fortress) ? 18 : 13;
      for (const z of g.undead) {
        if (z.hp <= 0 || Math.abs(z.x - t.x) > reach || Math.abs(z.y - t.y) > reach) continue;
        z.hp -= 22;
        g.fx(z.x, z.y, 4);
        if (z.hp <= 0) glory(g, i, z, 2);
        if (!--shots) break;
      }
    }
  g.undead = g.undead.filter((z) => z.hp > 0);
}

export function hatch(g: Game, x: number, y: number) {
  if (g.dragons.length >= maxDragons) return false;
  // Settle on the closest rock, or right here on the plain.
  let nest: Point = { x, y },
    best = Infinity;
  for (let v = y - 44; v <= y + 44; v += 2)
    for (let u = x - 44; u <= x + 44; u += 2) {
      const d = (u - x) ** 2 + (v - y) ** 2;
      if (d < best && g.w.inside(u, v) && rocky(g.w.read(u, v))) {
        best = d;
        nest = { x: u, y: v };
      }
    }
  const d: Dragon = {
    x,
    y,
    hp: dragonLife,
    born: g.tick,
    nest,
    mood: 3,
    goal: -1,
    until: 0,
    hoard: 0,
  };
  g.dragons.push(d);
  g.log(nest, 13, "Дракон свил гнездо · " + dragonName(d));
  return true;
}
function fly(d: Dragon, to: Point) {
  for (let k = 0; k < 2; k++) {
    d.x += Math.sign(to.x - d.x);
    d.y += Math.sign(to.y - d.y);
  }
  return Math.abs(d.x - to.x) + Math.abs(d.y - to.y) <= 2;
}
function soar(g: Game) {
  const { tick, p, w } = g;
  for (const [n, d] of g.dragons.entries()) {
    if (d.hp <= 0) {
      const town = g.nearest(d);
      if (town >= 0) slain(g, d, town);
      continue;
    }
    if (d.mood === 0) {
      if (tick % 10 === 0 && d.hp < dragonLife) d.hp++;
      if (tick < d.until) continue;
      let best = 0;
      d.goal = -1;
      for (const [i, t] of g.towns.entries()) {
        if (!t.pop) continue;
        const far = Math.hypot(t.x - d.x, t.y - d.y);
        const wealth = 400 + g.nations[t.nation].gold / 4 + t.pop * 2 - far;
        if (far < 700 && wealth > best) {
          best = wealth;
          d.goal = i;
        }
      }
      if (d.goal < 0) d.until = tick + 400;
      else {
        d.mood = 1;
        g.log(d, 13, dragonName(d) + " летит к " + g.towns[d.goal].name);
      }
    } else if (tick % 2 === 0) {
      const t = g.towns[d.goal];
      if (d.mood === 1) {
        if (!t?.pop) d.mood = 3;
        else if (fly(d, { x: Math.min(w.c.width - 1, t.x + 7), y: t.y })) {
          d.mood = 2;
          d.until = tick + 90;
        }
      } else if (d.mood === 2) {
        const a = (tick + n * 40) * 0.13;
        const x = Math.round(t.x + Math.cos(a) * 9),
          y = Math.round(t.y + Math.sin(a) * 6);
        fly(d, { x: Math.max(0, Math.min(w.c.width - 1, x)), y: Math.max(0, Math.min(w.c.height - 1, y)) });
        if (tick % 10 === 0 && t.houses.length) {
          const b = t.houses[hash(tick, d.born, n) % t.houses.length];
          b.hp -= 30;
          for (const [u, v] of [[0, 0], [1, 0], [0, 1], [-1, 0]])
            if (materials[w.read(b.x + u, b.y + v)].walk)
              w.write(b.x + u, b.y + v, 9, undefined, undefined, false);
          g.fx(b.x, b.y, 0);
          p.near(b.x, b.y, 2, (i) => {
            if (p.hp[i] <= 22) g.death(i);
            else p.hp[i] -= 22;
          });
          const nation = g.nations[t.nation],
            loot = Math.min(nation.gold, 3);
          nation.gold -= loot;
          d.hoard = Math.min(9999, d.hoard + loot);
        }
        if (tick >= d.until || !t.pop || d.hp < dragonLife * 0.3) d.mood = 3;
      } else if (fly(d, d.nest)) {
        d.x = d.nest.x;
        d.y = d.nest.y;
        d.mood = 0;
        d.goal = -1;
        d.until = tick + 700 + (hash(tick, d.born, 3) % 500);
      }
    }
    if (tick % 12) continue;
    for (const [i, t] of g.towns.entries()) {
      if (!t.pop || Math.abs(t.x - d.x) > 20 || Math.abs(t.y - d.y) > 20) continue;
      const era = g.nations[t.nation].knowledge / 100;
      const blow =
        t.soldiers * 2 +
        (has(t, watchtower) ? 12 : 0) +
        (has(t, sites.fortress) ? 14 : 0) +
        Math.floor(era * 1.5);
      if (!blow) continue;
      d.hp -= blow;
      g.fx(d.x, d.y, 4);
      if (d.hp <= 0) {
        slain(g, d, i);
        break;
      }
    }
  }
  if (g.dragons.some((d) => d.hp <= 0)) g.dragons = g.dragons.filter((d) => d.hp > 0);
}
export function slain(g: Game, d: Dragon, town: number) {
  const t = g.towns[town];
  g.nations[t.nation].gold += d.hoard + 60;
  g.log(d, 13, "Повержен · " + dragonName(d) + " · " + t.name);
  g.fx(d.x, d.y, 2);
  glory(g, town, d, 3);
}
// Lightning and holy light, as thrown by the player.
export function smite(g: Game, x: number, y: number, r: number, force: number, holy = false) {
  const hit = (q: Point) => (q.x - x) ** 2 + (q.y - y) ** 2 <= Math.max(2, r) ** 2;
  if (g.undead.length) {
    for (const z of g.undead) if (hit(z)) z.hp -= holy ? undeadLife : force;
    g.undead = g.undead.filter((z) => z.hp > 0);
  }
  if (holy) return;
  for (const d of g.dragons)
    if ((d.x - x) ** 2 + (d.y - y) ** 2 <= Math.max(5, r) ** 2) {
      d.hp -= force;
      if (d.hp <= 0) {
        g.log(d, 13, "Повержен · " + dragonName(d));
        g.fx(d.x, d.y, 2);
      }
    }
  g.dragons = g.dragons.filter((d) => d.hp > 0);
}
// Once in ten years a grown world may wake something up.
function awaken(g: Game) {
  const { r, w } = g;
  let people = 0;
  for (const t of g.towns) people += t.pop;
  if (people < 160) return;
  if (!g.dragons.length && r.next() < 0.4)
    for (let k = 0; k < 80; k++) {
      const x = Math.floor(r.next() * w.c.width),
        y = Math.floor(r.next() * w.c.height);
      if (!rocky(w.read(x, y))) continue;
      hatch(g, x, y);
      return;
    }
  const ruins = g.towns.filter((t) => !t.pop && g.walk(t.x, t.y));
  if (ruins.length && !g.undead.length && r.next() < 0.25) {
    const t = ruins[Math.floor(r.next() * ruins.length)];
    for (let k = 0; k < 7; k++) raise(g, t.x + (k % 3) - 1, t.y + Math.floor(k / 3) - 1, t.race);
    g.log(t, 13, "Мёртвые поднялись · " + t.name);
  }
}
export function monsters(g: Game) {
  if (g.undead.length) shamble(g);
  if (g.dragons.length) soar(g);
  if (g.laws.monsters && g.tick % 1600 === 0) awaken(g);
}
// A hero or the player can strike after the monsters have had their turn. The
// body then lies there until the next tick, and a world saved meanwhile is fine.
export function validMonsters(g: Game, undead: Undead[], dragons: Dragon[]) {
  const here = (q: Point) => !!q && g.w.inside(q.x, q.y);
  return (
    Array.isArray(undead) &&
    undead.length <= maxUndead &&
    undead.every(
      (z) => here(z) && Number.isInteger(z.hp) && z.hp <= undeadLife && [0, 1, 2, 3].includes(z.race),
    ) &&
    Array.isArray(dragons) &&
    dragons.length <= maxDragons &&
    dragons.every(
      (d) =>
        here(d) &&
        here(d.nest) &&
        [d.hp, d.born, d.mood, d.goal, d.until, d.hoard].every(Number.isSafeInteger) &&
        d.hp <= dragonLife &&
        d.born <= g.tick &&
        d.mood >= 0 &&
        d.mood <= 3 &&
        d.goal >= -1 &&
        d.goal < g.towns.length &&
        d.hoard >= 0,
    )
  );
}
