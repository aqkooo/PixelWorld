import { stress, memory } from "../sim/stress";
import { eras, era, facilities, priorities, modes } from "../sim/registry/eras";
import { arms } from "../sim/registry/fleet";
import { Game, dist } from "../sim/game";
import { save, restore } from "../sim/save";
import { samplePixel, key, index, WorldConfig } from "../sim/world/world";
import { materials } from "../sim/registry/materials";
import { biomes } from "../sim/registry/biomes";
import { jobs, traits, cultures, line, buildings } from "../sim/registry/tools";
import { Camera } from "../render/camera";
import {
  WorldRenderer,
  CanvasRenderer,
  terrain,
} from "../render/canvas2dRenderer";
import { GLRenderer } from "../render/webgl2Renderer";
import { sprites } from "../render/spriteBatch";
import { Clock } from "./clock";
let g: Game,
  c: Camera,
  r: WorldRenderer,
  ctx: OffscreenCanvasRenderingContext2D,
  base: OffscreenCanvas;
let bench = false,
  english = false;
let mx = 0,
  my = 0,
  tool = "Инспектор",
  radius = 0,
  square = false,
  layer = 0,
  speed = 1,
  selected = -1,
  person = -1,
  following = false,
  spot: { x: number; y: number } | undefined;
let clock = new Clock(),
  last = 0,
  frames = 0,
  stamp = 0,
  prev = 0,
  revision = 0,
  zoom = 1;
