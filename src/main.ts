import "./ui/styles.css";
import { english, tr, translate } from "./ui/language";
import { materials } from "./sim/registry/materials";
import { chronology, eventText } from "./ui/chronology";
import { eras } from "./sim/registry/eras";
import { tools, layers, events } from "./sim/registry/tools";
import { sizes, templates, WorldConfig } from "./sim/world/world";
import { pack, slot, unpack } from "./ui/archive";
import { Sound } from "./ui/sound";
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
const screen = el("overlay") as HTMLCanvasElement;
function transfer(canvas: HTMLCanvasElement) {
  canvas.width = innerWidth;
  canvas.height = innerHeight;
  return canvas.transferControlToOffscreen();
}
const base = transfer(el("base") as HTMLCanvasElement),
  overlay = transfer(screen);
let config: WorldConfig = { width: 512, height: 512, seed: 742, template: 2 };
worker.onerror = (e) => note(e.message);
worker.postMessage(
  {
    action: "init",
    english,
    stress: location.hash === "#stress",
    base,
    overlay,
    config,
    demo: true,
  },
  [base, overlay],
);
window.onresize = () => send("size", { w: innerWidth, h: innerHeight });
const sound = new Sound(),
  radii = [0, 1, 4, 12, 32, 80];
let tool = "Инспектор",
  speed = 1,
  square = false,
  show = false;
options("layer", layers);
options(
  "radius",
  radii.map((r) => (r ? "R " + r : "1 px")),
);
options("slot", ["Мир I", "Мир II", "Мир III"]);
options("filter", ["Все", ...events]);
function sync() {
  send("set", {
    tool,
    speed,
    square,
    radius: radii[val("radius")],
    layer: val("layer"),
  });
  for (const b of document.querySelectorAll<HTMLElement>(
    "#tools button,#time button",
  ))
    b.setAttribute(
      "aria-pressed",
      String(b.textContent === tr(tool) || b.dataset.speed === String(speed)),
    );
}
function group(k: keyof typeof tools) {
  el("tools").replaceChildren();
  for (const name of tools[k]) {
    const b = btn("tools", name, () => {
      tool = name;
      sync();
    });
    const m = materials.find((a) => a.name === name);
    if (m) b.style.setProperty("--tone", m.color);
  }
  for (const b of el("groups").children)
    b.setAttribute("aria-pressed", String(b.textContent === tr(k)));
  sync();
}
for (const k of Object.keys(tools) as (keyof typeof tools)[])
  btn("groups", k, () => {
    tool = tools[k][0];
    group(k);
  });
for (const n of [0, 1, 2, 5, 10])
  btn("time", n ? n + "×" : "Ⅱ", () => {
    speed = n;
    sync();
  }).dataset.speed = String(n);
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
  send("cursor", { x: innerWidth / 2, y: innerHeight / 2 });
el("radius").onchange = el("layer").onchange = sync;
el("shape").onclick = () => {
  square = !square;
  el("shape").textContent = tr(square ? "Квадрат" : "Круг");
  sync();
};
el("fps").onclick = () => {
  show = !show;
};
el("undo").onclick = () => {
  if (confirm(tr("Возврат к моменту до последнего события. Продолжить?")))
    send("undo");
};
el("fit").onclick = () => send("fit");
for (const id of ["plus", "minus"])
  el(id).onclick = () =>
    send("zoom", {
      x: innerWidth / 2,
      y: innerHeight / 2,
      f: id === "plus" ? 1.7 : 1 / 1.7,
    });
el("sound").onclick = () => {
  sound.toggle(val("volume"));
  el("sound").classList.toggle("on", sound.enabled);
};
input("volume").oninput = () => sound.volume(val("volume"));
el("help").onclick = () => dialog("guide").showModal();
document
  .querySelectorAll<HTMLElement>("[data-close]")
  .forEach((b) => (b.onclick = () => b.closest("dialog")!.close()));
options("preset", [...sizes, "Свой"]);
options("template", templates);
options(
  "startEra",
  eras.map((a) => a[+english]),
);
const timeline = chronology(send);
el("preset").onchange = () => {
  const size = sizes[val("preset")];
  if (size) input("width").value = input("height").value = String(size);
};
for (const k of ["width", "height"])
  input(k).oninput = () => (input("preset").value = "6");
el("dice").onclick = () =>
  (input("seed").value = String(crypto.getRandomValues(new Uint32Array(1))[0]));
