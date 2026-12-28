import { settlers } from "./sim/registry/races";
import { mark } from "./ui/controls";
import "./ui/styles.css";
import "./ui/atlas.css";
import "./ui/stories.css";
import "./ui/emergency.css";
import { emergency } from "./ui/emergency";
import { missions } from "./ui/stories";
import { atlas } from "./ui/atlas";
import { inspector } from "./ui/reports";
import { icon } from "./ui/icons";
import { minimap, worlds } from "./ui/cartography";
import { preferences, diplomacy } from "./ui/governance";
import { seasons, weatherTypes } from "./sim/registry/laws";
import { ages } from "./sim/registry/ages";
import { banks } from "./ui/banks";
import { brushInfo } from "./sim/registry/brushes";
import { workshop } from "./ui/workshop";
import { hints } from "./ui/toolNotes";
import { english, tr, translate, local } from "./ui/language";
import { chronology, eventText } from "./ui/chronology";
import { eras } from "./sim/registry/eras";
import { tools, events } from "./sim/registry/tools";
import type { WorldConfig } from "./sim/world/world";
import { pack } from "./ui/archive";
import { saves } from "./ui/saves";
import { Sound } from "./ui/sound";
import { body } from "./ui/avatar";
import { download, onBack } from "./ui/host";
const el = (id: string) => document.getElementById(id)!;
const input = (id: string) => el(id) as HTMLInputElement;
const dialog = (id: string) => el(id) as HTMLDialogElement;
const val = (id: string) => Number(input(id).value);
function options(id: string, values: (string | number)[]) {
  values.forEach((v, i) => el(id).append(new Option(tr(String(v)), String(i))));
}
function btn(id: string, label: string, click: () => void) {
  const b = document.createElement("button");
  b.textContent = tr(label);
  b.onclick = click;
  el(id).append(b);
  return b;
}
let timer = 0;
function note(msg: string) {
  const o = document.querySelector("output")!;
  o.hidden = false;
  o.textContent = tr(msg);
  clearTimeout(timer);
  timer = window.setTimeout(() => (o.hidden = true), 3500);
}
translate();
el("lang").textContent = english ? "RU" : "EN";
el("lang").onclick = () => {
  if (
    confirm(
      english
        ? "Reload? Save first to keep your world."
        : "Перезагрузить? Сначала сохраните мир в архиве.",
    )
  ) {
    location.hash = english ? "" : "en";
    location.reload();
  }
};
const worker = new Worker(new URL("./app/worker.ts", import.meta.url), {
  type: "module",
});
const send = (action: string, data = {}) =>
  worker.postMessage({ action, ...data });
const prefs = preferences(send),
  pacts = diplomacy(send);
const screen = el("overlay") as HTMLCanvasElement;
function transfer(canvas: HTMLCanvasElement) {
  canvas.width = screen.clientWidth;
  canvas.height = screen.clientHeight;
  return canvas.transferControlToOffscreen();
}
const base = transfer(el("base") as HTMLCanvasElement),
  overlay = transfer(screen);
let config: WorldConfig = { width: 512, height: 512, seed: 192, template: 7 };
worker.onerror = (e) => note(e.message);
worker.postMessage(
  {
    action: "init",
    english,
    view: prefs.view,
    stress: location.hash === "#stress",
    perf: location.hash === "#perf",
    base,
    overlay,
    config,
    demo: true,
  },
  [base, overlay],
);
window.onresize = () => {
  send("size", { w: screen.clientWidth, h: screen.clientHeight });
  showArrows();
  palette
    .querySelector('[aria-pressed="true"]')
    ?.scrollIntoView({ block: "nearest", inline: "nearest" });
};
const sound = new Sound(),
  radii = [0, 1, 4, 12, 32, 80];
let tool = "Инспектор",
  speed = 1,
  square = false,
  show = false;
const map = minimap(send),
  preview = worlds(send, () => config, prepareWorld);
