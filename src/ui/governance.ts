import { rules, type Laws } from "../sim/registry/laws";
import { relations } from "../sim/registry/tools";
import { defaultView, type ViewOptions } from "../render/atmosphere";
import { ages } from "../sim/registry/ages";
import { english, tr, local } from "./language";
import { icon } from "./icons";

const el = (id: string) => document.getElementById(id)!;
type Send = (action: string, data?: object) => void;
const select = (id: string) => el(id) as HTMLSelectElement;
const dialog = (id: string) => el(id) as HTMLDialogElement;
function toggle(
  group: string,
  id: string,
  title: string,
  hint: string,
  change: (value: boolean) => void,
) {
  const label = document.createElement("label"),
    text = document.createElement("span"),
    box = document.createElement("input");
  text.textContent = title;
  if (hint) {
    const description = document.createElement("small");
    description.textContent = hint;
    text.append(description);
  }
  box.id = id;
  box.type = "checkbox";
  box.checked = true;
  box.onchange = () => change(box.checked);
  label.append(text, box);
  el(group).append(label);
  return box;
}
export function preferences(send: Send) {
  const view = { ...defaultView };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches)
    view.motion = false;
  const fields: [keyof ViewOptions, string, string][] = [
    ["detail", "Детальные текстуры", "Detailed textures"],
    ["motion", "Движение и эффекты", "Motion and effects"],
    ["night", "День и ночь", "Day and night"],
    ["clouds", "Облака и осадки", "Clouds and precipitation"],
    ["labels", "Названия городов", "Town labels"],
    ["grid", "Координатная сетка", "Coordinate grid"],
    [
      "pauseHazards",
      "Пауза при запуске катастрофы",
      "Pause when starting a disaster",
    ],
  ];
  // A player can block browser storage without losing access to the game.
  try {
    const values = JSON.parse(localStorage.getItem("pixelworld.view") ?? "{}");
    for (const [key] of fields)
      if (typeof values?.[key] === "boolean") view[key] = values[key];
  } catch {}
  for (const [key, ru, en] of fields) {
    const input = toggle(
      "viewOptions",
      "view-" + key,
      local(ru, en),
      "",
      (value) => {
        view[key] = value;
        send("view", { view });
        try {
          localStorage.setItem("pixelworld.view", JSON.stringify(view));
        } catch {}
      },
    );
    input.checked = view[key];
  }
  const switches = new Map<string, HTMLInputElement>();
  for (const [key, ru, en, hru, hen] of rules) {
    switches.set(
      key,
      toggle("laws", "law-" + key, local(ru, en), local(hru, hen), (value) =>
        send("law", { key, value }),
      ),
    );
  }
  el("prefs").onclick = () => dialog("settings").showModal();
  el("rules").onclick = () => dialog("constitution").showModal();
  el("allLaws").onclick = () => {
    send("allLaws");
  };
  const age = select("age");
  ages.forEach((a, k) => age.add(new Option(a.name[+english], String(k))));
  age.onchange = () => send("age", { kind: age.selectedIndex });
  const sync = (laws: Laws | undefined, now?: number) => {
    if (now !== undefined && document.activeElement !== age) age.selectedIndex = now;
    if (laws) for (const [key] of rules) switches.get(key)!.checked = laws[key];
  };
  const shortcuts = [
    [
      "Исследование",
      "Exploration",
      "Нажмите на флаг поселения, чтобы открыть его карточку. Надпись «Эпохи» открывает науку, налоги и приоритеты державы. На мини-карте можно выбрать точку для путешествия.",
      "Select a town banner to inspect it. Eras opens research, taxes and priorities. Drag across the minimap to travel.",
    ],
    [
      "Реки и урожай",
      "Rivers and crops",
      "Поставьте исток на возвышенности. Проложите мост для пешеходов. Луга у воды, мельницы и пчёлы помогают полям плодоносить. Дождь и засуху можно вызвать вручную.",
      "Place a spring on a hill. Build a bridge to let people cross. Water, windmills and bees improve yields. Create rain or drought with the Powers tools.",
    ],
    [
      "Вода и дамбы",
      "Water and levees",
      "Выберите реку или море для наводнения. Волна затопит соседние низины и спадёт, оставив влажную почву. Замкнутая дамба защищает город. При падении метеорита в воду возникает цунами.",
      "Start a flood on a river or sea. Water spreads into connected lowlands and recedes, leaving moist soil. Surround a town with levees to protect it. A meteor landing in water creates a tsunami.",
    ],
    [
      "Карта угроз",
      "Hazard map",
      "Во время бедствия нажмите V. Карта покажет, кому грозит опасность. На паузе видны границы разлива и путь вихря. Дамбу можно провести вручную. Кнопка лагеря установит палатки на сухом месте. Откройте карту угроз снова, чтобы позвать союзников. В настройках можно включить паузу при запуске катастрофы.",
      "Press V during a disaster to check who is exposed. Pausing reveals flood boundaries and cyclone tracks. Draw a levee or use the camp button to deploy tents on dry ground. Open the hazard map again to request allied aid. Settings can pause the game when you start a disaster.",
    ],
    [
      "Сценарии",
      "Scenarios",
      "В «Новом мире» выберите готовую историю. Время остановлено, пока вы готовитесь. Нажмите G или на название истории, чтобы увидеть три цели и советы. Клавиши [ и ] переключают города. Цели сохраняются вместе с миром. После победы игра продолжается.",
      "Choose a scenario in New World. Time starts paused. Press G or the title for three goals and tips. Use [ and ] to switch towns. Your world saves its objectives and stays playable after you finish.",
    ],
    [
      "Управление",
      "Controls",
      "P ставит мир на паузу. На паузе доступен один шаг. H скрывает и возвращает интерфейс. Home показывает всю карту. Esc возвращает инспектор. Строку кистей можно прокручивать колесом.",
      "P pauses time and unlocks single steps. H hides or restores the controls. Home fits the world. Esc returns to Inspect. Scroll the brush row with the mouse wheel.",
    ],
    [
      "Страховка",
      "Recovery",
      "Ctrl+Z возвращает весь мир к моменту перед действием и останавливает время. Ctrl+Y повторяет его. В памяти до 12 действий, всего до 32 МиБ. Новое действие удаляет повторы. При смене мира история сбрасывается. Для больших миров пользуйтесь архивом.",
      "Ctrl+Z restores the whole world before an edit and pauses time. Ctrl+Y redoes it. Up to 12 actions can be stored within 32 MiB. New edits clear redo. Changing worlds clears history. Use the archive for large worlds.",
    ],
    [
      "Каталог и фото",
      "Toolbox and photos",
      "F открывает поиск по инструментам. Звёздочка закрепляет кисть в начале списка. K делает снимок видимой карты в PNG без панелей. Проекты города находятся в Атласе (B).",
      "F opens tool search. Star a brush to pin it. K captures a PNG of the visible map without panels. Open the Atlas (B) for town projects.",
    ],
  ];
  for (const [ru, en, body, translation] of shortcuts) {
    const title = document.createElement("h3"),
      p = document.createElement("p");
    title.textContent = local(ru, en);
    p.textContent = local(body, translation);
    el("manual").append(title, p);
  }
  document.title = local("PixelWorld · Атлас", "PixelWorld · Atlas");
  return { view, sync };
}