el("new").onclick = () => {
  for (const k of ["width", "height", "seed", "template"] as const)
    input(k).value = String(config[k]);
  input("preset").value = String(
    config.width === config.height && sizes.includes(config.width)
      ? sizes.indexOf(config.width)
      : 6,
  );
  input("startEra").value = String(config.startEra ?? 0);
  dialog("world").showModal();
};
el("form").onsubmit = (e) => {
  e.preventDefault();
  send("reset", {
    config: {
      width: val("width"),
      height: val("height"),
      seed: val("seed"),
      template: val("template"),
      startEra: val("startEra"),
    },
  });
  dialog("world").close();
};
el("archive").onclick = () => dialog("files").showModal();
el("save").onclick = () => {
  if (confirm(tr("Записать мир в выбранный слот с заменой?")))
    send("save", { slot: input("slot").value });
};
el("export").onclick = () => send("save", { slot: "file" });
async function load(f: Promise<Blob>) {
  try {
    const json = await unpack(await f);
    send("load", { json });
    dialog("files").close();
  } catch (e) {
    dialog("files").close();
    note(String(e));
  }
}
el("load").onclick = () => void load(slot(input("slot").value));
el("import").onclick = () => input("file").click();
input("file").onchange = () => {
  const f = input("file").files?.[0];
  if (f) void load(Promise.resolve(f));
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
el("rename").onclick = () => {
  const name = prompt(tr("Новое имя"))?.trim().slice(0, 30);
  if (name) send("rename", { name });
};
el("star").onclick = () => send("star");
el("follow").onclick = () => send("follow");
worker.onmessage = async ({ data: d }) => {
  if (typeof d.undo === "boolean") el("undo").hidden = !d.undo;
  if (d.error) note(d.error);
  if (d.reset) {
    config = d.reset;
    el("card").hidden = true;
  }
  if (d.pick) {
    tool = d.pick;
    group("Земля");
  }
  if (d.card) {
    el("card").hidden = false;
    el("lines").textContent = d.card.lines.map(tr).join("\n");
    el("actions").hidden = d.card.town < 0;
    el("star").textContent = d.card.star ? "★" : "☆";
    el("follow").classList.toggle("on", d.card.following);
  }
  if (d.status) {
    timeline(d.realms, d.selected);
    if (d.bench) el("stats").dataset.bench = JSON.stringify(d.bench);
    el("stats").textContent =
      tr("Год ") +
      (1 + Math.floor(d.tick / 160)) +
      "   •   " +
      d.pop +
      " жит.   •   " +
      d.nations +
      " кор.";
    el("stats").textContent = tr(el("stats").textContent).replace(
      "•   1 realms",
      "•   1 realm",
    );
    el("coords").textContent =
      config.width +
      "×" +
      config.height +
      (d.biome ? "  /  " + d.x + ", " + d.y + "  " + tr(d.biome) : "");
    el("fps").textContent = show ? d.fps + " FPS" : "FPS";
    el("event").textContent = tr(
      d.event ? eventText(d.event) : "Выберите «Жизнь» и заселите луг",
    );
    sound.ambient(d.center, d.scale, d.fire, d.battle);
    if (d.changed && d.event) {
      sound.hit([740, 520, 110, 80, 320, 880][d.event.type]);
      if (d.event.type === 0 && sound.enabled) {
        setTimeout(() => sound.hit(935), 90);
        setTimeout(() => sound.hit(1280), 190);
      }
    }
  }
  if (d.history) {
    const list = document.querySelector("article")!;
    list.replaceChildren();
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
    dialog("files").close();
    try {
      const blob = await pack(d.save);
      if (d.slot === "file") {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "PixelWorld-" + config.seed + ".pxw";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      } else {
        await slot(d.slot, blob);
        note("Мир записан");
      }
    } catch (e) {
      note(String(e));
    }
  }
};
type XY = { x: number; y: number };
const touches = new Map<number, XY>(),
  keys = new Set<string>();
let pan = false;
screen.oncontextmenu = (e) => e.preventDefault();
screen.onwheel = (e) => {
  e.preventDefault();
  send("zoom", {
    x: e.clientX,
    y: e.clientY,
    f: Math.exp(-Math.sign(e.deltaY) * 0.24),
  });
};
let pendingTouch: XY | undefined;
screen.onpointerdown = (e) => {
  screen.setPointerCapture(e.pointerId);
  const q = { x: e.clientX, y: e.clientY };
  touches.set(e.pointerId, q);
  pan =
    touches.size > 1 || tool === "Рука" || e.button !== 0 || keys.has("Space");
  pendingTouch = undefined;
  if (!pan && e.pointerType === "touch") {
    pendingTouch = q;
    return;
  }
  if (!pan) {
    send("paint", q);
    sound.hit(420);
  }
};
screen.onpointermove = (e) => {
  const old = touches.get(e.pointerId),
    x = e.clientX,
    y = e.clientY;
  send("cursor", { x, y });
  if (!old) return;
  if (pendingTouch) {
    if (Math.hypot(x - pendingTouch.x, y - pendingTouch.y) < 5) return;
    send("paint", pendingTouch);
    pendingTouch = undefined;
  }
  touches.set(e.pointerId, { x, y });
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
  } else if (pan) send("pan", { x: x - old.x, y: y - old.y });
  else if (tool !== "Инспектор") send("paint", { x, y, old });
};
screen.onpointercancel = screen.onpointerup = (e) => {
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
  if (e.target === screen) {
    if (e.code === "Enter") {
      send("paint", { x: innerWidth / 2, y: innerHeight / 2 });
      e.preventDefault();
    }
    if (e.code === "Equal" || e.code === "Minus")
      send("zoom", {
        x: innerWidth / 2,
        y: innerHeight / 2,
        f: e.code === "Equal" ? 1.35 : 1 / 1.35,
      });
  }
  keys.add(e.code);
  if (e.code === "Space" && e.target === document.body) e.preventDefault();
};
window.onkeyup = (e) => keys.delete(e.code);
window.onblur = () => keys.clear();
function move() {
  const held = (a: string, b: string) => Number(keys.has(a) || keys.has(b));
  const x = held("KeyA", "ArrowLeft") - held("KeyD", "ArrowRight"),
    y = held("KeyW", "ArrowUp") - held("KeyS", "ArrowDown");
  if (x || y) send("pan", { x: x * 8, y: y * 8 });
  requestAnimationFrame(move);
}
move();
