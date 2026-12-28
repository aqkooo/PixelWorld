import { settlers } from "../sim/registry/races";
import { Director, Inertia, type Scene } from "./director";
import { SiegeCamera } from "../render/siegeCamera";
import { research } from "../sim/discoveries";
import {
  nearestWater,
  maxSurges,
  maxCyclones,
  floodwater,
} from "../sim/waterCycle";
import { pixels } from "../render/surface";
import { ChunkStore } from "../sim/world/world";
import { habitat } from "../sim/wildlife";
import { beginStep, lifted } from "../render/life";
import { relocate } from "../sim/lineage";
import { ages } from "../sim/registry/ages";
import { maxAnomalies, maxSpirits, turnAge } from "../sim/wonders";
import { genes } from "../sim/registry/genes";
import { defaultView, observe } from "../render/atmosphere";
import { darkness, solarTime } from "../sim/solar";
import { townAt } from "../render/labels";
import { accessible, hue, setAccessible } from "../render/heraldry";
import { emblems, paints } from "../sim/registry/heraldry";
import { inspectAt, pickResident } from "./inspect";
import { campLocation, sendRelief, selectSite, campLife } from "../sim/relief";
import { active, threats, exposure, threatened } from "../sim/forecast";
import { almanac, lookup, roster, measure } from "../sim/almanac";
import { annals } from "../sim/annals";
import { adultAge } from "../sim/entities/people";
import { rules } from "../sim/registry/laws";
import { cancelProject, order } from "../sim/projects";
import { projectReason, projectStart } from "../sim/registry/projects";
import { fauna } from "../sim/registry/fleet";
import { demo, populate, beginStory } from "../sim/scenarios";
import { storyReport } from "../sim/story";
import { storyById } from "../sim/registry/stories";
import { stress, memory } from "../sim/stress";
import { facilities, priorities } from "../sim/registry/eras";
import { Game, dist } from "../sim/game";
import { save, restore } from "../sim/save";
import { samplePixel, key, index, WorldConfig } from "../sim/world/world";
import { materials } from "../sim/registry/materials";
import { biomes } from "../sim/registry/biomes";
import { jobs, line } from "../sim/registry/tools";
import { Camera } from "../render/camera";
import {
  WorldRenderer,
  CanvasRenderer,
  terrain,
} from "../render/canvas2dRenderer";
import { GLRenderer } from "../render/webgl2Renderer";
import { sprites } from "../render/spriteBatch";
import { Clock } from "./clock";
import { avatarReport, enter, leave, rally, steer, walkTo } from "../sim/avatar";
import { perf } from "./bench";
let g: Game,
  c: Camera,
  r: WorldRenderer,
  ctx: OffscreenCanvasRenderingContext2D,
  base: OffscreenCanvas;
const view = { ...defaultView };
let hover = false;
let alarms = -1,
  cleanView = false;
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
  serial = -1,
  following = false,
  spot: { x: number; y: number } | undefined;
let clock = new Clock(),
  last = 0,
  frames = 0,
  stamp = 0,
  prev = 0,
  revision = 0,
  zoom = 1;
import { powerIndex } from "../sim/registry/disasters";
import { water } from "../sim/registry/materials";
import { Rewind } from "./rewind";
const edits = new Rewind();
const siege = new SiegeCamera();
const director = new Director(),
  inertia = new Inertia();
let lastScene = "";
let lastSiege = "";
let photo = false;
function capturePhoto() {
  photo = false;
  const fail = () => send({ photoError: true });
  try {
    const canvas = new OffscreenCanvas(c.w, c.h),
      target = canvas.getContext("2d");
    if (!target) {
      fail();
      return;
    }
    target.imageSmoothingEnabled = false;
    // Copy WebGL in the same frame, before its drawing buffer is discarded.
    target.drawImage(base, 0, 0);
    target.drawImage(ctx.canvas, 0, 0);
    const metadata = {
      width: c.w,
      height: c.h,
      tick: g.tick,
      seed: g.w.c.seed,
    };
    canvas
      .convertToBlob({ type: "image/png" })
      .then((blob) => send({ photo: { blob, ...metadata } }), fail);
  } catch {
    fail();
  }
}
const send = (data: object) => self.postMessage(data);
// Reports leave the simulation with the colours the player sees on the map.
const dressed = <T extends { nation: number; color: string }>(t: T): T =>
  accessible() ? { ...t, color: hue(g, t.nation) } : t;
const chronicle = () => {
  const all = almanac(g);
  return { ...all, towns: all.towns.map(dressed) };
};
let lastMap = -1,
  lastBounds = "",
  lastMapTime = -1000,
  lastCamera = -100;