const timeline = chronology(send);
const reports = atlas(send, () => {
  tool = "Инспектор";
  group("Обзор");
});
const profile = inspector(send, reports.open);
el("identity").title = tr("Атлас мира") + " · B";
el("identity").onclick = () => reports.open();
el("identity").onkeydown = (e) => {
  if (e.key === "Enter" || e.code === "Space") {
    e.preventDefault();
    reports.open();
  }
};
el("atlasHeading").prepend(icon("Атлас", 30));
for (const [id, name, size] of [
  ["logo", "Атлас", 32],
  ["timeline", "Эпохи", 22],
  ["history", "Летопись", 21],
  ["new", "Мирок", 25],
  ["archive", "Архив", 25],
  ["rules", "Законы", 24],
  ["prefs", "Меню", 24],
] as const)
  el(id).prepend(icon(name, size));
for (const [id, name] of Object.entries({
  prefs: "Настройки",
  new: "Новый мир",
  archive: "Архив",
  rules: "Законы",
  history: "Летопись",
  clean: "Скрыть интерфейс",
  restoreHUD: "Вернуть интерфейс",
  foldMap: "Мини-карта",
})) {
  el(id).title = tr(name);
  el(id).setAttribute("aria-label", tr(name));
}
const clean = (active: boolean) => {
  send("clean", { active });
  document.body.classList.toggle("clean", active);
  el("restoreHUD").hidden = el("cleanShot").hidden = !active;
  send("leave");
  if (!active) showArrows();
};
let observing = false;
const observe = (active: boolean) => {
  if (observing === active) return;
  if (active && !el("card").hidden) el("card").hidden = true;
  observing = active;
  send("observe", { active });
  clean(active);
  document.body.classList.toggle("watching", active);
  el("watchBar").hidden = !active;
  el("watchCaption").textContent = local("Наблюдение", "Observing");
  if (active) el("restoreHUD").hidden = el("cleanShot").hidden = true;
};
el("watchBar").prepend(icon("Наблюдение", 32));
el("watchStop").onclick = () => observe(false);
el("photo").onclick = () => {
  dialog("settings").close();
  clean(true);
};
el("clean").onclick = () => clean(true);
el("restoreHUD").onclick = () => clean(false);
const modalOpen = () => !!document.querySelector("dialog[open]");
new MutationObserver(() => {
  keys.clear();
  send("leave");
  sync();
}).observe(document.body, {
  subtree: true,
  attributes: true,
  attributeFilter: ["open"],
});
options(
  "startEra",
  eras.map((a) => a[+english]),
);
options(
  "radius",
  radii.map((r) => r ? "R " + r : "1 px"),
);
options("filter", ["Все", ...events]);
const palette = el("tools");
let prevSpeed = 1;
function sync() {
  const { r, id, reach, shape, single } = brushInfo(tool, radii[val("radius")]);
  send("set", {
    tool,
    speed: modalOpen() ? 0 : speed,
    square: square && shape,
    radius: r,
    layer: val("layer"),
  });
  for (const b of document.querySelectorAll<HTMLElement>(
    "#tools [data-tool],#time [data-speed]",
  )) {
    b.setAttribute(
      "aria-pressed",
      String(b.dataset.tool === tool || b.dataset.speed === String(speed)),
    );
  }
  el("radius").hidden = single;
  mark(el("shape"), square ? "square" : "circle");
  el("shape").title = tr(square ? "Квадрат" : "Круг");
  el("shape").setAttribute("aria-label", el("shape").title);
  el("shape").hidden = single || !shape;
  el("activeTool").textContent =
    tr(tool) +
    (settlers.includes(tool)
      ? " · " + Math.min(64, 8 + r)
      : id >= 0 || reach !== r
        ? " · R " + reach
        : "");
  el("activeTool").title = hints[tool]?.[+english] ?? tr(tool);
  screen.classList.toggle("pan", tool === "Рука");
  el("step").hidden = speed !== 0;
  if (speed > 0) prevSpeed = speed;
}
function showArrows() {
  const strip = palette.scrollWidth > palette.clientWidth + 1;
  (el("prevTools") as HTMLButtonElement).hidden =
    (el("nextTools") as HTMLButtonElement).hidden = !strip;
  if (strip) arrowState();
}
function arrowState() {
  (el("prevTools") as HTMLButtonElement).disabled = palette.scrollLeft < 1;
  (el("nextTools") as HTMLButtonElement).disabled =
    palette.scrollLeft + palette.clientWidth > palette.scrollWidth - 2;
}
palette.onscroll = arrowState;
palette.onwheel = (e) => {
  if (
    palette.scrollWidth > palette.clientWidth &&
    Math.abs(e.deltaY) > Math.abs(e.deltaX)
  ) {
    e.preventDefault();
    palette.scrollLeft += e.deltaY;
  }
};
for (const id of ["prevTools", "nextTools"])
  el(id).onclick = () =>
    palette.scrollBy({
      left:
        (id === "nextTools" ? 1 : -1) * Math.max(85, palette.clientWidth - 78),
      behavior: prefs.view.motion ? "smooth" : "instant",
    });