type Realm = { id: number; name: string };
export function diplomacy(send: Send) {
  const panel = dialog("diplomacy"),
    from = select("fromRealm"),
    to = select("toRealm");
  let nations: Realm[] = [],
    ties: Record<string, number> = {},
    preferred: number | undefined;
  const buttons = relations.map((name, value) => {
    const b = document.createElement("button");
    b.append(icon(["Границы", "Парус", "Мир", "Война"][value], 19), tr(name));
    b.onclick = () => {
      if (from.value !== to.value && nations.length >= 2)
        send("treaty", { a: +from.value, b: +to.value, value });
    };
    el("relations").append(b);
    return b;
  });
  function refresh() {
    const a = Number(from.value),
      b = Number(to.value);
    const valid = nations.length >= 2 && a !== b;
    const id = ties[Math.min(a, b) + "/" + Math.max(a, b)] ?? 0;
    for (const [i, button] of buttons.entries()) {
      button.disabled = !valid;
      button.setAttribute("aria-pressed", String(valid && i === id));
    }
    el("currentTreaty").textContent = valid
      ? from.selectedOptions[0].text +
        "  ·  " +
        tr(relations[id]) +
        "  ·  " +
        to.selectedOptions[0].text
      : "";
    el("diplomacyHint").textContent = !valid
      ? local(
          "Нужны две державы. Разместите две группы поселенцев вдали друг от друга.",
          "Two realms are needed. Place two groups of settlers apart.",
        )
      : local(
          "Выберите отношения двух держав. Если самостоятельная дипломатия включена, позднее страны могут изменить решение.",
          "Choose relations for this pair. With independent diplomacy enabled, the realms can change course later.",
        );
  }
  function options(choose: boolean) {
    const oldA =
        choose && preferred !== undefined ? preferred : Number(from.value),
      oldB = Number(to.value);
    const a = nations.find((n) => n.id === oldA) ?? nations[0];
    const others = nations.filter((n) => n !== a);
    const b = others.find((n) => n.id === oldB) ?? others[0];
    const option = (n: Realm) => new Option(n.name, String(n.id));
    from.replaceChildren(...nations.map(option));
    to.replaceChildren(...others.map(option));
    if (a) from.value = String(a.id);
    if (b) to.value = String(b.id);
    from.disabled = to.disabled = nations.length < 2;
    refresh();
  }
  from.onchange = () => options(false);
  to.onchange = refresh;
  return {
    open() {
      options(true);
      panel.showModal();
    },
    sync(data: {
      realms?: Realm[];
      ties?: Record<string, number>;
      selected?: number;
    }) {
      if (data.realms) {
        nations = data.realms;
        preferred = data.selected;
      }
      if (data.ties) ties = data.ties;
      if (panel.open) {
        if (
          (data.realms &&
            [...from.options].some(
              (o, i) =>
                o.value !== String(nations[i]?.id) ||
                o.text !== nations[i]?.name,
            )) ||
          from.options.length !== nations.length
        )
          options(false);
        else refresh();
      }
    },
  };
}