// The small map is repainted only where its blocks have changed.
let sheet: { a: object; buf: Uint8ClampedArray; seen: Uint32Array } | undefined;
function overview(w: ChunkStore) {
  const a = w.overview;
  if (sheet?.a !== a) sheet = { a, buf: pixels(a, 0), seen: a.blocks.slice() };
  else
    for (let i = 0; i < 64; i++) {
      if (sheet.seen[i] === a.blocks[i]) continue;
      sheet.seen[i] = a.blocks[i];
      const x = (i & 7) * 32,
        y = (i >> 3) * 32,
        part = pixels(a, 0, { x, y, width: 32, height: 32 });
      for (let j = 0; j < 32; j++)
        sheet.buf.set(part.subarray(j * 128, j * 128 + 128), ((y + j) * 256 + x) * 4);
    }
  return {
    buf: sheet.buf,
    cols: a.width,
    rows: a.height,
    w: w.c.width,
    h: w.c.height,
  };
}
function sendCamera(now: number) {
  if (
    lastMap < 0 ||
    (g.w.overview.revision !== lastMap && now - lastMapTime > 1500)
  ) {
    lastMap = g.w.overview.revision;
    lastMapTime = now;
    send({ map: overview(g.w) });
  }
  if (now - lastCamera < 70) return;
  lastCamera = now;
  const id = [c.x, c.y, c.z, c.w, c.h].join("/");
  if (id === lastBounds) return;
  lastBounds = id;
  send({ bounds: c.bounds() });
}
function snapshot(label = tool, apply?: () => boolean) {
  const recorded = edits.record(g, label, apply);
  send({
    points: edits.state(),
    error: recorded ? undefined : "Мир слишком велик для отмены",
  });
}
function reset(config: WorldConfig, existing?: Game, keepHistory = false) {
  if (siege.active) siege.stop(c);
  director.stop();
  inertia.stop();
  lifted.clear();
  lastSiege = "";
  alarms = -1;
  lastMap = -1;
  lastBounds = "";
  hover = false;
  if (!keepHistory) edits.clear();
  send({ points: edits.state() });
  g = existing ?? new Game(config);
  c = new Camera(g.w.c);
  c.w = base.width;
  c.h = base.height;
  c.fit();
  serial = person = selected = -1;
  spot = undefined;
  following = false;
  clock = new Clock();
  last = 0;
  zoom = 1;
  revision++;
  send({ reset: g.w.c, laws: g.laws, story: storyReport(g) });
}
function startCamera() {
  const id = g.story?.id;
  if (id === "bastion") { c.x = c.y = 250; c.z = Math.max(c.min, Math.min(12,c.w/62,c.h/74)); }
  if (id === "spark") { c.x = c.y = 250; c.z = Math.max(c.min, Math.min(12,c.w/55)); }
  if (id === "hearths" || id === "flood") {
    const flood = id === "flood";
    c.x = flood ? 215 : c.w < 610 ? 211 : 245;
    c.y = flood ? 240 : 245;
    c.z = Math.max(
      c.min,
      Math.min(
        14,
        c.w / (flood ? 66 : c.w < 610 ? 57 : 123),
        Math.max(5, c.h / 70),
      ),
    );
  }
}
function inspect() {
  if (!spot) return;
  const card = inspectAt(g, spot, selected, person, following, english);
  return card.place ? { ...card, place: dressed(card.place) } : card;
}
function focusTown(id: number, site?: number) {
  const t = g.towns[id];
  if (!t?.pop) return;
  selected = id;
  person = serial = -1;
  following = false;
  const target =
    site === -1 && t.camp
      ? t.camp
      : site === undefined
        ? t
        : t.project?.id === site
          ? t.project
          : (t.houses.find((b) => b.kind === projectStart + site && b.hp > 0) ??
            t);
  spot = { x: target.x, y: target.y };
  c.x = spot.x + 0.5;
  c.y = spot.y + 0.5;
  c.z =
    target !== t
      ? Math.min(30, Math.max(13, Math.min(c.w, c.h) / 32))
      : Math.max(c.min, Math.min(17, Math.max(6, Math.min(c.w, c.h) / 64)));
  c.pan(0, 0);
  zoom = 1;
  send({ card: inspect() });
}
function focusPerson(id: number) {
  const i = lookup(g, id);
  if (i < 0 || !g.p.hp[i]) {
    send({ error: "Жителя уже нет в живых" });
    return;
  }
  person = i;
  serial = id;
  selected = g.p.town[i];
  spot = { x: g.p.x[i], y: g.p.y[i] };
  following = true;
  c.x = spot.x + 0.5;
  c.y = spot.y + 0.5;
  c.z = Math.max(c.z, 15);
  zoom = 1;
  send({ card: inspect() });
}
let lastSelf = "",
  lastSelfTime = 0;
