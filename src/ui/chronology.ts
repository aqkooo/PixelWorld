import {
  era,
  eras,
  priorities,
  economy,
  facilities,
  lastEra,
  taxes,
  government,
  governments,
  storageCapacity,
} from "../sim/registry/eras";
import { english, tr } from "./language";
import { projects } from "../sim/registry/projects";
import { stories } from "../sim/registry/stories";
const lang = +english;
type Realm = {
  id: number;
  name: string;
  policy: number;
  tax: number;
  knowledge: number;
  x: number;
  y: number;
  satellite: boolean;
  count: number;
  gold: number;
  e: ReturnType<typeof economy>;
  buildings: number[];
};
export function eventText(a: { type: number; msg: string }) {
  if (a.type === 9) {
    for (const s of stories)
      for (const goal of s.goals)
        if (a.msg === s.title[0] + " · " + goal.name[0])
          return s.title[lang] + " · " + goal.name[lang];
    return a.msg;
  }
  if (a.type === 7) {
    const project = projects.find((item) =>
      a.msg.endsWith(" · " + item.name[0]),
    );
    return project
      ? a.msg.slice(0, -project.name[0].length) + project.name[lang]
      : a.msg;
  }
  if (a.type !== 5) return tr(a.msg);
  return a.msg.replace(
    / · (\d+)$/,
    (_, id) => " · " + (eras[+id]?.[lang] ?? id),
  );
}
export function chronology(send: (action: string, data: object) => void) {
  const byId = (id: string) => document.getElementById(id)!;
  const panel = byId("ages") as HTMLDialogElement,
    select = byId("realm") as HTMLSelectElement,
    policy = byId("policy") as HTMLSelectElement,
    progress = byId("science") as HTMLProgressElement;
  const caption = document.createElement("span");
  caption.className = "caption";
  byId("timeline").replaceChildren(caption);
  let realms: Realm[] = [],
    preferred: number | undefined,
    signature = "";
  const label = (ru: string, en: string) => (english ? en : ru);
  select.setAttribute("aria-label", label("Государство", "Realm"));
  policy.setAttribute("aria-label", label("Приоритет", "Priority"));
  progress.setAttribute("aria-label", label("Исследования", "Research"));
  byId("locate").title = label("Показать столицу", "Locate capital");
  priorities.forEach((a, i) => policy.add(new Option(a[lang], String(i))));
  const tax = byId("tax") as HTMLSelectElement;
  tax.setAttribute("aria-label", label("Налоги", "Tax"));
  taxes.forEach((a, i) => tax.add(new Option(a[lang], String(i))));
  tax.onchange = () => {
    const n = current();
    if (n) {
      n.tax = Number(tax.value);
      send("tax", { nation: n.id, tax: n.tax });
    }
  };
  const rows = eras.map((a, i) => {
    const row = document.createElement("div"),
      name = document.createElement("strong"),
      hint = document.createElement("span");
    name.textContent = String(i + 1).padStart(2, "0") + "   " + a[lang];
    hint.textContent = a[2 + lang];
    row.append(name, hint);
    byId("road").append(row);
    return row;
  });
  const current = () => realms.find((n) => n.id === Number(select.value));
  function render(scroll = false) {
    const n = current(),
      id = n ? era(n.knowledge) : -1;
    tax.hidden = id < 4;
    if (n) tax.value = String(n.tax);
    byId("realmControls").hidden = !n;
    progress.hidden = !n;
    byId("ageTitle").textContent = n
      ? eras[id][lang]
      : label("История открытий", "Discovery timeline");
    rows.forEach(
      (row, i) => (row.className = i === id ? "now" : i < id ? "past" : ""),
    );
    if (!n) {
      byId("metrics").textContent = label(
        "Разместите поселенцев на суше.",
        "Place settlers on land.",
      );
      return;
    }
    progress.value = id === lastEra ? 100 : n.knowledge % 100;
    policy.value = String(n.policy);
    const e = n.e;
    const stats = [
      governments[government(id)][lang],
      label("Городов", "Cities") + " " + n.count,
      label("Казна", "Treasury") + " " + n.gold,
      n.satellite ? "🛰" : "",
      id === lastEra ? "2026" : progress.value + "% → " + eras[id + 1][lang],
    ];
    if (n.policy && id >= 4 && n.gold === 0)
      stats.push(
        label("Не хватает золота на приоритет", "Priority funding is short"),
      );
    if (id >= 4)
      stats.push(
        "\n" + label("Грамотность", "Literacy") + " " + e.literacy + "%",
        label("Поддержка", "Approval") + " " + e.approval + "%",
        label("Лечение", "Recovery") + " " + e.health + "%",
      );
    if (id >= 8)
      stats.push(
        "\n" + label("Столица · Уголь", "Capital · Coal") + " " + e.coal,
        label("Нефть", "Oil") + " " + e.oil,
        label("Энергия", "Power") + " " + e.power,
        id >= 15
          ? label("Заряд", "Battery") + " " + e.battery + "/" + storageCapacity
          : "",
        label("Смог", "Smog") + " " + e.smog + "%",
        label("Чипы", "Chips") + " " + e.chips,
        e.signal ? label("Сеть онлайн", "Online") : "",
        e.ai
          ? label("ИИ активен", "AI active")
          : id === lastEra
            ? label(
                "ИИ ждёт чипы, энергию или дата-центр",
                "AI needs chips, power or a data center",
              )
            : "",
      );
    byId("metrics").textContent =
      stats.filter(Boolean).join("  ") +
      "\n" +
      n.buildings.map((k) => facilities[k]?.[lang]).join(" · ");
    if (scroll) byId("road").scrollTop = rows[id].offsetTop;
  }
  byId("timeline").onclick = () => {
    if (realms.some((n) => n.id === preferred))
      select.value = String(preferred);
    panel.showModal();
    render(true);
  };
  select.onchange = () => render(true);
  policy.onchange = () => {
    const n = current();
    if (n) {
      n.policy = Number(policy.value);
      send("policy", { nation: n.id, policy: n.policy });
    }
  };
  byId("locate").onclick = () => {
    const n = current();
    if (n) send("jump", { x: n.x, y: n.y });
    panel.close();
  };
  return (data: Realm[], selected?: number) => {
    realms = data;
    preferred = selected;
    const sig = JSON.stringify(data.map((n) => [n.id, n.name]));
    if (signature !== sig) {
      signature = sig;
      const old = select.value;
      select.replaceChildren(
        ...data.map((n) => new Option(n.name, String(n.id))),
      );
      if (data.some((n) => String(n.id) === old)) select.value = old;
    }
    const leader = data.reduce(
      (a, b) => (a && a.knowledge > b.knowledge ? a : b),
      data[0],
    );
    caption.textContent =
      tr("Эпохи") + (leader ? " · " + eras[era(leader.knowledge)][lang] : "");
    if (panel.open) render();
  };
}