const tip = el("tip");
let shown = "";
function hint(name = "", text = "") {
  shown = name;
  tip.hidden = !name;
  tip.firstElementChild!.textContent = tr(name);
  tip.lastElementChild!.textContent = text;
}
function artButton(home: Element, name: string, art: string, click: () => void) {
  const b = document.createElement("button");
  b.setAttribute("aria-label", tr(name));
  b.append(icon(art));
  b.onclick = click;
  const text = hints[name]?.[+english] ?? "";
  b.onpointerenter = (e) => e.pointerType === "mouse" && hint(name, text);
  b.onpointerleave = () => shown === name && hint();
  b.onfocus = () => b.matches(":focus-visible") && hint(name, text);
  b.onblur = () => shown === name && hint();
  home.append(b);
  return b;
}
function group(k: keyof typeof tools) {
  hint();
  palette.replaceChildren();
  const bank = () => {
    const box = document.createElement("div");
    box.className = "bank";
    palette.append(box);
    return box;
  };
  const reveal = (b: HTMLElement) =>
    b.scrollIntoView({ block: "nearest", inline: "nearest" });
  for (const names of banks[k]) {
    const box = bank();
    for (const name of names) {
      const b = artButton(box, name, name, () => {
        tool = name;
        sync();
        reveal(b);
      });
      b.dataset.tool = name;
      if (name === tool) requestAnimationFrame(() => reveal(b));
    }
  }
  if (k === "Обзор") {
    const box = bank();
    for (const [name, click] of [
      ["Атлас", () => reports.open()],
      ["Наблюдение", () => observe(true)],
      ["Дипломатия", pacts.open],
      ["Эпохи", () => el("timeline").click()],
      ["Летопись", () => el("history").click()],
    ] as const)
      artButton(box, name, name, click);
  }
  for (const b of el("groups").children)
    b.setAttribute(
      "aria-pressed",
      String((b as HTMLElement).dataset.group === k),
    );
  palette.scrollLeft = 0;
  showArrows();
  sync();
}
for (const k of Object.keys(tools) as (keyof typeof tools)[]) {
  artButton(el("groups"), k, "@" + k, () => {
    tool = tools[k][0];
    group(k);
    if (k !== "Обзор" && !el("card").hidden) el("close").click();
  }).dataset.group = k;
}
for (const n of [0, 1, 2, 5, 10])
  btn("time", n ? n + "×" : "Ⅱ", () => {
    speed = n;
    sync();
  }).dataset.speed = String(n);
const step = btn("time", "▸|", () => send("step"));
step.id = "step";
step.title = tr("Один шаг");
step.setAttribute("aria-label", step.title);
group("Обзор");
for (const [id, label] of Object.entries({
  plus: "Увеличить",
  minus: "Уменьшить",
  help: "Справка",
  star: "Избранное",
  close: "Закрыть",
  dice: "Сид",
}))
  el(id).setAttribute("aria-label", tr(label));
el("time").firstElementChild?.setAttribute("aria-label", tr("Пауза"));
el("lines").setAttribute("aria-live", "polite");
screen.onfocus = () =>
  send("cursor", { x: screen.clientWidth / 2, y: screen.clientHeight / 2 });
