import { mark } from "./controls";
import { tr, local, english } from "./language";
import { stories, storyById, type StoryId } from "../sim/registry/stories";
import { eras, modes } from "../sim/registry/eras";
import { routeColors } from "../render/corridors";
import { layers, relations } from "../sim/registry/tools";
import { materials } from "../sim/registry/materials";
import { biomes } from "../sim/registry/biomes";
import { sizes, templates, type WorldConfig } from "../sim/world/world";
import { icon } from "./icons";
import { moodColors, moods } from "../sim/daily";

export type Raster = {
  buf: Uint8ClampedArray;
  cols: number;
  rows: number;
  w: number;
  h: number;
};
type Point = { x: number; y: number };
type Marker = [number, number, string];
type Send = (action: string, data?: object) => void;
const byId = (id: string) => document.getElementById(id)!;
const field = (id: string) => byId(id) as HTMLInputElement;
const number = (id: string) => Number(field(id).value);
const canvas = (id: string) => byId(id) as HTMLCanvasElement;
const rect = (c: HTMLCanvasElement, r: Raster) => {
  const scale = Math.min(c.width / r.w, c.height / r.h);
  const w = Math.max(1, Math.round(r.w * scale)),
    h = Math.max(1, Math.round(r.h * scale));
  return {
    x: Math.floor((c.width - w) / 2),
    y: Math.floor((c.height - h) / 2),
    w,
    h,
  };
};
export const sheetOf = raster;
function raster(r: Raster) {
  const sheet = document.createElement("canvas");
  sheet.width = sheet.height = 256;
  const ctx = sheet.getContext("2d")!;
  const img = ctx.createImageData(256, 256);
  img.data.set(r.buf);
  ctx.putImageData(img, 0, 0);
  return sheet;
}
function paint(c: HTMLCanvasElement, r: Raster, sheet: HTMLCanvasElement) {
  const ctx = c.getContext("2d")!,
    { x, y, w, h } = rect(c, r);
  ctx.fillStyle = "#0c2134";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = "#183349";
  for (let u = 5; u < c.width; u += 12)
    for (let v = 5; v < c.height; v += 12) ctx.fillRect(u, v, 1, 1);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sheet, 0, 0, r.cols, r.rows, x, y, w, h);
  return ctx;
}
export function minimap(send: Send) {
  const c = canvas("mini"),
    toggle = byId("foldMap"),
    legend = byId("legend");
  const small = matchMedia("(max-width:900px), (max-height:590px)");
  let folded = small.matches;
  let image: Raster | undefined,
    sheet: HTMLCanvasElement | undefined,
    markers: Marker[] = [],
    bounds: Point[] = [];
  const draw = () => {
    if (!image || !sheet || folded) return;
    const ctx = paint(c, image, sheet);
    const { x, y, w, h } = rect(c, image);
    const u = (n: number) => x + Math.round((n * w) / image!.w),
      v = (n: number) => y + Math.round((n * h) / image!.h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    for (const [a, b, color] of markers) {
      ctx.fillStyle = "#06192c";
      ctx.fillRect(u(a) - 2, v(b) - 2, 5, 5);
      ctx.fillStyle = color;
      ctx.fillRect(u(a) - 1, v(b) - 1, 3, 3);
    }
    if (bounds.length) {
      const [a, b] = bounds;
      const left = Math.max(x, u(a.x)),
        top = Math.max(y, v(a.y)),
        right = Math.min(x + w, u(b.x)),
        bottom = Math.min(y + h, v(b.y));
      const width = Math.max(2, right - left - 1),
        height = Math.max(2, bottom - top - 1);
      ctx.strokeStyle = "#0c274399";
      ctx.lineWidth = 3;
      ctx.strokeRect(left + 0.5, top + 0.5, width, height);
      ctx.strokeStyle = "#fff5d5";
      ctx.lineWidth = 1;
      ctx.strokeRect(left + 0.5, top + 0.5, width, height);
    }
    ctx.restore();
  };
  const fold = () => {
    byId("miniFrame").hidden = byId("coords").hidden = folded;
    byId("mapPanel").classList.toggle("folded", folded);
    mark(toggle, folded ? "down" : "up");
    toggle.setAttribute("aria-expanded", String(!folded));
    draw();
  };
  toggle.onclick = () => {
    folded = !folded;
    fold();
  };
  small.onchange = () => {
    folded = small.matches;
    fold();
  };
  fold();
  function center(e: PointerEvent) {
    if (!image) return;
    const box = c.getBoundingClientRect(),
      { x, y, w, h } = rect(c, image);
    const u = (((e.clientX - box.left) * c.width) / box.width - x) / w,
      v = (((e.clientY - box.top) * c.height) / box.height - y) / h;
    if (u < 0 || v < 0 || u >= 1 || v >= 1) return;
    send("centre", { x: u * image.w, y: v * image.h });
  }
  c.onpointerdown = (e) => {
    c.setPointerCapture(e.pointerId);
    center(e);
  };
  c.onpointermove = (e) => {
    if (c.hasPointerCapture(e.pointerId)) center(e);
  };
  c.onkeydown = (e) => {
    if (image && e.code === "Enter") {
      send("centre", { x: image.w / 2, y: image.h / 2 });
      e.preventDefault();
    }
  };
  layers.forEach((s, i) => byId("layer").append(new Option(tr(s), String(i))));
  function updateLegend() {
    const pairs: Record<number, string[][]> = {
      2: relations.map((name, i) => [
        name,
        ["#d5cfbe", "#ffcf66", "#74ffd5", "#ff5050"][i],
      ]),
      3: [["Заселено", "#ff882b"]],
      4: biomes.map((b) => [b.name, b.color]),
      5: [
        ["Холодно", "#375997"],
        ["Жарко", "#e15133"],
      ],
      6: [
        ["Сухо", "#e5bb62"],
        ["Влажно", "#1e689a"],
      ],
      7: [6, 12, 13, 14, 18, 25].map((i) => [
        materials[i].name,
        materials[i].color,
      ]),
      8: [
        local("Караван", "Caravan"),
        modes[1][+english],
        modes[2][+english],
        modes[3][+english],
        local("Судно", "Ship"),
      ].map((name, i) => [name, routeColors[i]]),
      12: moods.map((m, i) => [m[+english], moodColors[i]]),
      9: [
        ["Низко", "#519764"],
        ["Высоко", "#fcfaec"],
      ],
      10: [
        ["Мало", "#995c47"],
        ["Много", "#9fe253"],
      ],
    };
    const entries = pairs[number("layer")] ?? [];
    legend.hidden = !entries.length;
    legend.replaceChildren(
      ...entries.map(([name, color]) => {
        const span = document.createElement("span"),
          swatch = document.createElement("i");
        swatch.style.backgroundColor = color;
        span.append(swatch, tr(name));
        return span;
      }),
    );
  }
  byId("layer").addEventListener("change", updateLegend);
  return (data: {
    map?: Raster;
    bounds?: Point[];
    markers?: Marker[];
    reset?: WorldConfig;
  }) => {
    if (data.reset) {
      markers = [];
      image = undefined;
      bounds = [];
    }
    if (data.map) {
      image = data.map;
      sheet = raster(image);
    }
    if (data.bounds) bounds = data.bounds;
    if (data.markers) markers = data.markers;
    if (data.map || data.markers || data.bounds) draw();
  };
}
export function worlds(
  send: Send,
  current: () => WorldConfig,
  prepare: (story: boolean) => void,
) {
  const form = byId("form") as HTMLFormElement,
    modal = byId("world") as HTMLDialogElement;
  const counts = [0, 2, 6, 12, 24];
  const brief = byId("brief"),
    starts = byId("starts");
  let selected: StoryId | undefined;
  const buttons = new Map<StoryId | undefined, HTMLButtonElement>();
  const mode = (id?: StoryId) => {
    selected = id;
    for (const [k, b] of buttons)
      b.setAttribute("aria-pressed", String(k === id));
    const s = storyById(id);
    form.classList.toggle("planned", !!s);
    for (const el of form.querySelectorAll<
      HTMLInputElement | HTMLSelectElement
    >("#worldBody input,#worldBody select"))
      el.disabled = !!s;
    brief.hidden = !s;
    if (s) {
      const caption = document.createElement("h3"),
        about = document.createElement("p"),
        goals = document.createElement("ol");
      caption.textContent = s.title[+english];
      about.textContent = s.intro[+english];
      for (const goal of s.goals) {
        const li = document.createElement("li");
        li.textContent = goal.name[+english];
        li.title = goal.tip[+english];
        goals.append(li);
      }
      const tip = document.createElement("small");
      tip.textContent = local(
        "Начало на паузе. Нажмите на название сценария в игре, чтобы увидеть подсказки.",
        "Starts paused. Select the scenario title during play for hints.",
      );
      brief.replaceChildren(caption, about, goals, tip);
    }
    preview();
  };
  function choose(name: string, art: string, id?: StoryId) {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.story = id ?? "custom";
    b.append(icon(art, 26), name);
    b.onclick = () => mode(id);
    buttons.set(id, b);
    starts.append(b);
  }
  choose(local("Свой мир", "Custom"), "Атлас");
  for (const s of stories) choose(s.title[+english], s.icon, s.id);
  const choices = (id: string, entries: (string | number)[]) =>
    entries.forEach((v, i) =>
      byId(id).append(new Option(tr(String(v)), String(i))),
    );
  choices("population", ["Без людей", ...counts.slice(1)]);
  choices("template", templates);
  choices("preset", [...sizes, "Свой"]);
  const config = () => ({
    width: number("width"),
    height: number("height"),
    seed: number("seed"),
    template: number("template"),
    startEra: number("startEra"),
    rich: true,
  });
  let timer = 0,
    token = 0;
  function preview() {
    clearTimeout(timer);
    token++;
    if (!form.checkValidity()) return;
    const s = storyById(selected);
    const a = s?.config ?? config();
    byId("mapNote").textContent = s
      ? a.width +
        " × " +
        a.height +
        " · " +
        tr(templates[a.template]) +
        " · " +
        (s.id === "flood"
          ? local("Пять поселений", "Five towns")
          : eras[a.startEra][+english])
      : a.template === 6
        ? a.width !== a.height * 2
          ? local(
              "Чтобы сохранить пропорции Земли, сделайте ширину вдвое больше высоты.",
              "Earth looks best when width is twice the height.",
            )
          : local(
              "География Земли · Natural Earth и GEBCO 2025. Государства и климат игровые.",
              "Geography · Natural Earth and GEBCO 2025. Countries and climate are simulated.",
            )
        : local("Число клеток", "Pixels") +
          " · " +
          (a.width * a.height).toLocaleString(local("ru", "en")) +
          "  ·  " +
          tr(templates[a.template]);
    timer = window.setTimeout(() => {
      if (modal.open) send("preview", { config: a, token });
    }, 100);
  }
  const preset = () => {
    const a = config();
    field("preset").value = String(
      sizes.includes(a.width) &&
        a.width === a.height * (a.template === 6 ? 2 : 1)
        ? sizes.indexOf(a.width)
        : sizes.length,
    );
    preview();
  };
  for (const id of ["width", "height", "seed"]) field(id).oninput = preset;
  field("preset").onchange = () => {
    const w = sizes[number("preset")];
    if (!w) return;
    field("width").value = String(w);
    field("height").value = String(number("template") === 6 ? w / 2 : w);
    preview();
  };
  function changeTemplate() {
    const k = number("template");
    if (k === 6) {
      field("width").value = "1440";
      field("height").value = "720";
      field("population").value = "3";
    } else if (
      field("width").value === "1440" &&
      field("height").value === "720"
    ) {
      field("width").value = field("height").value = "512";
      field("population").value = "2";
    }
    preset();
  }
  field("template").onchange = changeTemplate;
  for (const [id, k] of [
    ["globe", 6],
    ["valley", 7],
  ] as const) {
    byId(id).prepend(icon(k === 6 ? "Мирок" : "Исток", 20));
    byId(id).onclick = () => {
      field("template").value = String(k);
      changeTemplate();
    };
  }
  byId("dice").onclick = () => {
    field("seed").value = String(crypto.getRandomValues(new Uint32Array(1))[0]);
    preview();
  };
  byId("new").onclick = () => {
    const a = current();
    for (const key of ["width", "height", "seed", "template"] as const)
      field(key).value = String(a[key]);
    field("startEra").value = String(a.startEra ?? 0);
    field("population").value = a.template === 6 ? "3" : "2";
    field("wild").checked = true;
    field("mixed").checked = a.template !== 6;
    modal.showModal();
    modal.scrollTop = 0;
    mode();
    preset();
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    prepare(!!selected);
    send("reset", {
      story: selected,
      config: storyById(selected)?.config ?? config(),
      people: counts[number("population")],
      wild: field("wild").checked,
      mixed: field("mixed").checked,
    });
    modal.close();
  };
  return (r: Raster, id: number) => {
    if (id === token && modal.open) paint(canvas("preview"), r, raster(r));
  };
}