function live(i: number) {
  enter(g, i);
  if (siege.active) siege.stop(c);
  following = false;
  person = serial = selected = -1;
  spot = undefined;
  zoom = 1;
  c.x = g.p.x[i] + 0.5;
  c.y = g.p.y[i] + 0.5;
  c.z = Math.max(c.z, Math.min(16, Math.max(11, Math.min(c.w, c.h) / 30)));
  lastSelf = "";
}
// The camera glides after the player's body instead of jumping by cells.
function accompany(now: number, ms: number) {
  const a = g.avatar;
  if (a) {
    const f = view.motion ? 1 - Math.exp(-ms / 140) : 1;
    c.x += (g.p.x[a.slot] + 0.5 - c.x) * f;
    c.y += (g.p.y[a.slot] + 0.5 - c.y) * f;
    c.pan(0, 0);
  }
  if (now - lastSelfTime < 120) return;
  lastSelfTime = now;
  const report = avatarReport(g) ?? null,
    key = JSON.stringify(report);
  if (key === lastSelf) return;
  lastSelf = key;
  send({ avatar: report });
}
function disasterPause() {
  if (view.pauseHazards && speed) {
    speed = 0;
    send({ disasterPause: true });
  } else if (!speed) send({ error: "Включите время" });
}
import {titanScale} from "../render/titans"
function paint(x: number, y: number, old?: { x: number; y: number }) {
  if(!old && (tool==="Кара"||tool==="Ледяная печать")){
    const s=titanScale(c.z)
    for(let i=g.titans.length-1;i>=0;i--){
      const t=g.titans[i], a=c.worldToScreen(t.x+.5,t.y+.5)
      if(Math.abs(x-a.x)>8*s || y>a.y+s || y<a.y-(t.kind===1?18:15)*s)continue
      snapshot()
      g.brush(tool,t.x,t.y,radius)
      return
    }
  }
  const q = c.screenToWorld(x, y),
    u = Math.floor(q.x),
    v = Math.floor(q.y);
  if (
    !g.w.inside(u, v) &&
    !(tool === "Инспектор" && townAt(x, y) !== undefined)
  )
    return;
  if (tool === "Инспектор") {
    const plate = townAt(x, y);
    if (plate !== undefined && g.towns[plate]) {
      selected = plate;
      person = serial = -1;
      following = false;
      const town = g.towns[plate];
      spot = { x: town.x, y: town.y };
      send({ card: inspect() });
      return;
    }
    spot = { x: u, y: v };
    following = false;
    person = pickResident(g, q.x, q.y, c.z);
    serial = person >= 0 ? g.p.serial[person] : -1;
    selected = person >= 0 ? g.p.town[person] : g.nearest(spot);
    if (person < 0) {
      const tent = g.towns.findIndex(
        (t) => t.camp && dist(t.camp, spot!) <= 2.5,
      );
      if (tent >= 0) {
        selected = tent;
        send({ card: inspect() });
        return;
      }
    }
    if (
      person < 0 &&
      selected >= 0 &&
      dist(spot, g.towns[selected]) > Math.max(25, 22 / c.z)
    )
      selected = -1;
    send({ card: inspect() });
    return;
  }
  if (tool === "Вселение") {
    if (old) return;
    let i = pickResident(g, q.x, q.y, c.z);
    if (i < 0) {
      let range = Infinity;
      g.p.near(u, v, 14, (j) => {
        const d = dist({ x: g.p.x[j], y: g.p.y[j] }, { x: u, y: v });
        if (d < range) {
          range = d;
          i = j;
        }
      });
    }
    if (i < 0) send({ error: "Рядом никого нет, выберите жителя" });
    else live(i);
    return;
  }
  if (tool === "Перенос") {
    if (old) return;
    for (const i of lifted) if (!g.p.hp[i]) lifted.delete(i);
    if (!lifted.size) {
      const reach = Math.max(2, radius);
      g.p.near(u, v, reach, (i) => lifted.size < 64 && i !== g.avatar?.slot && lifted.add(i));
      send(lifted.size ? { lifted: lifted.size } : { error: "Рядом никого нет, выберите жителя" });
      return;
    }
    if (!g.walk(u, v)) {
      send({ error: "Выберите сушу" });
      return;
    }
    snapshot();
    relocate(g, [...lifted], u, v);
    lifted.clear();
    return;
  }
  if (tool === "Пипетка") {
    const id = g.w.read(u, v);
    send({ pick: materials[id === floodwater ? 21 : id].name });
    return;
  }
  const power = powerIndex(tool);
  if (power >= 0) {
    if (old || !g.w.inside(u, v)) return;
    if (g.hazards.length + (power === 5 ? 9 : 1) > 48) {
      send({ error: "Слишком много событий" });
      return;
    }
    snapshot();
    g.brush(tool, u, v, radius);
    if (power < 6) disasterPause();
    else if (!speed) send({ error: "Включите время" });
    return;
  }
  if (tool === "Полевой лагерь") {
    if (old) return;
    const result = campLocation(g, u, v);
    if (typeof result === "string") {
      send({ error: result });
      return;
    }
    snapshot();
    g.brush(tool, u, v, radius);
    if (!speed) send({ error: "Включите время" });
    return;
  }
  if (tool === "Рука") return;
  if (tool === "Наводнение" || tool === "Цунами" || tool === "Вихрь") {
    if (old) return;
    if (tool !== "Вихрь" && nearestWater(g.w, u, v) === undefined) {
      send({ error: "Выберите реку или море" });
      return;
    }
    if (
      tool === "Вихрь"
        ? g.cyclones.length >= maxCyclones
        : g.surges.length >= maxSurges
    ) {
      send({ error: "Слишком много событий" });
      return;
    }
    snapshot();
    g.brush(tool, u, v, radius);
    disasterPause();
    return;
  }
  if (!old) {
    if ((tool === "Человек" || settlers.includes(tool)) && !g.walk(u, v)) {
      send({ error: "Выберите сушу" });
      return;
    }
    if (tool === "Исток" && water(g.w.read(u, v))) {
      send({ error: "Выберите сушу" });
      return;
    }
    if (fauna.includes(tool) && g.animals.length >= 500) {
      send({ error: "Достигнут предел животных" });
      return;
    }
    if (fauna.includes(tool) && !habitat(g, tool, u, v)) {
      send({ error: "Подходящей среды здесь нет" });
      return;
    }
    if (tool==="Звездопад" && g.hazards.length>45){send({error:"Слишком много событий"});return}
    if (["Горнило","Буревестник","Камнеглот"].includes(tool) && g.titans.length>=12){send({error:"Предел титанов: 12"});return}
    if (tool === "Аномалия" && g.anomalies.length >= maxAnomalies) {
      send({ error: "Слишком много событий" });
      return;
    }
    if (tool === "Дух" && g.spirits.length >= maxSpirits) {
      send({ error: "Слишком много событий" });
      return;
    }
    if (tool === "Дракон" && g.dragons.length >= 6) {
      send({ error: "Предел драконов: 6" });
      return;
    }
    if (tool === "Зомби" && !g.walk(u, v)) {
      send({ error: "Выберите сушу" });
      return;
    }
    snapshot();
  }
  const a = old ? c.screenToWorld(old.x, old.y) : q;
  if (old && settlers.includes(tool)) {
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
    if (tool === "Звездопад") disasterPause();
  } else if (
    ![
      "Человек",
      "Мутация",
      "Аномалия",
      "Дух",
      "Дракон",
      "Зомби",
      "Война",
      "Мир",
      "Горнило","Буревестник","Камнеглот","Кара","Кольцо огня","Ледяная печать","Звездопад","Пепельный ливень","Рой","Смерть","Возрождение","Фонтан","Остров","Кратер","Молниевод",
      ...fauna,
      "Исток",
      "Гроза",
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
  touched = true;
  try {
    if(siege.active && ["pan","zoom","fit","focusRisk","town","cycle","person","centre","jump","follow","paint"].includes(d.action)) siege.stop(c);
    if (!["set", "clean", "leave", "cursor", "glide", "view", "size", "save", "photo", "observe"].includes(d.action)) {
      inertia.stop();
      director.stop();
    }
    switch (d.action) {
      case "siege":
        following=false;
        zoom=1;
        siege.toggle(c);
        break;
      case "observe": {
        if (!d.active) {
          director.stop();
          break;
        }
        if (siege.active) siege.stop(c);
        const i = person,
          id = serial,
          t = g.towns[selected];
        let pin: Scene | undefined;
        if (i >= 0 && g.p.hp[i])
          pin = {
            x: g.p.x[i],
            y: g.p.y[i],
            zoom: 15,
            name: g.p.name(i),
            at: () => (g.p.hp[i] && g.p.serial[i] === id ? { x: g.p.x[i], y: g.p.y[i] } : undefined),
          };
        else if (t?.pop) pin = { x: t.x, y: t.y, zoom: 11, name: t.name, at: () => (t.pop ? t : undefined) };
        following = false;
        zoom = 1;
        lastScene = "";
        director.start(g, performance.now(), pin);
        break;
      }
      case "glide":
        if (view.motion && !g.avatar) inertia.throw(d.x, d.y);
        break;
      case "nextTitan":
        siege.cycle(g);
        break;
      case "init": {
        english = d.english;
        Object.assign(view, d.view);
        setAccessible(view.palette);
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
        if (d.perf) {
          void perf((line) => send({ perf: line }));
          break;
        }
        if (d.stress) {
          bench = true;
          const test = stress();
          reset(test.w.c, test);
        } else if (d.demo) {
          demo(g);
          c.x = c.w < 660 ? 222 : 251;
          c.y = 244;
          c.z =
            c.w < 660
              ? Math.max(4.6, Math.min(8, c.w / 61))
              : Math.max(
                  4.5,
                  Math.min(
                    15,
                    Math.max(c.w / 171, Math.min(c.w / 119, c.h / 115)),
                  ),
                );
        }
        requestAnimationFrame(frame);
        break;
      }
      case "embody": {
        const i = lookup(g, d.serial);
        if (i >= 0 && g.p.hp[i]) live(i);
        else send({ error: "Жителя уже нет в живых" });
        break;
      }
      case "walk":
        steer(g, d.dx, d.dy);
        break;
      case "walkTo": {
        const q = c.screenToWorld(d.x, d.y);
        walkTo(g, Math.floor(q.x), Math.floor(q.y));
        break;
      }
      case "deed":
        if (g.avatar) g.avatar.act = true;
        break;
      case "rally":
        if (g.avatar && !rally(g)) send({ error: "Клич можно повторить чуть позже" });
        break;
      case "leaveBody":
        leave(g);
        lastSelf = "";
        break;
      case "preview":
        send({ preview: overview(new ChunkStore(d.config)), token: d.token });
        break;
      case "step":
        if (speed === 0) g.step();
        break;
      case "size": {
        const fit = Math.abs(c.z - c.min) < 1e-6;
        base.width = ctx.canvas.width = c.w = d.w;
        base.height = ctx.canvas.height = c.h = d.h;
        if (fit) c.fit();
        else c.z = Math.max(c.z, c.min);
        break;
      }
      case "reset": {
        const scenario = storyById(d.story);
        const next = scenario ? beginStory(scenario.id) : new Game(d.config);
        if (!scenario) populate(next, d.people ?? 0, !!d.wild, undefined, !!d.mixed);
        reset(next.w.c, next);
        startCamera();
        break;
      }
      case "view":
        Object.assign(view, d.view);
        setAccessible(view.palette);
        break;
      case "clean":
        cleanView = d.active;
        break;
      case "forecast": {
        speed = 0;
        const warnings = threats(g)
          .map((a) => exposure(g, a))
          .sort(
            (l, r) =>
              r.people - l.people || r.houses - l.houses || l.delay - r.delay,
          );
        const suggested = new Set<number>();
        for (const entry of warnings) {
          if (entry.town < 0 || suggested.has(entry.town)) continue;
          suggested.add(entry.town);
          const t = g.towns[entry.town],
            camp = t.camp;
          if (camp) {
            entry.deployed = { x: camp.x, y: camp.y };
            entry.relief = g.trips.some((a) => a.aid && a.target === entry.town)
              ? "sent"
              : g.laws.relief &&
                  camp.received < 2 &&
                  g.tick - camp.start < campLife - 60
                ? "ready"
                : "unavailable";
          } else entry.camp = selectSite(g, t, true);
        }
        send({ warnings });
        break;
      }
      case "focusRisk": {
        following = false;
        zoom = 1;
        c.x = d.x + 0.5;
        c.y = d.y + 0.5;
        const size = Math.max(26, 2 * d.range + 9);
        const top = c.h < 590 ? 60 : c.w < 720 ? 136 : 95;
        const bottom = c.h <= 500 ? 92 : c.w < 720 ? 190 : 156;
        c.z = Math.max(
          c.min,
          Math.min(
            17,
            (c.w * 0.9) / size,
            Math.max(c.h * 0.38, c.h - top - bottom) / size,
          ),
        );
        c.y += (bottom - top) / 2 / c.z;
        c.pan(0, 0);
        if (d.camp) {
          const result = campLocation(g, d.x, d.y);
          if (
            typeof result === "string" ||
            g.towns[d.town] !== result ||
            threatened(threats(g), d)
          ) {
            send({
              error:
                typeof result === "string"
                  ? result
                  : "Нужен свободный участок на суше",
            });
            break;
          }
          snapshot("Полевой лагерь");
          g.brush("Полевой лагерь", d.x, d.y, 0);
          send({ campReady: result.name, story: storyReport(g) });
        }
        break;
      }
      case "photo":
        photo = true;
        break;
      case "allLaws":
        if (rules.some(([key]) => !g.laws[key])) {
          snapshot("Законы");
          for (const [key] of rules) g.laws[key] = true;
        }
        send({ laws: g.laws });
        break;
      case "law": {
        const pair = rules.find(([key]) => key === d.key);
        if (
          pair &&
          typeof d.value === "boolean" &&
          g.laws[pair[0]] !== d.value
        ) {
          snapshot("Законы");
          g.laws[pair[0]] = d.value;
        }
        send({ laws: g.laws });
        break;
      }
      case "leave":
        hover = false;
        break;
      case "cursor":
        hover = true;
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
        if (tool !== d.tool) lifted.clear();
        tool = d.tool;
        layer = d.layer;
        radius = d.radius;
        square = d.square;
        break;
      case "paint":
        paint(d.x, d.y, d.old);
        break;
      case "treaty":
        if (
          g.nations[d.a] &&
          g.nations[d.b] &&
          d.a !== d.b &&
          [0, 1, 2, 3].includes(d.value)
        ) {
          if (g.relation(d.a, d.b) !== d.value) snapshot("Дипломатия");
          g.relation(d.a, d.b, d.value);
          send({ ties: g.ties });
        }
        break;
      case "tax": {
        const n = g.nations[d.nation];
        if (n && [0, 1, 2].includes(d.tax) && n.tax !== d.tax) {
          snapshot("Эпохи");
          n.tax = d.tax;
        }
        break;
      }
      case "discover":
        snapshot("Эпохи", () => research(g, d.nation, d.idea));
        break;
      case "policy": {
        const n = g.nations[d.nation];
        if (
          n &&
          Number.isInteger(d.policy) &&
          priorities[d.policy] &&
          n.policy !== d.policy
        ) {
          snapshot("Эпохи");
          n.policy = d.policy;
        }
        break;
      }
      case "commission": {
        const t = g.towns[d.town];
        if (!t?.pop) break;
        let result: keyof typeof projectReason | undefined;
        snapshot("Проекты", () => {
          if (d.cancel && t.project?.id === d.id) {
            cancelProject(g, t);
            return true;
          }
          if (!d.cancel) result = order(g, t, d.id);
          return result === "ready";
        });
        send({
          almanac: chronicle(),
          selectedTown: d.town,
          card: inspect(),
          projectNotice:
            result && result !== "ready"
              ? projectReason[result][+english]
              : undefined,
        });
        break;
      }
      case "convoy": {
        const t = g.towns[d.town];
        if (!t?.camp) break;
        let sent = false;
        snapshot("Помощь", () => (sent = !!sendRelief(g, d.town)));
        if (d.emergency) {
          send({ convoy: sent });
          break;
        }
        send({
          almanac: chronicle(),
          selectedTown: d.town,
          card: inspect(),
          projectNotice: sent
            ? undefined
            : english
              ? "No available ally has supplies and a route to the camp"
              : "Нет свободного союзника с запасами и путём до лагеря",
        });
        break;
      }
      case "almanac":
        send({ almanac: chronicle(), selectedTown: d.town ?? selected });
        break;
      case "annals":
        {
          const past = annals(g);
          past.realms = past.realms.map((n, i) => ({ ...n, color: hue(g, i) }));
          send({ annals: past, terrain: overview(g.w) });
        }
        break;
      case "roster":
        if (g.towns[d.town]?.pop) send({ roster: roster(g, d.town) });
        break;
      case "town":
        focusTown(d.id, d.site);
        break;
      case "cycle": {
        const dir = d.dir === -1 ? -1 : 1;
        const count = g.towns.length;
        const start = selected >= 0 ? selected : dir === 1 ? -1 : 0;
        for (let j = 1; j <= count; j++) {
          const id = (start + dir * j + count) % count;
          if (g.towns[id].pop) {
            focusTown(id);
            break;
          }
        }
        break;
      }
      case "person":
        focusPerson(d.serial);
        break;
      case "removeStar": {
        const i = lookup(g, d.serial);
        if (i >= 0 && g.p.stars.includes(i)) {
          snapshot("Избранное");
          g.p.stars = g.p.stars.filter((j) => j !== i);
        }
        send({ almanac: chronicle(), selectedTown: selected, card: inspect() });
        break;
      }
      case "age":
        if (Number.isInteger(d.kind) && ages[d.kind] && g.age?.kind !== d.kind) {
          snapshot("Законы");
          turnAge(g, d.kind);
        }
        break;
      case "genes": {
        const i = lookup(g, d.serial);
        if (i >= 0 && g.p.hp[i] && Number.isInteger(d.gene) && d.gene >= 0 && d.gene < 1 << genes.length) {
          snapshot("Житель");
          g.p.gene[i] = d.gene;
          g.fx(g.p.x[i], g.p.y[i], 4);
        }
        send({ card: inspect() });
        break;
      }
      case "breed": {
        const t = g.towns[d.town];
        if (t?.pop && (d.gene === -1 || genes[d.gene])) {
          snapshot("Жизнь");
          if (d.gene < 0) delete t.breed;
          else t.breed = d.gene;
        }
        send({ card: inspect() });
        break;
      }
      case "profession":
        if (
          person >= 0 &&
          serial === d.serial &&
          serial === g.p.serial[person] &&
          g.p.hp[person] &&
          g.p.age[person] >= adultAge &&
          Number.isInteger(d.job) &&
          jobs[d.job]
        ) {
          snapshot("Житель");
          g.p.job[person] = d.job;
          // Already carried goods still have to reach home.
          if (!g.p.cargo[person]) {
            g.p.targetX[person] = g.towns[selected].x;
            g.p.targetY[person] = g.towns[selected].y;
          }
          send({ card: inspect() });
        }
        break;
      case "history":
        send({ history: g.history });
        break;
      case "centre":
        following = false;
        zoom = 1;
        c.x = d.x;
        c.y = d.y;
        if (c.z <= c.min * 1.05) c.z = Math.min(32, Math.max(c.min * 3, 4));
        c.pan(0, 0);
        break;
      case "jump":
        following = false;
        zoom = 1;
        c.x = d.x;
        c.y = d.y;
        c.z = Math.max(7, c.min);
        break;
      case "close":
        serial = person = selected = -1;
        spot = undefined;
        following = false;
        break;
      case "follow":
        following = !following;
        send({ card: inspect() });
        break;
      case "arms": {
        const id = g.towns[d.town]?.nation,
          n = g.nations[id];
        if (!n || selected !== d.town) break;
        if (emblems[d.emblem] && n.emblem !== d.emblem) {
          snapshot("Инспектор");
          n.emblem = d.emblem;
        }
        if (paints[d.paint] && n.color !== paints[d.paint]) {
          snapshot("Инспектор");
          n.color = paints[d.paint];
        }
        send({ card: inspect() });
        break;
      }
      case "rename":
      case "star": {
        if (
          d.action === "rename" &&
          (typeof d.name !== "string" ||
            !d.name.trim() ||
            d.name.length > 30 ||
            selected !== d.town ||
            d.serial !== (person >= 0 ? serial : -1))
        )
          break;
        const n = g.nations[g.towns[selected]?.nation],
          p = g.p;
        if (person >= 0 && serial !== p.serial[person]) break;
        if (person >= 0 || n)
          snapshot(d.action === "star" ? "Избранное" : "Инспектор");
        if (person >= 0) {
          if (d.action === "rename") p.names[p.serial[person]] = d.name;
          else
            p.stars = p.stars.includes(person)
              ? p.stars.filter((i) => i !== person)
              : [...p.stars, person];
        } else if (n) {
          if (d.action === "rename") {
            if (d.scope === "town") g.towns[selected].name = d.name;
            else n.name = d.name;
          } else n.star = !n.star;
        }
        send({ card: inspect() });
        break;
      }
      case "redo":
      case "undo": {
        const next = edits.move(g, d.action);
        if (next) {
          const camera = c;
          speed = 0;
          reset(next.w.c, next, true);
          c = camera;
          send({ recovered: d.action });
        }
        break;
      }
      case "save":
        {
          const from = performance.now(),
            { people, realms } = measure(g),
            { width, height } = g.w.c;
          send({
            save: save(g),
            slot: d.slot,
            about: { tick: g.tick, people, realms, width, height, time: Date.now() },
            ms: performance.now() - from,
          });
        }
        break;
      case "load": {
        const next = restore(d.json);
        speed = 0;
        reset(next.w.c, next);
        startCamera();
        send({ loaded: true });
        break;
      }
    }
  } catch (e) {
    send({ error: String(e) });
  }
};
let still = 0,
  touched = true;
function frame(now: number) {
  // A 120 Hz screen gains nothing from pixel art drawn twice as often. A
  // paused world that nobody touches is redrawn a few times a second.
  if (last && now - last < 10.5) {
    requestAnimationFrame(frame);
    return;
  }
  still = speed || touched || zoom !== 1 || photo || siege.active || director.active || inertia.moving ? 0 : still + 1;
  touched = false;
  if (still > 20 && still % 8) {
    last = now;
    frames++;
    requestAnimationFrame(frame);
    return;
  }
  const ms = last ? now - last : 0;
  last = now;
  const steps = clock.advance(ms, speed);
  for (let i = 0; i < steps; i++) {
    if (view.motion && c.z > 3.4) beginStep(g);
    g.step();
  }
  if (person >= 0) {
    if (g.p.serial[person] !== serial) {
      person = serial = -1;
      following = false;
    } else {
      selected = g.p.town[person];
      spot = { x: g.p.x[person], y: g.p.y[person] };
      if (!g.p.hp[person]) following = false;
    }
  }
  if (following) {
    const a =
      person >= 0 ? { x: g.p.x[person], y: g.p.y[person] } : g.towns[selected];
    if (a) {
      spot = { x: a.x, y: a.y };
      c.x = a.x + 0.5;
      c.y = a.y + 0.5;
      c.z = Math.max(c.z, 7);
    }
  }
  accompany(now, ms);
  if (zoom !== 1) {
    if (g.avatar) {
      mx = c.w / 2;
      my = c.h / 2;
    }
    const f = !view.motion || Math.abs(zoom - 1) < 0.01 ? zoom : zoom ** 0.32;
    c.zoom(mx, my, f);
    zoom /= f;
  }
  inertia.update(c, ms);
  if (director.active) {
    const scene = director.update(g, c, ms, now, view.motion);
    const caption = scene ? { event: scene.event, name: scene.name } : null;
    const id = JSON.stringify(caption);
    if (id !== lastScene) {
      lastScene = id;
      send({ scene: caption });
    }
  }
  const subject=siege.update(g,c,ms,view.motion);
  const watching=siege.active;
  const available=g.titans.length>0 || (g.story?.id==="bastion" && g.story.done.includes(-1) && !!g.towns[0]?.pop);
  if(watching && !available) siege.stop(c,true);
  const state={available,watching:siege.active,total:g.titans.length,subject};
  const siegeKey=JSON.stringify(state);
  if(siegeKey!==lastSiege){lastSiege=siegeKey;send({siege:state});}
  sendCamera(now);
  terrain(r, g.w, c, now, layer);
  const count = active(g)
    ? g.surges.length +
      g.cyclones.length +
      g.hazards.filter((h) => h.id < 6 && h.ring < h.r).length
    : 0;
  if (count !== alarms) {
    alarms = count;
    send({ alarm: count > 0 });
  }
  sprites(
    ctx,
    g,
    c,
    layer,
    tool,
    mx,
    my,
    radius,
    square,
    selected,
    english,
    view,
    g.avatar && !g.avatar.fallen ? g.avatar.slot : person,
    g.tick + clock.debt / 100,
    !photo && hover && tool !== "Рука" && !g.avatar,
    !photo && !cleanView && !speed && count > 0,
  );
  if (photo) capturePhoto();
  frames++;
  if (now - stamp > 500) {
    const a = hover ? c.screenToWorld(mx, my) : c,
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
      age: g.age?.kind ?? 0,
      story: storyReport(g),
      ties: g.ties,
      markers: g.towns
        .filter((t) => t.pop > 0)
        .map((t) => [t.x, t.y, hue(g, t.nation)]),
      weather: observe(g, c),
      night: view.night && darkness(g.w.c, g.tick, c.x, c.y) >= 0.5,
      sundial:
        g.w.c.template === 6
          ? solarTime(g.w.c, g.tick, Math.floor(c.x))
          : undefined,
      animals: g.animals.length,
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
            academy: n.academy,
            tax: n.tax,
            x: t.x,
            y: t.y,
            knowledge: n.knowledge,
            satellite: n.satellite,
            gold: n.gold,
            count: towns.length,
            e: t.economy,
            buildings: t.houses
              .filter((h) => h.kind >= 11 && h.kind < 11 + facilities.length)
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