el("radius").onchange = el("layer").onchange = sync;
el("shape").onclick = () => {
  square = !square;

  sync();
};
el("fps").onclick = () => {
  show = !show;
  el("fps").classList.toggle("on", show);
  el("stats").classList.toggle("measure", show);
};
function useTool(k: keyof typeof tools, name: string) {
  if (!el("card").hidden) el("close").click();
  tool = name;
  group(k);
  screen.focus({ preventScroll: true });
}
function changeLayer(layer: number) {
  input("layer").value = String(layer);
  input("layer").dispatchEvent(new Event("change"));
}
function prepareWorld(pause: boolean) {
  archive.fresh();
  prepareView(pause);
}
function prepareView(pause: boolean) {
  if (pause) {
    speed = 0;
    prevSpeed = 1;
  }
  tool = "Инспектор";
  square = false;
  mark(el("shape"), "circle");
  input("radius").value = "0";
  changeLayer(0);
  group("Обзор");
}
const studio = workshop(send, useTool);
const response = emergency(send, (name) => {
  if (speed) prevSpeed = speed;
  speed = 0;
  input("radius").value = "0";
  changeLayer(0);
  useTool(
    name === "Инспектор" ? "Обзор" : name === "Дамба" ? "Земля" : "Жизнь",
    name,
  );
  if (name !== "Инспектор")
    note(
      local(
        "Выберите место на карте · Пауза",
        "Choose a spot on the map · Paused",
      ),
    );
});
const goals = missions({
  town: (id) => {
    useTool("Обзор", "Инспектор");
    changeLayer(0);
    send("town", { id });
  },
  open: reports.open,
  trade: () => {
    useTool("Обзор", "Инспектор");
    changeLayer(8);
    send("fit");
  },
  tool: (group, name) => {
    changeLayer(0);
    input("radius").value = "0";
    useTool(group, name);
  },
  resume: () => {
    if (!speed) speed = 1;
    sync();
  },
  speed: () => speed,
  note,
});
el("fit").onclick = () => send("fit");
el("fit").title = tr("Весь мир");
el("fit").setAttribute("aria-label", el("fit").title);
for (const id of ["fit","plus","minus","step","close","undo","redo","clean","dice"] as const)
  mark(el(id),id);
mark(el("prevTools"),"left");
mark(el("nextTools"),"right");
mark(el("nextTitan"),"right");
mark(el("restoreHUD"),"restore");
mark(el("locate"),"locate");
mark(el("time").firstElementChild!,"pause");
el("timeline").setAttribute("aria-label", tr("Эпохи"));
el("timeline").title = tr("Эпохи");
const layerArt = () => {
  const select = el("layer") as HTMLSelectElement;
  const art = ["Лес","Границы","Дипломатия","Поселенцы","Горы","Ясно","Дождь","Золото","Парус","Скалы","Луг","Книга","Настроение"];
  el("mapHeading").querySelector(":scope > canvas.art")?.remove();
  el("mapHeading").append(icon(art[select.selectedIndex] ?? "Атлас", 22));
  select.title = select.selectedOptions[0]?.text ?? tr("Слой карты");
};
el("layer").addEventListener("change",layerArt);
layerArt();
for (const id of ["plus", "minus"])
  el(id).onclick = () =>
    send("zoom", {
      x: screen.clientWidth / 2,
      y: screen.clientHeight / 2,
      f: id === "plus" ? 1.7 : 1 / 1.7,
    });
