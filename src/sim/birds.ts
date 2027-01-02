import type { Beast } from "./nature";
import type { Game } from "./game";
import { darkness } from "./solar";
import { hash } from "./math/rng";
import { water } from "./registry/materials";

// Birds fly in flocks straight over land and water, then sit down for a while:
// in a tree, on a roof, on a stone or at the edge of the water.
export const perches = ["tree", "roof", "shore"] as const;
// Only some cells of a wood carry a full tree. The picture asks the same rule,
// so a bird never rests in empty air.
export const treeHash = (seed: number, x: number, y: number) => hash(x, y, 19221 + seed);
export const hasTree = (g: Game, x: number, y: number) => {
  const m = g.w.read(x, y);
  return (m === 5 || m === 14) && treeHash(g.w.c.seed, x, y) % 100 <= 31;
};
export function perchAt(g: Game, x: number, y: number): (typeof perches)[number] | undefined {
  if (!g.w.inside(x, y)) return;
  if (hasTree(g, x, y)) return "tree";
  const m = g.w.read(x, y);
  if (m === 9 || m === 11 || water(m)) return;
  const town = g.borders.get((y >> 3) * 2048 + (x >> 3));
  if (town !== undefined && g.towns[town]?.houses.some((b) => b.x === x && b.y === y && b.hp > 0 && b.kind !== 0 && b.kind !== 2)) return "roof";
  if ((m === 3 || m === 22) && (water(g.w.read(x + 1, y)) || water(g.w.read(x - 1, y)) || water(g.w.read(x, y + 1)) || water(g.w.read(x, y - 1)))) return "shore";
}
const near = (ax: number, ay: number, b: { x: number; y: number }, r: number) => Math.abs(b.x - ax) <= r && Math.abs(b.y - ay) <= r;
// What makes a resting bird leave. Returns the place it flees from.
function alarm(g: Game, a: Beast, hunters: Beast[], asleep: boolean) {
  const r = asleep ? 2 : 4;
  for (const b of hunters) if (b.food > 0 && near(a.x, a.y, b, r + 1)) return b;
  for (const h of g.hazards) if (near(a.x, a.y, h, h.r + 10)) return h;
  for (const c of g.cyclones) if (near(a.x, a.y, c, c.r + 10)) return c;
  for (const t of g.titans) if (near(a.x, a.y, t, 14)) return t;
  for (const d of g.dragons) if (near(a.x, a.y, d, 12)) return d;
  for (let j = -2; j <= 2; j += 2)
    for (let i = -2; i <= 2; i += 2) if (g.w.read(a.x + i, a.y + j) === 9) return { x: a.x + i, y: a.y + j };
  // On a roof a bird is used to the people below.
  if (asleep || perchAt(g, a.x, a.y) === "roof") return;
  let who: { x: number; y: number } | undefined;
  g.p.near(a.x, a.y, 2, (i) => (who ??= { x: g.p.x[i], y: g.p.y[i] }));
  return who;
}
function goal(g: Game, a: Beast, from?: { x: number; y: number }) {
  const { w } = g,
    c = w.c,
    seed = hash(g.tick, a.x, a.y);
  let best: { x: number; y: number } | undefined;
  for (let k = 0; k < 14; k++) {
    // Birds do not draw from the common dice, so they never change human fates.
    const h = hash(seed, k, 3),
      angle = ((h & 1023) / 1024) * 6.283,
      d = 9 + ((h >>> 10) % 30),
      x = Math.round(a.x + Math.cos(angle) * d),
      y = Math.round(a.y + Math.sin(angle) * d);
    if (!w.inside(x, y)) continue;
    // Away from the danger, never across it.
    if (from && (x - a.x) * (a.x - from.x) + (y - a.y) * (a.y - from.y) < 0) continue;
    if (perchAt(g, x, y)) return { x, y };
    best ??= { x, y };
  }
  return best ?? { x: Math.max(0, Math.min(c.width - 1, a.x + 12)), y: a.y };
}
// A seat of its own close to where the leader is heading.
function beside(g: Game, to: { x: number; y: number }, n: number, taken: Set<number>) {
  for (let k = 0; k < 24; k++) {
    const h = hash(k, n, to.x * 7 + to.y),
      x = to.x + (h % 9) - 4,
      y = to.y + ((h >>> 8) % 7) - 3;
    if (!taken.has(y * 10000 + x) && perchAt(g, x, y)) return { x, y };
  }
  return to;
}
export const stride = 2;
export function flock(g: Game, hunters: Beast[]) {
  const { tick } = g,
    leaders = new Map<number, Beast>(),
    taken = new Set<number>();
  let n = 0;
  for (const a of g.animals) if (a.kind === "Птица" && a.rest !== undefined) taken.add(a.y * 10000 + a.x);
  for (const a of g.animals) {
    if (a.kind !== "Птица" || a.food <= 0) continue;
    n++;
    const night = darkness(g.w.c, tick, a.x, a.y) > 0.45,
      sitting = a.rest !== undefined;
    if (sitting) {
      const danger = alarm(g, a, hunters, night);
      // The seat can be gone: the tree was felled, the house fell down.
      const lost = !perchAt(g, a.x, a.y);
      if (!danger && !lost && (night || a.rest! > tick)) continue;
      taken.delete(a.y * 10000 + a.x);
      delete a.rest;
      a.to = goal(g, a, danger);
    }
    const cell = (a.y >> 5) * 512 + (a.x >> 5),
      head = leaders.get(cell);
    if (!a.to) a.to = head?.to ? beside(g, head.to, n, taken) : goal(g, a);
    else if (head?.to && head !== a && !near(a.to.x, a.to.y, head.to, 5)) a.to = beside(g, head.to, n, taken);
    if (!head) leaders.set(cell, a);
    const dx = a.to.x - a.x,
      dy = a.to.y - a.y,
      far = Math.max(Math.abs(dx), Math.abs(dy));
    if (far > stride) {
      a.x += Math.round((dx / far) * stride);
      a.y += Math.round((dy / far) * stride);
      continue;
    }
    a.x = a.to.x;
    a.y = a.to.y;
    delete a.to;
    const spot = a.y * 10000 + a.x;
    if (perchAt(g, a.x, a.y) && !taken.has(spot)) {
      a.rest = tick + 50 + (hash(n, tick, 5) % 110);
      a.food = 200;
      taken.add(spot);
    }
  }
}
export function validBeast(g: Game, a: Beast) {
  if (a.rest !== undefined && (!Number.isSafeInteger(a.rest) || a.rest < 0 || a.rest > g.tick + 200 || a.kind !== "Птица")) return false;
  if (a.to !== undefined && (!a.to || !g.w.inside(a.to.x, a.to.y) || a.kind !== "Птица")) return false;
  return true;
}
