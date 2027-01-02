import type { Game, Town } from "./game";
import type { Point } from "./nature";
import { materials } from "./registry/materials";
import { maxPonds, type Pond } from "./ponds";
import { maxTraces, type Trace } from "./decay";
import { maxQuakes, maxRifts, quakeReach, type Quake, type Rift } from "./quake";
import { maxVeins } from "./veins";
import { fullShoal, maxShoals } from "./shoals";
import { maxFrozen, maxIce, maxSnow, maxSnowy } from "./frost";

// Everything the weather and the people leave on the land. Sparse records are
// plain objects with whole keys: those are always walked in rising order, so a
// reloaded world does the same things in the same order.
export type Land = {
  snow: Record<number, number>; // depth by 16 × 16 block
  frost: Record<number, number>; // degree days of frost by the same blocks
  ponds: Pond[];
  veins: Record<number, number>; // what is left of a cell people have dug at
  shoals: Record<number, [number, number]>; // fish by 32 × 32 water, last visit
  traces: Trace[];
  quakes: Quake[];
  rifts: Rift[];
};
export const newLand = (): Land => ({
  snow: {},
  frost: {},
  ponds: [],
  veins: {},
  shoals: {},
  traces: [],
  quakes: [],
  rifts: [],
});
// What a town remembers about its surroundings. Every field is a tick except
// the lode, the place its miners walk to.
export type Ground = { flood?: number; vein?: number; lode?: Point; fish?: number; ice?: number };
export const ground = (t: Town): Ground => (t.ground ??= {});

const whole = Number.isSafeInteger;
// Reads what a save holds. Worlds from before 0.6 have no record at all.
export function validLand(g: Game, a: Land) {
  const { w, tick } = g,
    at = (k: number) => whole(k) && w.inside(k % 10000, Math.floor(k / 10000)),
    here = (q: Point) => !!q && w.inside(q.x, q.y),
    past = (n: number | undefined) => n === undefined || (whole(n) && n >= 0 && n <= tick),
    packed = (n: number) => whole(n) && n >= 0 && n <= 0xffffff && !!materials[n & 255];
  const book = (b: unknown, max: number, ok: (k: number, v: never) => boolean) =>
    !!b && typeof b === "object" && !Array.isArray(b) &&
    Object.keys(b).length <= max &&
    Object.entries(b).every(([k, v]) => ok(+k, v as never));
  const block = (size: number, row: number) => (k: number) => whole(k) && k >= 0 && w.inside((k % row) * size, Math.floor(k / row) * size);
  const field = block(16, 1024);
  return (
    !!a && typeof a === "object" &&
    book(a.snow, maxSnowy, (k, v) => field(k) && Number.isFinite(v) && v > 0 && v <= maxSnow) &&
    book(a.frost, maxFrozen, (k, v) => field(k) && Number.isFinite(v) && v > 0 && v <= maxIce) &&
    book(a.veins, maxVeins, (k, v) => at(k) && whole(v) && v > 0 && v <= 255) &&
    book(a.shoals, maxShoals, (k, v: [number, number]) =>
      block(32, 512)(k) && Array.isArray(v) && v.length === 2 && Number.isFinite(v[0]) && v[0] >= 0 && v[0] <= fullShoal && whole(v[1]) && v[1] >= 0 && v[1] <= tick) &&
    Array.isArray(a.ponds) && a.ponds.length <= maxPonds.count &&
    a.ponds.every((p) =>
      here(p) && whole(p.n) && p.n >= 0 && past(p.dry) && past(p.since) && (p.known === undefined || p.known === true) &&
      Array.isArray(p.cells) && p.cells.length > 0 && p.cells.length <= maxPonds.cells && p.n <= p.cells.length &&
      p.cells.every((c) => Array.isArray(c) && c.length === 2 && at(c[0]) && packed(c[1]))) &&
    Array.isArray(a.traces) && a.traces.length <= maxTraces &&
    a.traces.every((q) => here(q) && (q.kind === 0 || q.kind === 1) && past(q.start)) &&
    Array.isArray(a.quakes) && a.quakes.length <= maxQuakes &&
    a.quakes.every((q) => here(q) && whole(q.r) && q.r > 0 && q.r <= quakeReach && past(q.start)) &&
    Array.isArray(a.rifts) && a.rifts.length <= maxRifts &&
    a.rifts.every((q) =>
      !!q && past(q.start) && whole(q.size) && q.size > 0 && q.size <= 120 && Array.isArray(q.cells) && q.cells.length <= q.size &&
      q.cells.every((c) => Array.isArray(c) && c.length === 2 && at(c[0]) && packed(c[1]))) &&
    g.towns.every(({ ground: m }) =>
      m === undefined || (!!m && typeof m === "object" && past(m.flood) && past(m.vein) && past(m.fish) && past(m.ice) && (m.lode === undefined || here(m.lode)))) &&
    g.trips.every((t) => t.stuck === undefined || (whole(t.stuck) && t.stuck > 0 && t.stuck <= 1000))
  );
}