el("sound").onclick = () => {
  sound.toggle(val("volume"));
  el("sound").classList.toggle("on", sound.enabled);
};
input("volume").oninput = () => sound.volume(val("volume"));
el("help").onclick = () => dialog("guide").showModal();
document.querySelectorAll<HTMLElement>("[data-close]").forEach((b) => {
  b.onclick = () => b.closest("dialog")!.close();
  if (b.textContent === "×") { b.setAttribute("aria-label", tr("Закрыть окно")); mark(b,"close"); }
});
const archive = saves({
  send,
  note,
  loading: () => (speed = 0),
  running: () => speed > 0 && !modalOpen(),
});
el("export").onclick = () => send("save", { slot: "file" });
el("import").onclick = () => input("file").click();
input("file").onchange = () => {
  const f = input("file").files?.[0];
  if (f) void archive.load(Promise.resolve(f));
  input("file").value = "";
};
el("history").onclick = () => {
  send("history");
  dialog("journal").showModal();
};
el("filter").onchange = () => send("history");
el("close").onclick = () => {
  el("card").hidden = true;
  send("close");
};
const self = body(send, note, () => {
  el("card").hidden = true;
  if (tool === "Вселение") {
    tool = "Инспектор";
    group("Обзор");
  }
  if (!speed) speed = 1;
  sync();
});
el("star").onclick = () => send("star");
el("follow").onclick = () => send("follow");
const watch=el("watchSiege"), nextTitan=el("nextTitan");
watch.append(icon("Горнило",22));
watch.title=local("Камера осады · J","Siege camera · J");
watch.setAttribute("aria-label",watch.title);
nextTitan.title=local("Следующий титан · T","Next titan · T");
nextTitan.setAttribute("aria-label",nextTitan.title);
watch.onclick=()=>send("siege");
nextTitan.onclick=()=>send("nextTitan");
let lastSky = -1;
worker.onmessage = async ({ data: d }) => {
  if (d.perf) {
    let out = document.getElementById("perf");
    if (!out) {
      out = document.createElement("pre");
      out.id = "perf";
      out.style.cssText =
        "position:fixed;inset:0;z-index:99;margin:0;padding:16px;background:#1d1a17;color:#f3e6c8;font:14px/1.6 monospace;white-space:pre-wrap";
      document.body.append(out);
    }
    out.textContent += d.perf + "\n";
    return;
  }
  if (d.avatar !== undefined) self.update(d.avatar);
  if (d.scene && observing)
    el("watchCaption").textContent = d.scene.event ? eventText(d.scene.event) : tr(d.scene.name);
  if(d.siege){
    const {available,watching,total,subject:a}=d.siege;
    el("siegeBar").hidden=!available;
    watch.setAttribute("aria-pressed",String(watching));
    nextTitan.hidden=!watching || total<2;
    const status=el("siegeReadout");
    status.hidden=!watching;
    status.textContent=!a ? local("Ждём волну","Next wave") :
      tr(tools.Титаны[a.kind])+" · "+a.hp+" ♥ "+(a.ice?"❄ "+a.ice:a.left?"⚡ "+a.left:"✦");
  }
  map(d);
  if (typeof d.alarm === "boolean") el("alarm").hidden = !d.alarm;
  if (d.warnings) response(d.warnings);
  if (d.disasterPause) {
    if (speed) prevSpeed = speed;
    speed = 0;
    sync();
    note(
      local(
        "Пауза · V открывает карту угроз",
        "Paused · Press V for the hazard map",
      ),
    );
  }
  if (typeof d.convoy === "boolean")
    note(
      d.convoy
        ? local(
            "Караван помощи отправлен · Включите время",
            "Relief dispatched · Resume time",
          )
        : tr("Нет свободного союзника с запасами и путём до лагеря"),
    );
  if (d.campReady) {
    goals(d.story);
    note(local("Лагерь развёрнут · ", "Camp deployed · ") + d.campReady);
  }
  if (d.laws) prefs.sync(d.laws);
  if (d.ties) pacts.sync(d);
  if (d.preview) preview(d.preview, d.token);
  if (d.points) studio.state(d.points);
  if (d.recovered) {
    speed = 0;
    sync();
    note(
      d.recovered === "undo"
        ? local("Мир восстановлен · пауза", "World restored · paused")
        : local("Действие возвращено · пауза", "Edit restored · paused"),
    );
  }
  if (d.photo || d.photoError) studio.photo(d.photo);
  if (d.lifted)
    note(local("Выбрано жителей: " + d.lifted + ". Укажите новое место", d.lifted + " residents picked. Tap their new place"));
  if (d.error) {
    archive.failed();
    note(d.error);
  }
  if (d.reset) {
    observe(false);
    config = d.reset;
    el("card").hidden = true;
    goals(d.story, true);
    if (d.story)
      note(
        local(
          "На паузе · Цели доступны по названию сценария",
          "Paused · Select the scenario title to see goals",
        ),
      );
  }
  if (d.loaded) {
    prepareView(true);
    note(local("Мир загружен · пауза", "World loaded · paused"));
  }
  if (d.pick) {
    tool = d.pick;
    group("Земля");
  }
  if (d.card) profile(d.card);
  if (d.almanac) reports.update(d.almanac, d.selectedTown, d.projectNotice);
  if (d.roster) reports.roster(d.roster);
  if (d.annals) reports.past(d.annals, d.terrain);
  if (d.status) {
    goals(d.story);
    timeline(d.realms, d.selected);
    if (d.bench) el("stats").dataset.bench = JSON.stringify(d.bench);
    const w = d.weather;
    el("stats").textContent =
      local(
        d.pop + " жит.  ·  " + d.nations + " гос.",
        d.pop +
          " people  ·  " +
          d.nations +
          (d.nations === 1 ? " realm" : " realms"),
      ) + (show ? "  ·  " + d.fps + " FPS" : "");
    el("stats").title = tr("Дикие животные") + " · " + d.animals;
    el("year").textContent =
      tr("Год") +
      " " +
      (1 + Math.floor(d.tick / 160)) +
      " · " +
      seasons[w.season][+english];
    el("weather").textContent =
      weatherTypes[w.sky][+english] +
      "  " +
      (w.degrees > 0 ? "+" : "") +
      w.degrees +
      " °C" +
      (d.age && innerWidth > 640 ? " · " + ages[d.age].name[+english] : "");
    prefs.sync(undefined, d.age);
    const iconSky = !w.sky && d.night ? weatherTypes.length : w.sky;
    el("season").title = d.sundial
      ? local("Солнечное время в центре карты ", "Solar time at map centre ") +
        d.sundial
      : "";
    if (lastSky !== iconSky) {
      el("sky").replaceChildren(
        icon(weatherTypes[iconSky]?.[0] ?? "Ясная ночь", 32),
      );
      lastSky = iconSky;
    }
    el("coords").textContent = d.biome
      ? d.x + ", " + d.y + " · " + tr(d.biome)
      : config.width + "×" + config.height;
    el("fps").textContent = show ? d.fps + " FPS" : "FPS";
    el("event").textContent = tr(
      d.event ? eventText(d.event) : "Выберите «Жизнь» и заселите луг",
    );
    el("history").title = el("event").textContent!;
    sound.ambient(d.center, d.scale, d.fire, d.battle);
    if (d.changed && d.event) {
      sound.hit([740, 520, 110, 80, 320, 880, 420][d.event.type] ?? 320);
      if (d.event.type === 0 && sound.enabled) {
        setTimeout(() => sound.hit(935), 90);
        setTimeout(() => sound.hit(1280), 190);
      }
    }
  }
  if (d.history) {
    const list = el("journalEntries");
    list.replaceChildren();
    list.scrollTop = 0;
    for (const a of d.history) {
      if (val("filter") && val("filter") !== a.type + 1) continue;
      const b = document.createElement("button");
      b.textContent =
        "↗ " + (1 + Math.floor(a.tick / 160)) + " · " + eventText(a);
      b.onclick = () => {
        send("jump", { x: a.x, y: a.y });
        dialog("journal").close();
      };
      list.append(b);
    }
    if (!list.children.length) list.textContent = tr("Событий пока нет");
  }
  if (d.save) {
    const quiet = d.slot === "auto" || d.slot === "previous";
    if (!quiet) dialog("files").close();
    try {
      if (d.slot === "file") {
        const place = await download(await pack(d.save), "PixelWorld-" + config.seed + ".pxw");
        if (place) note(local("Файл сохранён · ", "File saved · ") + place);
      } else await archive.store(d.slot, d.save, d.about, d.ms);
    } catch (e) {
      if (!quiet) note(String(e));
    }
  }
};
onBack([
  () => self.active && (self.leave(), true),
  () => observing && (observe(false), true),
  () => document.body.classList.contains("clean") && (clean(false), true),
  () => !el("card").hidden && (el("close").click(), true),
  () => tool !== "Инспектор" && ((tool = "Инспектор"), group("Обзор"), true),
]);
type XY = { x: number; y: number };
const touches = new Map<number, XY>(),
  keys = new Set<string>();
