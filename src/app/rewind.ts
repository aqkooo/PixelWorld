import type { Game } from "../sim/game";
import { restore, save } from "../sim/save";

type Point = { label: string; tick: number; bytes: Uint8Array };
type PointInfo = { label: string; tick: number; count: number };
export type Cursor = { undo?: PointInfo; redo?: PointInfo };
type Direction = keyof Cursor;
// Timeline points are the same format as disk saves, including the random
// state, damage fronts, migrants, construction and clock. Only edits push
// points. Continuous brush movement belongs to the first pointer press.
export class Rewind {
  private undo: Point[] = [];
  private redo: Point[] = [];
  private encoder = new TextEncoder();
  private decoder = new TextDecoder();
  constructor(
    private maxBytes = 32 * 1024 * 1024,
    private depth = 12,
  ) {}
  get usage() {
    let bytes = 0;
    for (const side of [this.undo, this.redo])
      for (const p of side) bytes += p.bytes.byteLength;
    return bytes;
  }
  private capture(g: Game, label: string) {
    // Bound peak allocation as well as the saved bytes. Do not serialise a
    // giant terraforming stroke just to find out that it won't fit.
    if (g.w.changes.size > 360000) return;
    const bytes = this.encoder.encode(save(g));
    if (bytes.byteLength > this.maxBytes) return;
    return { label, tick: g.tick, bytes };
  }
  clear() {
    this.undo.length = this.redo.length = 0;
  }
  private push(side: Point[], other: Point[], p: Point) {
    let usage = this.usage + p.bytes.byteLength;
    while (usage > this.maxBytes || side.length + other.length >= this.depth) {
      const dropped = other.length ? other.shift() : side.shift();
      if (!dropped) break;
      usage -= dropped.bytes.byteLength;
    }
    side.push(p);
  }
  state(): Cursor {
    const head = (side: Point[]) => {
      const p = side.at(-1);
      if (p) return { label: p.label, tick: p.tick, count: side.length };
    };
    return { undo: head(this.undo), redo: head(this.redo) };
  }
  // Discard a stale future only if the attempted edit actually went through.
  record(g: Game, label: string, apply?: () => boolean) {
    const p = this.capture(g, label);
    if (apply && !apply()) return true;
    this.redo.length = 0;
    if (!p) {
      this.clear();
      return false;
    }
    this.push(this.undo, this.redo, p);
    return true;
  }
  move(g: Game, direction: Direction) {
    const from = this[direction],
      to = direction === "undo" ? this.redo : this.undo;
    const target = from.at(-1);
    if (!target) return;
    const original = this.capture(g, target.label);
    if (!original) throw Error("Мир слишком велик для отмены");
    const next = restore(this.decoder.decode(target.bytes));
    from.pop();
    this.push(to, from, original);
    return next;
  }
}