import { powerIndex, radiusFor } from "../sim/registry/disasters";
let backup: string | undefined;
const send = (data: object) => self.postMessage(data);
function reset(config: WorldConfig, existing?: Game) {
  backup = undefined;
  send({ undo: false });
  g = existing ?? new Game(config);
  c = new Camera(g.w.c);
  c.w = base.width;
  c.h = base.height;
  c.fit();
  person = selected = -1;
  spot = undefined;
  following = false;
  clock = new Clock();
  last = 0;
  zoom = 1;
  revision++;
  send({ reset: g.w.c });
}
function inspect() {
  if (!spot) return;
  const { x, y } = spot,
    w = g.w,
    p = g.p,
    a = w.chunks.get(key(x, y)),
    b = samplePixel(w.c, x, y),
    t = g.towns[selected],
    n = t && g.nations[t.nation],
    i = person;
  const lines = [
    materials[w.read(x, y)].name +
      " · " +
      biomes[a?.biome[index(x, y)] ?? b.b].name,
    "X " + x + "   Y " + y + "   ↑ " + (a?.elevation[index(x, y)] ?? b.e),
  ];
  if (t) {
    const house = t.houses.find((h) => dist(h, { x, y }) <= 2);
    if (house)
      lines.push(
        (buildings[house.kind] ??
          facilities[house.kind - 11]?.[+english] ??
          "?") +
          " · ур. " +
          house.level +
          " · " +
          house.hp +
          "%",
      );
    lines.push(
      t.name + " · " + t.pop + " жит.",
      "Еда " + t.stock[0] + " · лес " + t.stock[1] + " · камень " + t.stock[2],
      "Руда " +
        t.stock[3] +
        " · золото " +
        t.stock[4] +
        " · товары " +
        t.stock[5],
      n.name +
        " · " +
        cultures[t.culture] +
        " · " +
        eras[era(n.knowledge)][+english],
      "Правитель " + p.name(n.king) + " · казна " + n.gold,
    );
  }
  if (i >= 0)
    lines.push(
      p.name(i) + " · " + jobs[p.job[i]],
      traits[p.trait[i]] +
        " · ♥ " +
        p.hp[i] +
        " · " +
        Math.floor(p.age[i] / 4) +
        " лет",
    );
  if (i >= 0 && p.parent[i] >= 0)
    lines.push("Родитель · " + p.name(p.parent[i]));
  for (const a of g.trips)
    if (dist(a, spot) < 8)
      lines.push(
        (a.mode ? modes[a.mode][+english] : a.kind) +
          " · сила " +
          a.power +
          (a.weapon !== undefined ? " · " + arms[a.weapon] : ""),
      );
  return {
    lines,
    person: i,
    town: selected,
    star: i >= 0 ? p.stars.includes(i) : n?.star,
    following,
  };
}
function paint(x: number, y: number, old?: { x: number; y: number }) {
  const q = c.screenToWorld(x, y),
    u = Math.floor(q.x),
    v = Math.floor(q.y);
  if (!g.w.inside(u, v)) return;
  if (tool === "Инспектор") {
    spot = { x: u, y: v };
    person = -1;
    following = false;
    let d = Math.max(2, 6 / c.z);
    g.p.near(u, v, Math.ceil(d), (i) => {
      const a = Math.hypot(u - g.p.x[i], v - g.p.y[i]);
      if (a <= d) {
        person = i;
        d = a;
      }
    });
    selected = person >= 0 ? g.p.town[person] : g.nearest(spot);
    if (
      person < 0 &&
      selected >= 0 &&
      dist(spot, g.towns[selected]) > Math.max(25, 22 / c.z)
    )
      selected = -1;
    send({ card: inspect() });
    return;
  }
  if (tool === "Пипетка") {
    send({ pick: materials[g.w.read(u, v)].name });
    return;
  }
  const power = powerIndex(tool);
  if (power >= 0) {
    if (old || !g.w.inside(u, v)) return;
    if (g.hazards.length + (power === 5 ? 9 : 1) > 48) {
      send({ error: "Слишком много событий" });
      return;
    }
    if (power < 6) {
      backup = g.w.changes.size <= 150000 ? save(g) : undefined;
      send({ undo: !!backup });
    }
    g.brush(tool, u, v, radius);
    if (!speed) send({ error: "Включите время" });
    return;
  }
  const a = old ? c.screenToWorld(old.x, old.y) : q;
  if (old && tool === "Поселенцы") {
    let next = 0;
    line(Math.floor(a.x), Math.floor(a.y), u, v, (x, y) => {
      if (++next % Math.max(5, radius) === 0 || (x === u && y === v))
        g.brush(tool, x, y, radius, square);
    });
    return;
  }
  if (!old) {
    g.brush(tool, u, v, radius, square);
    if (tool === "Дождь") g.fx(u, v, 3);
  } else if (
    ![
      "Человек",
      "Война",
      "Мир",
      "Волк",
      "Олень",
      "Стая рыб",
      "Птица",
      "Метеорит",
      "Вулкан",
      "Молния",
      "Вихрь",
      "Разлом",
    ].includes(tool)
  ) {
    let j = 0;
    line(Math.floor(a.x), Math.floor(a.y), u, v, (x, y) => {
      if (
        j++ % Math.max(1, Math.floor(radius * 0.6)) === 0 ||
        (x === u && y === v)
      )
        g.brush(tool, x, y, radius, square);
    });
  }
}
self.onmessage = ({ data: d }) => {
  try {
    switch (d.action) {
      case "init": {
        english = d.english;
        base = d.base;
        ctx = d.overlay.getContext("2d");
        const gl = base.getContext("webgl2", {
          alpha: false,
          antialias: false,
        });
        r = gl
          ? new GLRenderer(gl)
          : new CanvasRenderer(base.getContext("2d")!);
        reset(d.config);
        if (d.stress) {
          bench = true;
          const test = stress();
          reset(test.w.c, test);
        } else if (d.demo) {
          for (const x of [160, 350])
            for (let y = 180; y < 340; y++)
              if (g.walk(x, y) && g.w.read(x, y) === 4) {
                g.found(x, y, 8);
                break;
              }
          for (let i = 0; i < 140; i++) g.step();
        }
        requestAnimationFrame(frame);
        break;
      }
      case "size":
        base.width = ctx.canvas.width = c.w = d.w;
        base.height = ctx.canvas.height = c.h = d.h;
        c.z = Math.max(c.z, c.min);
        break;
      case "reset":
        reset(d.config);
        break;
      case "cursor":
        mx = d.x;
        my = d.y;
        break;
      case "pan":
        following = false;
        c.pan(d.x, d.y);
        break;
      case "zoom":
        mx = d.x;
        my = d.y;
        zoom *= d.f;
        break;
      case "fit":
        following = false;
        zoom = 1;
        c.fit();
        break;
      case "set":
        speed = d.speed;
        tool = d.tool;
        layer = d.layer;
        radius = d.radius;
        square = d.square;
        break;
      case "paint":
        paint(d.x, d.y, d.old);
        break;
      case "tax": {
        const n = g.nations[d.nation];
        if (n && [0, 1, 2].includes(d.tax)) n.tax = d.tax;
        break;
      }
      case "policy": {
        const n = g.nations[d.nation];
        if (n && Number.isInteger(d.policy) && priorities[d.policy])
          n.policy = d.policy;
        break;
      }
      case "history":
        send({ history: g.history });
        break;
      case "jump":
        following = false;
        c.x = d.x;
        c.y = d.y;
        c.z = 7;
        break;
      case "close":
        spot = undefined;
        following = false;
        break;
      case "follow":
        following = !following;
        break;
      case "rename":
      case "star": {
        const n = g.nations[g.towns[selected]?.nation],
          p = g.p;
        if (person >= 0) {
          if (d.action === "rename") p.names[person] = d.name;
          else
            p.stars = p.stars.includes(person)
              ? p.stars.filter((i) => i !== person)
              : [...p.stars, person];
        } else if (n) {
          if (d.action === "rename") n.name = d.name;
          else n.star = !n.star;
        }
        send({ card: inspect() });
        break;
      }
      case "undo":
        if (backup) {
          const next = restore(backup),
            camera = c;
          reset(next.w.c, next);
          c = camera;
        }
        break;
      case "save":
        send({ save: save(g), slot: d.slot });
        break;
      case "load": {
        const next = restore(d.json);
        reset(next.w.c, next);
        break;
      }
    }
  } catch (e) {
    send({ error: String(e) });
  }
};
function frame(now: number) {
  const ms = last ? now - last : 0;
  last = now;
  const steps = clock.advance(ms, speed);
  for (let i = 0; i < steps; i++) g.step();
  if (following) {
    const a =
      person >= 0 ? { x: g.p.x[person], y: g.p.y[person] } : g.towns[selected];
    if (a) {
      spot = { x: a.x, y: a.y };
      c.x = a.x;
      c.y = a.y;
      c.z = Math.max(c.z, 7);
    }
  }
  if (zoom !== 1) {
    const f = Math.abs(zoom - 1) < 0.01 ? zoom : zoom ** 0.32;
    c.zoom(mx, my, f);
    zoom /= f;
  }
  terrain(r, g.w, c, now, layer);
  sprites(
    ctx,
    g,
    c,
    layer,
    mx,
    my,
    tool === "Инспектор" || tool === "Рука"
      ? 0
      : radiusFor(powerIndex(tool), radius),
    square && powerIndex(tool) < 0,
    selected,
    english,
  );
  frames++;
  if (now - stamp > 500) {
    const a = c.screenToWorld(mx, my),
      x = Math.floor(a.x),
      y = Math.floor(a.y),
      w = g.w;
    const biome = w.inside(x, y)
      ? biomes[
          w.chunks.get(key(x, y))?.biome[index(x, y)] ??
            samplePixel(w.c, x, y).b
        ].name
      : "";
    const center = w.read(Math.floor(c.x), Math.floor(c.y));
    send({
      bench: bench
        ? {
            bytes: memory(g),
            fps: Math.round((frames * 1000) / (now - stamp)),
            tick: g.tick,
            armies: g.trips.filter((a) => a.kind.includes("Армия")).length,
            fire: g.w.fires.size,
          }
        : null,
      status: true,
      tick: g.tick,
      pop: g.towns.reduce((s, t) => s + t.pop, 0),
      nations: new Set(g.towns.filter((t) => t.pop).map((t) => t.nation)).size,
      x,
      y,
      biome,
      fps: Math.round((frames * 1000) / (now - stamp)),
      scale: c.z,
      center,
      fire: g.w.fires.size > 0,
      battle: g.trips.some((a) => a.round),
      card: inspect(),
      selected: g.towns[selected]?.nation,
      realms: g.nations
        .map((n, id) => {
          const towns = g.towns.filter((t) => t.pop && t.nation === id);
          if (!towns.length) return null;
          const t = towns[0];
          return {
            id,
            name: n.name,
            policy: n.policy,
            tax: n.tax,
            x: t.x,
            y: t.y,
            knowledge: n.knowledge,
            satellite: n.satellite,
            gold: n.gold,
            count: towns.length,
            e: t.economy,
            buildings: t.houses
              .filter((h) => h.kind >= 11)
              .map((h) => h.kind - 11),
          };
        })
        .filter(Boolean),
      event: g.history[0],
      revision,
      changed: prev !== g.history[0]?.tick,
    });
    prev = g.history[0]?.tick;
    stamp = now;
    frames = 0;
  }
  requestAnimationFrame(frame);
}
