import { mark } from "./controls";
import { type Cursor } from "../app/rewind";
import type { tools } from "../sim/registry/tools";
import { catalog, hints, searchTools } from "./toolNotes";
import { icon } from "./icons";
import { download } from "./host";
import { english, local as l, tr } from "./language";
import "./workshop.css";

type ToolGroup = keyof typeof tools;
const byId = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const button = (id: string) => byId<HTMLButtonElement>(id);
const dialog = (id: string) => byId<HTMLDialogElement>(id);
function label(b: HTMLButtonElement, s: string) {
  b.title = s;
  b.setAttribute("aria-label", s);
}
export function workshop(
  send: (action: string) => void,
  pick: (group: ToolGroup, name: string) => void,
) {
  const storage = "pixelworld.pins";
  const saved = new Set<string>();
  try {
    const names = JSON.parse(localStorage.getItem(storage) ?? "[]");
    if (Array.isArray(names))
      for (const name of names)
        if (catalog.some((e) => e.name === name)) saved.add(name);
  } catch {}
  const finder = dialog("toolbox"),
    query = byId<HTMLInputElement>("toolQuery"),
    list = byId("toolMatches");
  const pins = button("pins"),
    open = button("findTool");
  open.append(icon("Инспектор", 23));
  label(open, l("Найти инструмент", "Find a tool") + " · F");
  query.placeholder = l("Например, река или метеорит", "Try river or meteor");
  let index = 0,
    stars = false;
  function move(next: number, scroll = true) {
    const rows = list.querySelectorAll<HTMLButtonElement>(".use-tool");
    rows[index]?.classList.remove("current");
    query.removeAttribute("aria-activedescendant");
    if (!rows.length) return;
    index = (next + rows.length) % rows.length;
    const b = rows[index];
    b.classList.add("current");
    query.setAttribute("aria-activedescendant", b.id);
    if (scroll) b.scrollIntoView({ block: "nearest" });
  }
  function render(keep = false) {
    const scroll = keep ? list.scrollTop : 0;
    list.replaceChildren();
    pins.setAttribute("aria-pressed", String(stars));
    mark(pins,"pinned");
    pins.replaceChildren(pins.firstElementChild!, " "+saved.size);
    label(pins, l("Только закреплённые", "Pinned only"));
    const matches = searchTools(query.value, saved, tr).filter(
      (t) => !stars || saved.has(t.name),
    );
    byId("resultCount").textContent = matches.length + " / " + catalog.length;
    for (const [i, { name, group }] of matches.entries()) {
      const row = document.createElement("div"),
        button = document.createElement("button"),
        star = document.createElement("button"),
        title = document.createElement("strong"),
        desc = document.createElement("span"),
        tag = document.createElement("small");
      button.className = "use-tool";
      button.id = "match-" + i;
      title.textContent = tr(name);
      tag.textContent = tr(group);
      desc.textContent = hints[name][+english];
      button.append(icon(name, 34), title, tag, desc);
      button.onclick = () => {
        finder.close();
        pick(group, name);
      };
      star.className = "pin";
      mark(star,saved.has(name) ? "pinned" : "pin");
      star.setAttribute("aria-pressed", String(saved.has(name)));
      label(
        star,
        (saved.has(name) ? l("Открепить", "Unpin") : l("Закрепить", "Pin")) +
          " · " +
          tr(name),
      );
      star.onclick = () => {
        if (saved.has(name)) saved.delete(name);
        else saved.add(name);
        try {
          localStorage.setItem(storage, JSON.stringify([...saved]));
        } catch {}
        render(true);
        query.focus({ preventScroll: true });
      };
      row.append(button, star);
      list.append(row);
    }
    if (!matches.length) {
      const p = document.createElement("p");
      p.textContent =
        stars && !saved.size
          ? l(
              "Нажмите ★ ещё раз и закрепите нужные кисти звёздочкой.",
              "Choose ★ again and star any tool to pin it.",
            )
          : l(
              "Попробуйте другое слово или снимите фильтр.",
              "Try another word or clear the filter.",
            );
      list.append(p);
    }
    move(0, false);
    list.scrollTop = scroll;
  }
  open.onclick = () => {
    query.value = "";
    stars = false;
    finder.showModal();
    render();
    query.focus();
  };
  pins.onclick = () => {
    stars = !stars;
    render();
    query.focus();
  };
  query.oninput = () => render();
  query.onkeydown = (e) => {
    if (e.isComposing) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      move(index + (e.key === "ArrowUp" ? -1 : 1));
    }
    if (e.key === "Enter") {
      e.preventDefault();
      list.querySelector<HTMLButtonElement>(".current")?.click();
    }
  };
  const undo = button("undo"),
    redo = button("redo");
  undo.onclick = () => send("undo");
  redo.onclick = () => send("redo");
  const state = (points: Cursor) => {
    for (const [b, p, word, chord] of [
      [undo, points.undo, tr("Отменить"), "Ctrl+Z"],
      [redo, points.redo, tr("Повторить"), "Ctrl+Y"],
    ] as const) {
      b.hidden = !p;
      if (p)
        label(
          b,
          word +
            " · " +
            tr(p.label) +
            " · " +
            tr("Год") +
            " " +
            (1 + Math.floor(p.tick / 160)) +
            " · " +
            chord +
            " (" +
            p.count +
            ")",
        );
    }
  };
  const shot = dialog("picture"),
    image = byId<HTMLImageElement>("photoView"),
    link = byId<HTMLAnchorElement>("photoSave"),
    details = byId("photoInfo");
  const capture = () => {
    if (dialog("settings").open) dialog("settings").close();
    if (shot.open) return;
    image.hidden = link.hidden = true;
    details.textContent = l("Готовим снимок…", "Preparing image…");
    shot.showModal();
    send("photo");
  };
  button("capture").onclick = capture;
  button("cleanShot").onclick = capture;
  shot.onclose = () => {
    if (image.hasAttribute("src")) URL.revokeObjectURL(image.src);
    image.removeAttribute("src");
    link.removeAttribute("href");
  };
  const photo = (data?: {
    blob: Blob;
    width: number;
    height: number;
    seed: number;
    tick: number;
  }) => {
    if (!shot.open) return;
    if (!data) {
      details.textContent = l(
        "Не удалось сделать снимок.",
        "Could not take a snapshot.",
      );
      return;
    }
    const { blob, width, height, seed, tick } = data;
    link.href = image.src = URL.createObjectURL(blob);
    link.download = "PixelWorld-" + seed + "-" + tick + ".png";
    link.onclick = (e) => {
      if (!window.PixelHost) return;
      e.preventDefault();
      void download(blob, link.download).then((place) => {
        details.textContent = l("Снимок сохранён · ", "Picture saved · ") + place;
      }, (error) => (details.textContent = String(error)));
    };
    image.hidden = link.hidden = false;
    details.textContent =
      width +
      " × " +
      height +
      " · " +
      tr("Год") +
      " " +
      (1 + Math.floor(tick / 160));
  };
  return { state, photo, capture };
}
