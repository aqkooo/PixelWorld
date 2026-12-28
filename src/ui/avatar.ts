import type { AvatarReport } from "../sim/avatar";
import { deeds } from "../sim/avatar";
import { races } from "../sim/registry/races";
import { rank } from "../sim/heroes";
import { supplies } from "../sim/registry/services";
import { icon } from "./icons";
import { mark } from "./controls";
import { english, local as l, tr } from "./language";

const art = ["Инспектор", "Кара", "Дождь", "Лес", "Скалы", "Ягоды", "Тропа", "Лекарство", "Исцеление", "Плодородие"];
type Send = (action: string, data?: object) => void;
// The panel that replaces the toolbar while the player lives as a resident.
export function body(send: Send, note: (text: string) => void, wake: () => void) {
  const make = (tag: string, id = "") => {
    const e = document.createElement(tag);
    if (id) e.id = id;
    return e;
  };
  const panel = make("section", "body");
  panel.className = "panel";
  panel.hidden = true;
  const who = make("div", "bodyWho"),
    name = make("strong"),
    state = make("span"),
    gauge = make("div", "bodyHealth"),
    fill = make("i");
  gauge.append(fill);
  who.append(name, state, gauge);
  const act = make("button", "bodyAct") as HTMLButtonElement,
    call = make("button", "bodyCall") as HTMLButtonElement,
    exit = make("button", "bodyExit") as HTMLButtonElement;
  const actText = make("span"),
    actArt = make("b");
  act.append(actArt, actText);
  call.append(icon("Границы", 32));
  call.title = l("Клич: соседи идут за вами · Q", "Rally: neighbours follow you · Q");
  call.setAttribute("aria-label", call.title);
  exit.title = l("Выйти из тела · Esc", "Leave the body · Esc");
  exit.setAttribute("aria-label", exit.title);
  mark(exit, "close");
  act.onclick = () => send("deed");
  call.onclick = () => send("rally");
  exit.onclick = () => send("leaveBody");
  panel.append(who, act, call, exit);
  document.body.append(panel);
  let self: AvatarReport | undefined,
    shown = -1,
    taught = false;
  return {
    get active() {
      return !!self;
    },
    act: () => act.click(),
    call: () => call.click(),
    leave: () => exit.click(),
    update(a: AvatarReport | null) {
      const fresh = a && a.id !== self?.id;
      const died = a?.fallen && !self?.fallen;
      self = a ?? undefined;
      panel.hidden = !a;
      document.body.classList.toggle("living", !!a);
      if (!a) return;
      if (fresh) {
        wake();
        if (!taught)
          note(
            matchMedia("(pointer: coarse)").matches
              ? l("Коснитесь места, чтобы идти туда. Держите палец, чтобы вести.", "Tap a place to walk there. Hold to steer.")
              : l("WASD или щелчок: идти · E: действие · Q: клич · Esc: выйти", "WASD or click: walk · E: act · Q: rally · Esc: leave"),
          );
        taught = true;
      }
      name.textContent = a.name;
      state.textContent = [
        a.fallen ? l("Погиб", "Fallen") : races[a.race].name[+english],
        tr(a.town),
        a.ruler && l("Правитель", "Ruler"),
        a.sick === 2 ? l("Укушен, лечитесь дома", "Bitten, go home to heal") : a.sick && l("Болеет", "Ill"),
        a.hungry && l("Голод", "Hungry"),
        a.cargo && l("Несёт: ", "Carrying: ") + supplies[a.cargo - 1][+english],
        a.hero && rank(a.hero.fame)[english ? 2 : 1] + " " + a.hero.fame,
        a.felled && l("Побед: ", "Victories: ") + a.felled,
      ]
        .filter(Boolean)
        .join(" · ");
      fill.style.width = a.hp + "%";
      gauge.title = a.hp + "/100";
      if (shown !== a.deed) {
        shown = a.deed;
        actArt.replaceChildren(icon(art[a.deed], 32));
        actText.textContent = tr(deeds[a.deed]);
      }
      act.disabled = a.fallen || a.deed === 0;
      act.classList.toggle("highlight", a.deed === 1);
      call.disabled = a.fallen || a.call === 0;
      call.classList.toggle("on", a.call === 2);
      if (died)
        note(l(a.name + " больше не с нами. Выйдите из тела и выберите другого.", a.name + " is gone. Leave the body and choose another."));
    },
  };
}
