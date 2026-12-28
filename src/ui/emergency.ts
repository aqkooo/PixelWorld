import type { Warning } from "../sim/forecast";
import { icon } from "./icons";
import { local, tr } from "./language";

const el = (id: string) => document.getElementById(id)!;
export function emergency(
  send: (name: string, data?: object) => void,
  pause: (name: string) => void,
) {
  const panel = el("forecast") as HTMLDialogElement,
    list = el("riskList"),
    alarm = el("alarm");
  const label = local("Карта угроз", "Hazard map");
  alarm.append(icon("Спасатели", 22), label);
  alarm.title = label + " · V";
  el("riskTitle").textContent = local("Служба спасения", "Emergency services");
  el("riskIntro").textContent = local(
    "Время остановлено. Прогноз учитывает текущий рельеф и положение жителей. После выбора действия игра останется на паузе.",
    "Time is frozen. Estimates use current terrain and resident positions. Selecting an action keeps the game paused.",
  );
  alarm.onclick = () => {
    list.textContent = local("Расчёт прогноза…", "Calculating…");
    el("riskLegend").textContent = "";
    panel.showModal();
    panel.scrollTop = 0;
    send("forecast");
  };
  return (entries: Warning[]) => {
    if (!panel.open) return;
    list.replaceChildren();
    if (!entries.length)
      list.textContent = local("Угроз больше нет.", "No active hazards.");
    for (const a of entries) {
      const row = document.createElement("article"),
        heading = document.createElement("h3"),
        badge = document.createElement("b"),
        stats = document.createElement("p"),
        town = document.createElement("p"),
        actions = document.createElement("div");
      heading.append(icon(a.name, 28), tr(a.name));
      badge.textContent =
        a.delay < 0
          ? local("Вне суши", "Offshore")
          : a.delay === 0
            ? local("Сейчас", "Active")
            : (a.water
                ? local("До воды ", "Flood in ")
                : local("До удара ", "Impact in ")) +
              a.delay +
              local(" такт.", " ticks");
      heading.append(badge);
      town.textContent = a.towns.length
        ? a.towns.slice(0, 3).join(" · ") +
          (a.towns.length > 3 ? " +" + (a.towns.length - 3) : "")
        : "X " + a.x + "  Y " + a.y;
      stats.textContent =
        local("В зоне риска  ·  ", "Exposed  ·  ") +
        a.people +
        local(" чел.   ·   ", " people   ·   ") +
        a.houses +
        local(" зд.", " buildings") +
        (a.water
          ? "   ·   " + a.cells + local(" кл.", " tiles")
          : a.impacts > 1
            ? "   ·   " + a.impacts + local(" целей", " impacts")
            : "");
      actions.className = "row";
      function button(text: string, name = "Инспектор", camp = false) {
        const b = document.createElement("button");
        if (name !== "Инспектор" || camp)
          b.append(icon(camp ? "Полевой лагерь" : name, 20));
        b.append(text);
        if (camp) b.className = "deploy";
        b.onclick = () => {
          pause(name);
          panel.close();
          send(
            "focusRisk",
            camp
              ? {
                  x: a.camp!.x,
                  y: a.camp!.y,
                  town: a.town,
                  range: 15,
                  camp: true,
                }
              : { x: a.x, y: a.y, range: a.range },
          );
        };
        actions.append(b);
      }
      button(local("На карте", "Locate"));
      if (a.water) button(tr("Дамба"), "Дамба");
      button(tr("Эвакуация"), "Эвакуация");
      button(tr("Спасатели"), "Спасатели");
      if (a.camp)
        button(
          local("Разбить лагерь · ", "Set up camp · ") + a.towns[0],
          "Инспектор",
          true,
        );
      else if (a.deployed) {
        const b = document.createElement("button");
        b.className = "deploy";
        b.append(
          icon("Полевой лагерь", 20),
          a.relief === "ready"
            ? local("Запросить помощь · ", "Request relief · ")
            : a.relief === "sent"
              ? local("Помощь в пути · ", "Relief en route · ")
              : local("К лагерю · ", "Locate camp · "),
          a.towns[0],
        );
        b.onclick = () => {
          pause("Инспектор");
          panel.close();
          send("focusRisk", { ...a.deployed, range: 15 });
          if (a.relief === "ready")
            send("convoy", { emergency: true, town: a.town });
        };
        actions.append(b);
      }
      row.append(heading, town, stats, actions);
      list.append(row);
    }
    const legend = [];
    if (entries.some((a) => a.water))
      legend.push(
        local(
          "Бирюзовый контур отмечает зону разлива. Оранжевые клетки уйдут под воду в ближайшие восемь тактов. Проведите дамбу поперёк потока, и прогноз обновится.",
          "A cyan outline marks the flood zone. Orange tiles flood within eight ticks. Draw a levee across the flow to update the forecast.",
        ),
      );
    if (entries.some((a) => a.name === "Вихрь"))
      legend.push(
        local(
          "Пунктир указывает путь вихря, полоса показывает зону ветра.",
          "Dashes trace the cyclone path. The band marks its reach.",
        ),
      );
    if (entries.some((a) => a.camp))
      legend.push(
        local(
          "Кнопка лагеря ставит палатки вне зоны риска. Откройте карту угроз ещё раз, чтобы запросить помощь.",
          "The camp button deploys tents outside the predicted footprint. Reopen this map to request relief.",
        ),
      );
    if (entries.some((a) => a.name === "Чёрная дыра"))
      legend.push(
        local(
          "Внешнее кольцо показывает область притяжения. Внутреннее отмечает границу разрушений.",
          "The outer ring marks gravitational pull. The inner ring shows the destruction radius.",
        ),
      );
    el("riskLegend").textContent = legend.join(" ");
  };
}
