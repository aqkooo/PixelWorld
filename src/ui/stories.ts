import type { StoryReport } from "../sim/story";
import { storyById } from "../sim/registry/stories";
import { icon } from "./icons";
import { english, local } from "./language";
import type { tools } from "../sim/registry/tools";
const el = (id: string) => document.getElementById(id)!;
const lang = +english;

export function missions(actions: {
  town: (id: number) => void;
  open: (id: number, build: boolean) => void;
  trade: () => void;
  tool: (group: keyof typeof tools, name: string) => void;
  resume: () => void;
  speed: () => number;
  note: (text: string) => void;
}) {
  const button = el("goalButton"),
    panel = el("goals") as HTMLDialogElement,
    heading = el("goalTitle"),
    list = el("goalList"),
    shortcuts = el("goalActions"),
    run = el("resumeStory");
  const caption = document.createElement("span"),
    count = document.createElement("b");
  caption.className = "caption";
  button.title = local("Цели сценария", "Scenario goals") + " · G";
  function siegeStatus(d: NonNullable<StoryReport>) {
    const b = d.siege;
    if (!b || !d.done.includes(-1)) return;
    el("goalStatus").textContent = !b.alive
      ? local("Город пал. Начните сценарий заново.", "City lost. Restart the scenario.")
      : [local("Волна ", "Wave ") + b.wave + "/3",
         local("Жители ", "Residents ") + b.alive,
         local("Камень ", "Stone ") + b.ammunition,
         b.next === null ? local("Титаны ", "Titans ") + b.remaining :
           local("До атаки ", "Next wave in ") + b.next].join(" · ");
  }
  let last: StoryReport = null;
  const target = (name: string, act: () => void, art?: string) => {
    const b = document.createElement("button");
    if (art) b.append(icon(art, 20));
    b.append(name);
    b.onclick = () => {
      panel.close();
      act();
    };
    shortcuts.append(b);
  };
  function render(d: NonNullable<StoryReport>) {
    const s = storyById(d.id)!;
    const all = !d.done.includes(-1);
    heading.replaceChildren(icon(s.icon, 30), s.title[lang]);
    el("goalIntro").textContent = all
      ? local(
          "Все цели достигнуты. Мир продолжает жить, можно играть дальше.",
          "All goals reached. Your world is still alive. Keep playing freely.",
        )
      : s.intro[lang];
    list.replaceChildren();
    for (const [i, goal] of s.goals.entries()) {
      const row = document.createElement("article"),
        title = document.createElement("strong"),
        score = document.createElement("b"),
        meter = document.createElement("progress"),
        hint = document.createElement("span");
      const done = d.done[i] >= 0;
      row.classList.toggle("completed", done);
      title.textContent = goal.name[lang];
      score.textContent = done
        ? local("✓ Год ", "✓ Year ") + (1 + Math.floor(d.done[i] / 160))
        : d.values[i] + " / " + goal.goal;
      hint.textContent = goal.tip[lang];
      meter.max = goal.goal;
      meter.value = done ? goal.goal : d.values[i];
      meter.setAttribute("aria-label", goal.name[lang]);
      row.append(title, score, meter, hint);
      list.append(row);
    }
    shortcuts.replaceChildren();
    if (d.place) {
      target("↗ " + d.place, () => actions.town(d.focus));
      target(
        s.id === "flood"
          ? local("Перепись", "Census")
          : local("Проекты", "Projects"),
        () => actions.open(d.focus, s.id !== "flood"),
        "Атлас",
      );
    }
    if (s.id === "flood") {
      target(
        local("Дамба", "Levee"),
        () => actions.tool("Земля", "Дамба"),
        "Дамба",
      );
      target(
        local("Лагерь", "Camp"),
        () => actions.tool("Жизнь", "Полевой лагерь"),
        "Полевой лагерь",
      );
    } else if (s.id === "sails" || s.id === "earth") {
      target(local("Торговые пути", "Trade routes"), actions.trade, "Парус");
    }
    if (s.id === "bastion") {
      target(local("Заморозить","Freeze"), () => actions.tool("Титаны","Ледяная печать"), "Ледяная печать");
      target(local("Кара","Smite"), () => actions.tool("Титаны","Кара"), "Кара");
    }
    if (s.id === "spark") target(local("Эпохи", "Eras"), () => el("timeline").click());
    if (s.id === "hearths" || s.id === "sails")
      target(
        local("Поселенцы", "Settlers"),
        () => actions.tool("Жизнь", "Поселенцы"),
        "Поселенцы",
      );
    el("goalStatus").textContent =
      local("Выполнено ", "Completed ") +
      d.done.filter((v) => v >= 0).length +
      " / " +
      s.goals.length;
    siegeStatus(d);
    run.textContent = actions.speed()
      ? local("Продолжить", "Resume")
      : local("Запустить время", "Start time");
  }
  run.onclick = () => {
    panel.close();
    actions.resume();
  };
  button.onclick = () => {
    if (!last || panel.open) return;
    render(last);
    panel.showModal();
  };
  return (d: StoryReport, reset = false) => {
    button.hidden = !d;
    if (!d) {
      if (panel.open) panel.close();
      last = null;
      return;
    }
    const s = storyById(d.id)!;
    const n = d.done.filter((t) => t >= 0).length;
    if (reset || last?.id !== d.id) {
      button.replaceChildren(icon(s.icon, 22), caption, count);
      caption.textContent = s.title[lang];
    } else if (n > last.done.filter((t) => t >= 0).length) {
      const i = d.done.findIndex((t, i) => t >= 0 && last!.done[i] < 0);
      actions.note(
        "✓ " +
          (n === s.goals.length
            ? local("Все цели достигнуты", "All goals reached")
            : s.goals[i].name[lang]),
      );
    }
    if (
      panel.open &&
      (reset ||
        !last ||
        d.done.join() != last.done.join() ||
        d.values.join() != last.values.join() ||
        d.place !== last.place)
    )
      render(d);
    if (panel.open) siegeStatus(d);
    const value = n === s.goals.length ? "✓" : n + "/" + s.goals.length;
    if (count.textContent !== value) count.textContent = value;
    button.classList.toggle("won", n === s.goals.length);
    last = d;
  };
}