let pan = false;
screen.onpointerleave = () => send("leave");
screen.oncontextmenu = (e) => e.preventDefault();
screen.onwheel = (e) => {
  e.preventDefault();
  observe(false);
  send("zoom", {
    x: e.clientX,
    y: e.clientY,
    f: Math.exp(-Math.sign(e.deltaY) * 0.24),
  });
};
let pendingTouch: XY | undefined;
// Speed of the drag in pixels per millisecond, smoothed over a few moves.
let drag = { x: 0, y: 0, at: 0 };
const looking = new Set<string>(tools.Обзор);
let walked = 0;
screen.onpointerdown = (e) => {
  screen.setPointerCapture(e.pointerId);
  // The first touch gives the map back and drags it, it never paints.
  const taken = observing;
  observe(false);
  const q = { x: e.clientX, y: e.clientY };
  touches.set(e.pointerId, q);
  drag = { x: 0, y: 0, at: e.timeStamp };
  if (self.active) {
    pan = false;
    pendingTouch = undefined;
    if (touches.size === 1) send("walkTo", q);
    return;
  }
  pan =
    touches.size > 1 || tool === "Рука" || e.button !== 0 || keys.has("Space");
  if (taken) pan = true;
  pendingTouch = undefined;
  if (!taken && e.pointerType === "touch" && tool === "Инспектор" && touches.size === 1)
    pan = false;
  if (document.body.classList.contains("clean")) pan = true;
  if (!pan && e.pointerType === "touch") {
    if (!looking.has(tool)) archive.touch();
    pendingTouch = q;
    return;
  }
  if (!pan) {
    if (!looking.has(tool)) archive.touch();
    send("paint", q);
    sound.hit(420);
  }
};
screen.onpointermove = (e) => {
  const old = touches.get(e.pointerId),
    x = e.clientX,
    y = e.clientY;
  if (!document.body.classList.contains("clean")) send("cursor", { x, y });
  if (!old) return;
  if (pendingTouch) {
    if (Math.hypot(x - pendingTouch.x, y - pendingTouch.y) < 5) return;
    if (tool === "Инспектор") pan = true;
    else send("paint", pendingTouch);
    pendingTouch = undefined;
  }
  touches.set(e.pointerId, { x, y });
  if (self.active && touches.size === 1) {
    if (e.timeStamp - walked > 160) {
      walked = e.timeStamp;
      send("walkTo", { x, y });
    }
    return;
  }
  if (touches.size > 1) {
    const a = [...touches.values()].find(
      (q) => q !== touches.get(e.pointerId),
    )!;
    send("zoom", {
      x: (x + a.x) / 2,
      y: (y + a.y) / 2,
      f:
        Math.max(1, Math.hypot(x - a.x, y - a.y)) /
        Math.max(1, Math.hypot(old.x - a.x, old.y - a.y)),
    });
  } else if (pan) {
    send("pan", { x: x - old.x, y: y - old.y });
    const gap = Math.max(1, e.timeStamp - drag.at);
    const fresh = Math.min(1, gap / 45);
    drag = {
      x: drag.x * (1 - fresh) + ((x - old.x) / gap) * fresh,
      y: drag.y * (1 - fresh) + ((y - old.y) / gap) * fresh,
      at: e.timeStamp,
    };
  }
  else if (tool !== "Инспектор") send("paint", { x, y, old });
};
screen.onpointercancel = screen.onpointerup = (e) => {
  if (pan && touches.size === 1 && e.type === "pointerup" && e.timeStamp - drag.at < 60)
    send("glide", { x: drag.x, y: drag.y });
  if (pendingTouch && e.type === "pointerup") send("paint", pendingTouch);
  pendingTouch = undefined;
  touches.delete(e.pointerId);
};
window.onkeydown = (e) => {
  if (
    document.querySelector("dialog[open]") ||
    ["SELECT", "INPUT"].includes((e.target as HTMLElement).tagName)
  )
    return;
  if (
    (e.ctrlKey || e.metaKey) &&
    !e.altKey &&
    (e.code === "KeyZ" || e.code === "KeyY")
  ) {
    e.preventDefault();
    if (!e.repeat && !touches.size)
      el(e.code === "KeyY" || e.shiftKey ? "redo" : "undo").click();
    return;
  }
  if (self.active && !e.ctrlKey && !e.altKey && !e.metaKey) {
    const press = { KeyE: self.act, Space: self.act, Enter: self.act, KeyQ: self.call, Escape: self.leave }[e.code];
    if (press) {
      e.preventDefault();
      if (!e.repeat) press();
      return;
    }
  }
  if (observing && !["KeyK", "KeyP", "Period"].includes(e.code)) {
    e.preventDefault();
    observe(false);
    if (["Escape", "KeyO", "KeyH"].includes(e.code)) return;
  }
  if (!e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey) {
    if (e.code === "KeyO" && !self.active) {
      observe(true);
      return;
    }
    if (e.code === "KeyJ" && !el("siegeBar").hidden) watch.click();
    if (e.code === "KeyT" && !nextTitan.hidden) nextTitan.click();
    if (e.code === "KeyK") {
      e.preventDefault();
      studio.capture();
      return;
    }
    if (
      (e.code === "KeyF" || e.code === "Slash") &&
      !document.body.classList.contains("clean")
    ) {
      e.preventDefault();
      el("findTool").click();
      return;
    }
    if (e.code === "KeyB") reports.open();
    if (
      e.code === "KeyV" &&
      !el("alarm").hidden &&
      !document.body.classList.contains("clean")
    )
      el("alarm").click();
    if (e.code === "KeyG" && !el("goalButton").hidden) el("goalButton").click();
    const previous = e.code === "BracketLeft" || e.key === "[";
    const next = e.code === "BracketRight" || e.key === "]";
    if ((previous || next) && !document.body.classList.contains("clean")) {
      e.preventDefault();
      tool = "Инспектор";
      group("Обзор");
      send("cycle", { dir: previous ? -1 : 1 });
    }
    if (e.code === "KeyP") {
      speed = speed ? 0 : prevSpeed;
      sync();
    }
    if (e.code === "KeyH") clean(!document.body.classList.contains("clean"));
    if (e.code === "Home") {
      e.preventDefault();
      send("fit");
    }
    if (e.code === "Escape") {
      if (document.body.classList.contains("clean")) clean(false);
      else if (!el("card").hidden) el("close").click();
      else {
        tool = "Инспектор";
        group("Обзор");
      }
    }
    if (e.code === "Period" && speed === 0) send("step");
  }
  if (e.target === screen && !document.body.classList.contains("clean")) {
    if (e.code === "Enter") {
      send("paint", { x: screen.clientWidth / 2, y: screen.clientHeight / 2 });
      e.preventDefault();
    }
    if (e.code === "Equal" || e.code === "Minus")
      send("zoom", {
        x: screen.clientWidth / 2,
        y: screen.clientHeight / 2,
        f: e.code === "Equal" ? 1.35 : 1 / 1.35,
      });
  }
  keys.add(e.code);
  if (e.code === "Space" && e.target === document.body) e.preventDefault();
};
window.onkeyup = (e) => keys.delete(e.code);
window.onblur = () => {
  keys.clear();
  touches.clear();
  pendingTouch = undefined;
  send("leave");
};
let heading = "0/0";
function move() {
  const held = (a: string, b: string) => Number(keys.has(a) || keys.has(b));
  const x = held("KeyA", "ArrowLeft") - held("KeyD", "ArrowRight"),
    y = held("KeyW", "ArrowUp") - held("KeyS", "ArrowDown");
  if (self.active) {
    if (heading !== x + "/" + y) send("walk", { dx: -x, dy: -y });
    heading = x + "/" + y;
  } else if (x || y) send("pan", { x: x * 8, y: y * 8 });
  requestAnimationFrame(move);
}
move();

import "./ui/hud.css";
