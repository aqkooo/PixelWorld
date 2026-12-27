import { Game } from "./game";
import { fields } from "./entities/people";
export function save(g: Game) {
  const { w, p, r, ...data } = g;
  return JSON.stringify({
    version: 1,
    c: w.c,
    random: r.state,
    data: { ...data, borders: [...g.borders] },
    changes: [...w.changes],
    active: [...w.active],
    fires: [...w.fires],
    people: Object.fromEntries(
      fields.map((k) => [k, Array.from(p[k].subarray(0, p.count))]),
    ),
    stars: p.stars,
    names: p.names,
  });
}
export function restore(json: string) {
  const d = JSON.parse(json);
  if (
    d.version !== 1 ||
    !Array.isArray(d.people?.x) ||
    d.people.x.length > 65536 ||
    !Array.isArray(d.changes) ||
    !Array.isArray(d.data?.towns)
  )
    throw Error("Неверный файл");
  const invalid = () => {
    throw Error("Повреждённое сохранение");
  };
  for (const k of [
    "towns",
    "nations",
    "animals",
    "history",
    "effects",
    "trips",
    "borders",
  ])
    if (!Array.isArray(d.data[k])) invalid();
  for (const k of fields)
    if (
      !Array.isArray(d.people[k]) ||
      d.people[k].length !== d.people.x.length ||
      !d.people[k].every(Number.isInteger)
    )
      invalid();
  if (
    !Array.isArray(d.stars) ||
    !d.names ||
    !d.data.ties ||
    !d.data.traffic ||
    !Number.isSafeInteger(d.data.tick) ||
    !Number.isInteger(d.random)
  )
    invalid();
  const g = new Game(d.c),
    p = g.p,
    w = g.w;
  for (const k of [
    "towns",
    "nations",
    "animals",
    "history",
    "effects",
    "trips",
    "ties",
    "traffic",
    "tick",
  ] as const) {
    if (typeof d.data[k] !== typeof g[k]) throw Error(k);
    Object.assign(g, { [k]: d.data[k] });
  }
  g.borders = new Map(d.data.borders);
  g.r.state = d.random;
  for (const [k, v] of d.changes)
    w.write(k % 10000, Math.floor(k / 10000), v & 255, (v >> 8) & 255, v >> 16);
  w.active = new Set(d.active);
  w.fires = new Set(d.fires);
  p.count = d.people.x.length;
  p.names = d.names;
  p.stars = d.stars;
  for (const k of fields) p[k].set(d.people[k]);
  for (let i = 0; i < p.count; i++) {
    if (!g.towns[p.town[i]] || !w.inside(p.x[i], p.y[i])) throw Error("Житель");
    if (p.hp[i]) p.move(i, p.x[i], p.y[i]);
  }
  for (const t of g.towns) {
    if (!g.nations[t.nation] || !Array.isArray(t.houses) || !w.inside(t.x, t.y))
      throw Error("Город");
    w.getOrCreateChunk(t.x >> 8, t.y >> 8).hasEntities = true;
  }
  for (const t of g.towns)
    if (
      !Array.isArray(t.stock) ||
      t.stock.length !== 6 ||
      !t.stock.every(Number.isFinite) ||
      t.houses.some((b) => !w.inside(b.x, b.y))
    )
      invalid();
  for (const a of g.trips)
    if (
      !g.towns[a.source] ||
      !Array.isArray(a.route) ||
      typeof a.kind !== "string" ||
      a.route.some((q) => !w.inside(q.x, q.y))
    )
      invalid();
  for (const a of [...g.effects, ...g.animals, ...g.history])
    if (!w.inside(a.x, a.y)) invalid();
  for (const [, id] of g.borders) if (!g.towns[id]) invalid();
  for (const id of w.fires)
    if (![9, 11].includes(w.read(id % 10000, Math.floor(id / 10000))))
      invalid();
  for (const n of g.nations)
    if (
      typeof n.name !== "string" ||
      typeof n.color !== "string" ||
      !Number.isInteger(n.king)
    )
      invalid();
  return g;
}
