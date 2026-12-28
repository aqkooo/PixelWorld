import type { Game } from "../sim/game";
import type { Camera } from "../render/camera";

type Point = { x: number; y: number };
export type Scene = Point & {
  // What the caption says: an entry of the chronicle or a plain name.
  event?: { type: number; msg: string };
  name?: string;
  zoom: number;
  // Moving subjects are followed for as long as they last.
  at?: () => Point | undefined;
};
const shortest = 6500,
  longest = 15000;

// Shows the world by itself. It only reads the simulation, so an observed
// world and an unobserved one live through the same history.
export class Director {
  private scene?: Scene;
  private since = 0;
  private shown = new Map<string, number>();
  private pinned = false;
  active = false;

  start(g: Game, now: number, pin?: Scene) {
    this.active = true;
    this.since = now;
    this.shown.clear();
    // Old news is no scene. Only what happens from here on is.
    for (const e of g.history.slice(0, 60)) if (g.tick - e.tick > 40) this.shown.set(key(e), now);
    this.scene = pin;
    this.pinned = !!pin;
  }
  stop() {
    this.active = this.pinned = false;
    this.scene = undefined;
  }
  // Everything worth looking at, the most dramatic first.
  scenes(g: Game): [string, Scene][] {
    const out: [string, Scene][] = [];
    const moving = <T extends Point>(list: T[], one: T) => () => (list.includes(one) ? one : undefined);
    for (const a of g.trips)
      if (a.round || a.siege)
        out.push([
          "battle" + a.target,
          { x: a.x, y: a.y, zoom: 13, name: a.siege ? "Осада" : "Битва", at: () => (g.trips.includes(a) && (a.round || a.siege) ? a : undefined) },
        ]);
    for (const h of g.hazards) if (h.id < 6) out.push(["hazard" + h.start + "/" + h.x, { x: h.x, y: h.y, zoom: 7, name: "Стихия" }]);
    for (const h of [...g.cyclones, ...g.surges]) out.push(["storm" + h.start, { x: h.x, y: h.y, zoom: 6, name: "Стихия" }]);
    g.titans.forEach((t) => out.push(["titan" + t.born + "/" + t.kind, { x: t.x, y: t.y, zoom: 9, name: ["Горнило", "Буревестник", "Камнеглот"][t.kind], at: moving(g.titans, t) }]));
    for (const d of g.dragons) if (d.mood) out.push(["dragon" + d.born, { x: d.x, y: d.y, zoom: 10, name: "Дракон", at: moving(g.dragons, d) }]);
    for (const e of g.history.slice(0, 40))
      if (g.tick - e.tick <= 160 && e.type !== 4 && e.type !== 6) out.push([key(e), { x: e.x, y: e.y, zoom: 10, event: e }]);
    for (const s of g.spirits) out.push(["spirit" + s.until, { x: s.x, y: s.y, zoom: 12, name: "Дух", at: moving(g.spirits, s) }]);
    for (const i of g.p.stars) {
      const serial = g.p.serial[i];
      if (g.p.hp[i]) out.push(["star" + serial, { x: g.p.x[i], y: g.p.y[i], zoom: 15, name: g.p.name(i), at: () => (g.p.hp[i] && g.p.serial[i] === serial ? { x: g.p.x[i], y: g.p.y[i] } : undefined) }]);
    }
    // Quiet days: life in one of the towns.
    const towns = g.towns.filter((t) => t.pop).sort((a, b) => b.pop - a.pop);
    for (const t of towns.slice(0, 24)) out.push(["town" + g.towns.indexOf(t), { x: t.x, y: t.y, zoom: 11, name: t.name }]);
    return out;
  }
  update(g: Game, c: Camera, ms: number, now: number, motion: boolean): Scene | undefined {
    if (!this.active) return;
    const spent = now - this.since;
    const place = this.scene?.at ? this.scene.at() : this.scene;
    if (this.pinned && place) this.since = now;
    else if (!place || spent > longest || (spent > shortest && !this.scene!.at)) {
      this.pinned = false;
      // The least recently shown scene wins, so the camera never returns to a
      // town while another one is still unseen.
      let best: [string, Scene] | undefined,
        age = Infinity;
      for (const entry of this.scenes(g)) {
        const seen = this.shown.get(entry[0]) ?? -1;
        if (seen < age) {
          age = seen;
          best = entry;
        }
      }
      if (best) {
        this.scene = best[1];
        this.shown.set(best[0], now);
        if (this.shown.size > 400) this.shown.delete(this.shown.keys().next().value!);
      }
      this.since = now;
    }
    const s = this.scene;
    if (!s) return;
    const p = s.at?.() ?? s;
    const far = Math.hypot(p.x - c.x, p.y - c.y) * c.z > Math.max(c.w, c.h) * 1.6;
    const zoom = Math.max(c.min, Math.min(s.zoom, Math.max(4, Math.min(c.w, c.h) / 45)));
    if (!motion || far) {
      // A long flight over an empty map tells nothing. Cut to the new place.
      c.x = p.x + 0.5;
      c.y = p.y + 0.5;
      c.z = motion ? Math.max(c.min, zoom * 0.8) : zoom;
    } else {
      const f = 1 - Math.exp(-Math.max(0, ms) / 700);
      c.x += (p.x + 0.5 - c.x) * f;
      c.y += (p.y + 0.5 - c.y) * f;
      c.z += (zoom - c.z) * f * 0.6;
    }
    c.pan(0, 0);
    return s;
  }
}
const key = (e: { tick: number; type: number; x: number; y: number }) => "event" + e.tick + "/" + e.type + "/" + e.x + "/" + e.y;

// The map keeps gliding for a moment after a quick drag and stops softly.
export class Inertia {
  private x = 0;
  private y = 0;
  get moving() {
    return this.x !== 0 || this.y !== 0;
  }
  throw(x: number, y: number) {
    const speed = Math.hypot(x, y);
    if (speed < 0.12) return this.stop();
    const k = Math.min(1, 3 / speed);
    this.x = x * k;
    this.y = y * k;
  }
  stop() {
    this.x = this.y = 0;
  }
  update(c: Camera, ms: number) {
    if (!this.moving) return;
    const t = Math.min(50, ms);
    c.pan(this.x * t, this.y * t);
    const f = Math.exp(-t / 210);
    this.x *= f;
    this.y *= f;
    if (Math.hypot(this.x, this.y) < 0.02) this.stop();
  }
}
