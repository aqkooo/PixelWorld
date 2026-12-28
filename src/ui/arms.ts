import type { TownReport } from "../sim/almanac";
import { emblems, ink, paints } from "../sim/registry/heraldry";
import { english, tr, local as l } from "./language";
import type { Send } from "./reports";

const el = (id: string) => document.getElementById(id)!;
// A shield of 12 × 13 pixels with the emblem in the middle.
export function shield(target: HTMLCanvasElement, emblem: number, color: string) {
  target.width = 12;
  target.height = 13;
  const ctx = target.getContext("2d")!;
  const shape = (inset: number, tone: string) => {
    ctx.fillStyle = tone;
    ctx.fillRect(inset, inset, 12 - 2 * inset, 9 - inset);
    ctx.fillRect(inset + 1, 9, 10 - 2 * inset, 2 - inset);
    ctx.fillRect(inset + 3, 11 - inset, 6 - 2 * inset, 2);
  };
  shape(0, "#15171a");
  shape(1, color);
  ctx.fillStyle = ink(color);
  emblems[emblem].rows.forEach((row, y) => {
    for (let x = 0; x < 8; x++) if (row[x] === "#") ctx.fillRect(x + 2, y + 2, 1, 1);
  });
  return target;
}
export function heraldry(send: Send) {
  const box = el("heraldry") as HTMLDialogElement,
    view = el("armsView") as HTMLCanvasElement;
  let town: TownReport | undefined;
  const signs = emblems.map((a, k) => {
    const b = document.createElement("button"),
      art = document.createElement("canvas");
    art.className = "arms";
    art.setAttribute("aria-hidden", "true");
    b.append(art);
    b.title = a.name[+english];
    b.setAttribute("aria-label", b.title);
    b.onclick = () => send("arms", { town: town!.id, emblem: k });
    return b;
  });
  const tones = paints.map((color, k) => {
    const b = document.createElement("button"),
      swatch = document.createElement("i");
    swatch.style.background = color;
    b.append(swatch);
    b.setAttribute("aria-label", tr("Цвет") + " " + (k + 1));
    b.onclick = () => send("arms", { town: town!.id, paint: k });
    return b;
  });
  el("armsEmblems").append(...signs);
  el("armsPaints").append(...tones);
  function sync(t: TownReport) {
    if (!box.open) return;
    town = t;
    shield(view, t.emblem, t.color);
    el("armsName").textContent = t.realm;
    signs.forEach((b, k) => {
      shield(b.firstElementChild as HTMLCanvasElement, k, t.color);
      b.setAttribute("aria-pressed", String(k === t.emblem));
    });
    const own = paints.includes(t.color);
    tones.forEach((b, k) => b.setAttribute("aria-pressed", String(own && paints[k] === t.color)));
    // The accessible palette overrides the colour on the map, so say why.
    const covered = (el("view-palette") as HTMLInputElement).checked;
    el("armsPaints").hidden = covered;
    el("armsNote").hidden = !covered;
    el("armsNote").textContent = l("Цвет сейчас задаёт палитра для дальтоников.", "The colour-blind palette sets the colour now.");
  }
  return {
    open(t: TownReport) {
      box.showModal();
      sync(t);
    },
    sync,
  };
}
