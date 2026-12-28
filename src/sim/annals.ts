import type { Game } from "./game";

// The history of the political map. A frame holds only the 8 × 8 border cells
// that changed hands since the previous one, as [cell, realm + 1, …] pairs.
// Zero clears a cell. Replaying every frame gives today's map.
export type Frame = { tick: number; cells: number[] };
export const maxFrames = 360;
const maxCells = 160000;

export function replay(frames: Frame[], tick = Infinity) {
  const map = new Map<number, number>();
  for (const f of frames) {
    if (f.tick > tick) break;
    apply(map, f);
  }
  return map;
}
export function apply(map: Map<number, number>, f: Frame) {
  for (let i = 0; i < f.cells.length; i += 2)
    if (f.cells[i + 1]) map.set(f.cells[i], f.cells[i + 1]);
    else map.delete(f.cells[i]);
}
// Join neighbours two by two. The beginning of the world is never lost, the
// oldest and the newest years just share the same coarser step.
function thin(frames: Frame[]) {
  const out: Frame[] = frames.slice(0, 1);
  for (let i = 1; i < frames.length; i += 2) {
    const a = frames[i],
      b = frames[i + 1];
    if (!b) {
      out.push(a);
      break;
    }
    const cells = new Map<number, number>();
    for (const f of [a, b])
      for (let j = 0; j < f.cells.length; j += 2)
        cells.set(f.cells[j], f.cells[j + 1]);
    out.push({ tick: b.tick, cells: [...cells].flat() });
  }
  return out;
}
// Today's map is derived from the frames, so it stays out of the save file.
const latest = new WeakMap<Game, Map<number, number>>();
export function chronicle(g: Game) {
  let seen = latest.get(g);
  if (!seen) latest.set(g, (seen = replay(g.annals)));
  const cells: number[] = [];
  const now = new Set<number>();
  for (const [cell, town] of g.borders) {
    const t = g.towns[town];
    if (!t.pop) continue;
    now.add(cell);
    if (seen.get(cell) !== t.nation + 1) cells.push(cell, t.nation + 1);
  }
  for (const cell of seen.keys()) if (!now.has(cell)) cells.push(cell, 0);
  if (!cells.length) return;
  const frame = { tick: g.tick, cells };
  apply(seen, frame);
  g.annals.push(frame);
  let size = 0;
  for (const f of g.annals) size += f.cells.length;
  if (g.annals.length > maxFrames || size > maxCells) g.annals = thin(g.annals);
}
export function validAnnals(frames: Frame[], g: Game) {
  if (!Array.isArray(frames) || frames.length > maxFrames) return false;
  let last = -1;
  for (const f of frames) {
    if (
      !f ||
      !Number.isSafeInteger(f.tick) ||
      f.tick <= last ||
      f.tick > g.tick ||
      !Array.isArray(f.cells) ||
      !f.cells.length ||
      f.cells.length % 2 ||
      f.cells.length > 2 * maxCells
    )
      return false;
    last = f.tick;
    for (let i = 0; i < f.cells.length; i += 2) {
      const cell = f.cells[i],
        realm = f.cells[i + 1];
      if (
        !Number.isInteger(cell) ||
        cell < 0 ||
        cell % 2048 > (g.w.c.width - 1) >> 3 ||
        cell >> 11 > (g.w.c.height - 1) >> 3 ||
        !Number.isInteger(realm) ||
        realm < 0 ||
        realm > g.nations.length
      )
        return false;
    }
  }
  return true;
}
export function annals(g: Game) {
  return {
    tick: g.tick,
    frames: g.annals,
    realms: g.nations.map((n) => ({ name: n.name, color: n.color })),
    events: g.history
      .filter((e) => e.type !== 4 && e.type !== 6)
      .map(({ x, y, tick, type, msg }) => ({ x, y, tick, type, msg })),
  };
}
export type Annals = ReturnType<typeof annals>;
