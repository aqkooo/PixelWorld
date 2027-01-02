import type { Game, Trip } from "./game";
import { climate, downpour, heat, raining } from "./climate";
import { darkness } from "./solar";
import { snowAt } from "./frost";
import { windAt } from "./wind";
import { navigable } from "./world/navigation";

// How the ground and the sky hold people up, and how far they can see.
type Outlook = { sky: number; degrees: number; noon: boolean };
// The sky over a town follows from the state of the world, so it is looked up
// once per tick and never saved.
const skies = new WeakMap<Game, { tick: number; towns: (Outlook | undefined)[] }>();
export function outlook(g: Game, id: number): Outlook {
  let memo = skies.get(g);
  if (!memo || memo.tick !== g.tick) skies.set(g, (memo = { tick: g.tick, towns: [] }));
  let a = memo.towns[id];
  if (!a) {
    const t = g.towns[id],
      { sky, degrees } = climate(g.w, g.tick, g.laws, g.fronts, t.x, t.y);
    a = memo.towns[id] = { sky, degrees, noon: sky === heat && darkness(g.w.c, g.tick, t.x, t.y) < 0.1 };
  }
  return a;
}
export const deep = 42; // snow from this depth holds a walker up
export const road = (m: number) => m === 16 || m === 17 || m === 24;
// A share out of twelve steps that is lost here.
export function toil(g: Game, x: number, y: number, m: number, sky: number, noon = false) {
  return (
    (m === 22 ? 4 : 0) +
    (!road(m) && snowAt(g, x, y) >= deep ? 3 : 0) +
    (sky === downpour ? 2 : 0) +
    (noon ? 4 : 0)
  );
}
export function slowed(g: Game, i: number, x: number, y: number, m: number) {
  const a = outlook(g, g.p.town[i]),
    lost = toil(g, x, y, m, a.sky, a.noon);
  return lost > 0 && ((g.p.serial[i] + (g.tick >> 2)) * 5) % 12 < lost;
}
// How many cells a caravan, an army or a ship covers now.
export function drag(g: Game, a: Trip, speed: number) {
  if (a.mode === 3) return speed;
  const m = g.w.read(a.x, a.y),
    sky = climate(g.w, g.tick, g.laws, g.fronts, a.x, a.y).sky,
    beat = Math.floor(g.tick / 3) + a.route.length;
  if (navigable(m) && m !== 24) {
    // Sails fill with the wind behind them and flap against it.
    const q = a.route[a.route.length - 1];
    if (!q || speed > 3) return speed;
    const wind = windAt(g.w, g.tick, a.x, a.y, sky),
      push = ((q.x - a.x) * wind.dx + (q.y - a.y) * wind.dy) * wind.power;
    return push > 0.4 ? speed + 1 : push < -0.5 && beat % 3 === 0 ? speed - 1 : speed;
  }
  const lost = toil(g, a.x, a.y, m, sky);
  return Math.max(0, speed - Math.floor((speed * lost) / 12) - +((beat * 5) % 12 < (speed * lost) % 12));
}
// Share of the usual distance somebody sees in this weather.
export function sight(g: Game, x: number, y: number) {
  const { sky } = climate(g.w, g.tick, g.laws, g.fronts, x, y);
  return sky === downpour ? 0.5 : sky === 3 ? 0.8 : raining(sky) ? 0.9 : 1;
}
