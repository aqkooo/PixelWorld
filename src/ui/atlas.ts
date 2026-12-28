import { annalsView } from "./annals";
import type { Annals } from "../sim/annals";
import type { Raster } from "./cartography";
import type {
  Citizen,
  Report,
  Roster,
  Sample,
  TownReport,
} from "../sim/almanac";
import { eras, modes, storageCapacity } from "../sim/registry/eras";
import {
  projects,
  materialsNeeded,
  projectStart,
  projectReason,
} from "../sim/registry/projects";
import { supplies, serviceStart, services } from "../sim/registry/services";
import { jobs } from "../sim/registry/tools";
import { seasons } from "../sim/registry/laws";
import { icon } from "./icons";
import { eventText } from "./chronology";
import { clanName } from "../sim/registry/genes";
import { creeds } from "../sim/registry/faith";
import { races } from "../sim/registry/races";
import { passages, relicName, topics } from "../sim/registry/culture";
import { tr, local as l, english } from "./language";
import {
  type Send,
  byId as el,
  make,
  choice,
  pair,
  button,
  fmt,
  townIcon,
  townSprite,
  portrait,
  heading,
  age,
  job,
  building,
} from "./reports";

const calendar = (tick: number) =>
  tr("Год") +
  " " +
  fmt(Math.floor(tick / 160) + 1) +
  " · " +
  seasons[Math.floor(tick / 40) % 4][+english];
const metrics = [
  ["people", "Население", "Population", "Человек", "#88e4bb"],
  ["towns", "Города", "Towns", "Атлас", "#ffc577"],
  ["food", "Продовольствие", "Food", "Ягоды", "#ffe676"],
  ["animals", "Животные", "Wildlife", "Олень", "#8cdbfa"],
  ["pollution", "Загрязнение", "Pollution", "Вулкан", "#ff907d"],
  ["paths", "Торговые пути", "Trade routes", "Торговля", "#beabff"],
] as const;
function tile(label: string, n: string, subtitle = "") {
  const b = make("div", "metric");
  b.append(heading(n, label));
  if (subtitle) b.append(make("small", "", subtitle));
  return b;
}
function stack(...children: HTMLElement[]) {
  const b = make("div", "metrics");
  b.append(...children);
  return b;
}
function section(title: string) {
  return make("h3", "atlas-sub", title);
}
function summary(sum: Report["census"]) {
  const total = sum.children + sum.adults + sum.elders,
    section = make("div", "demography");
  const info = make("div", "age-labels"),
    bar = make("div", "age-bar");
  for (const [n, title, color] of [
    [sum.children, l("Дети", "Children"), "#ffe08c"],
    [sum.adults, l("Взрослые", "Adults"), "#8ae4bd"],
    [sum.elders, l("65 и старше", "65 and over"), "#80bdf9"],
  ] as const) {
    const seg = make("i");
    seg.style.width = (100 * n) / Math.max(1, total) + "%";
    seg.style.background = color;
    bar.append(seg);
    const v = make("span", "", title + " · " + fmt(n));
    v.style.color = color;
    info.append(v);
  }
  section.append(bar, info);
  return section;
}
function search(field: string, update: (q: string) => void) {
  const box = make("input", "atlas-search");
  box.type = "search";
  box.placeholder = field;
  box.setAttribute("aria-label", field);
  box.oninput = () => update(box.value.toLowerCase().trim());
  return box;
}
function pagination<T>(
  list: HTMLElement,
  values: T[],
  row: (v: T) => HTMLElement,
  empty: string,
) {
  const count = 20;
  let offset = 0;
  function page() {
    list.replaceChildren();
    if (!values.length) list.append(make("div", "atlas-empty", empty));
    for (const v of values.slice(offset, offset + count)) list.append(row(v));
    if (values.length > count) {
      const pager = make("div", "pagination");
      const step = (n: number) => {
        offset += n * count;
        page();
        list.scrollIntoView({ block: "start" });
      };
      const prev = button("‹", () => step(-1)),
        next = button("›", () => step(1));
      prev.setAttribute("aria-label", l("Назад", "Previous"));
      next.setAttribute("aria-label", l("Дальше", "Next"));
      prev.disabled = offset === 0;
      next.disabled = offset + count >= values.length;
      pager.append(
        prev,
        make(
          "span",
          "",
          fmt(offset + 1) +
            "–" +
            fmt(Math.min(values.length, offset + count)) +
            " / " +
            fmt(values.length),
        ),
        next,
      );
      list.append(pager);
    }
  }
  page();
}
function historyPlot(series: Sample[], index: number) {
  const fig = make("figure", "history-plot"),
    title = make("figcaption");
  const [k, ru, en, , color] = metrics[index];
  const samples = series.map((s) => s[k]),
    last = series.length - 1;
  const lo = Math.min(...samples),
    hi = Math.max(...samples),
    delta = samples[last] - samples[0];
  const min = Math.max(0, lo - Math.max(1, Math.ceil((hi - lo) * 0.18))),
    max = hi + Math.max(1, Math.ceil((hi - lo) * 0.16));
  const selected = make("b", "", l(ru, en));
  selected.style.color = color;
  title.append(
    selected,
    make("span", "", "Δ " + (delta > 0 ? "+" : "") + fmt(delta)),
  );
  fig.append(title);
  const show = (i: number) => {
    selected.textContent =
      calendar(series[i].tick) +
      " · " +
      fmt(samples[i]) +
      (k === "pollution" ? "%" : "");
  };
  show(last);
  if (series.length < 2) {
    fig.append(
      make(
        "div",
        "atlas-empty",
        l(
          "Следующая запись появится при смене сезона.",
          "The next record arrives with the change of season.",
        ),
      ),
    );
    return fig;
  }
  const chart = make("canvas"),
    w = 1024,
    h = 152;
  chart.width = w;
  chart.height = h;
  const ctx = chart.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  chart.tabIndex = 0;
  chart.role = "slider";
  chart.setAttribute("aria-label", l(ru, en));
  chart.setAttribute("aria-valuemin", "0");
  chart.setAttribute("aria-valuemax", String(last));
  const range = series[last].tick - series[0].tick;
  const x = (i: number) =>
    10 + ((w - 20) * (series[i].tick - series[0].tick)) / range;
  const y = (i: number) =>
    h - 8 - ((h - 16) * (samples[i] - min)) / (max - min);
  let position = last;
  function draw(i: number) {
    position = i;
    show(i);
    chart.setAttribute("aria-valuenow", String(i));
    chart.setAttribute("aria-valuetext", selected.textContent || "");
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#bfd8f222";
    for (let n = 1; n < 5; n++) ctx.fillRect(0, Math.round((n * h) / 5), w, 1);
    ctx.beginPath();
    ctx.moveTo(x(0), h);
    for (let j = 0; j < series.length; j++) ctx.lineTo(x(j), y(j));
    ctx.lineTo(x(last), h);
    ctx.closePath();
    ctx.fillStyle = color + "33";
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x(0), y(0));
    for (let j = 1; j < series.length; j++) ctx.lineTo(x(j), y(j));
    ctx.stroke();
    ctx.fillStyle = "#fff7deaa";
    ctx.fillRect(x(i) - 1, 0, 2, h);
    ctx.fillStyle = color;
    ctx.fillRect(x(i) - 6, y(i) - 6, 12, 12);
  }
  chart.onpointerdown = chart.onpointermove = (e) => {
    const box = chart.getBoundingClientRect();
    const px = (w * (e.clientX - box.left)) / box.width;
    let nearest = 0;
    for (let j = 1; j < series.length; j++)
      if (Math.abs(px - x(j)) < Math.abs(px - x(nearest))) nearest = j;
    draw(nearest);
  };
  chart.onkeydown = (e) => {
    if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.code)) {
      e.preventDefault();
      draw(
        e.code === "Home"
          ? 0
          : e.code === "End"
            ? last
            : Math.max(
                0,
                Math.min(last, position + (e.code === "ArrowLeft" ? -1 : 1)),
              ),
      );
    }
  };
  draw(last);
  fig.append(
    chart,
    pair(calendar(series[0].tick), calendar(series[last].tick)),
  );
  return fig;
}

export function atlas(send: Send, inspect: () => void) {
  const dialog = el("almanac") as HTMLDialogElement,
    body = el("atlasBody"),
    tabs = el("atlasTabs");
  let data: Report,
    tab = 0,
    metric = 0,
    current = -1;
  const towns = new Map<number, TownReport>();
  let notice = "";
  const titles = [
    l("Мир", "World"),
    l("Города", "Towns"),
    l("Жители", "People"),
    tr("Торговля"),
    l("Избранное", "Favourites"),
    tr("Проекты"),
    l("История", "History"),
    l("Культура", "Culture"),
  ];
  const jump = (action: "person" | "town", id: number, site?: number) => {
    dialog.close();
    inspect();
    send(action, action === "town" ? { id, site } : { serial: id });
  };
  function personRow(p: Citizen) {
    const t = towns.get(p.town);
    const row = button("", () => jump("person", p.serial), "atlas-row");
    if (t) row.append(portrait(p, t, 36));
    else row.append(icon("Человек", 32));
    const status = [
      p.sick && l("Болеет", "Ill"),
      p.hungry && l("Голод", "Hungry"),
      p.leader && l("Правитель", "Ruler"),
      p.mayor && l("Глава города", "Mayor"),
    ].filter(Boolean);
    row.append(
      heading(
        p.name,
        age(p.age) +
          " · " +
          job(p) +
          (status.length ? " · " + status.join(" · ") : ""),
      ),
      make(
        "span",
        p.health < 50 ? "urgent" : "",
        p.health ? "♥ " + p.health : "†",
      ),
    );
    row.disabled = !p.health;
    return row;
  }
  function townRow(t: TownReport) {
    const row = button(
      "",
      () => {
        current = t.id;
        select(2);
      },
      "atlas-row",
    );
    const label = heading(
      (t.favourite ? "★ " : "") + t.name + (t.camp ? " ◆" : ""),
      t.realm + " · " + eras[t.age][+english],
    );
    (label.firstElementChild as HTMLElement).style.color = t.color;
    row.append(
      townIcon(t, 42),
      label,
      make("b", t.food < t.pop ? "urgent" : "", fmt(t.pop) + "  ›"),
    );
    return row;
  }
  function reliefRow(t: TownReport, detail = false) {
    const c = t.camp!,
      a = c.inbound[0];
    const box = make("div", "camp-info");
    const view = button("", () => jump("town", t.id, -1), "atlas-row");
    view.append(
      icon("Полевой лагерь", 38),
      heading(
        t.name + " · " + tr("Полевой лагерь"),
        l("Приёмов ", "Treatments ") +
          c.treated +
          " · " +
          l("Поставок ", "Shipments ") +
          c.received +
          "/2",
      ),
      make("b", "", "↗"),
    );
    box.append(view);
    const life = make("progress");
    life.max = 320;
    life.value = Math.min(320, c.remaining);
    life.setAttribute("aria-label", l("Срок работы лагеря", "Camp time left"));
    box.append(life);
    if (a)
      box.append(
        make(
          "small",
          "",
          l("В пути из ", "En route from ") +
            a.from +
            " · " +
            (a.sea ? l("Судно", "Ship") : modes[a.mode][+english]) +
            " · " +
            fmt(a.left) +
            l(" кл. · около ", " tiles · about ") +
            fmt(a.eta) +
            l(" такт.", " ticks"),
        ),
      );
    if (detail) {
      box.append(
        make(
          "small",
          "",
          l("До закрытия · ", "Closes in · ") +
            fmt(c.remaining) +
            l(
              " тактов. Лечение расходует еду города.",
              " ticks. Treatments use town food.",
            ),
        ),
      );
      if (c.relief && !a && c.received < 2 && c.remaining > 60) {
        if (notice) {
          box.append(make("small", "urgent", notice));
          notice = "";
        }
        const sendAid = button(
          l("Запросить помощь", "Request relief"),
          () => send("convoy", { town: t.id }),
          "convoy",
        );
        box.append(
          sendAid,
          make(
            "small",
            "",
            l(
              "Союзный город отправит 16 еды, 4 дерева и 2 камня, если хватит запасов и есть путь.",
              "An ally with spare stock and a clear route will send 16 food, 4 wood and 2 stone.",
            ),
          ),
        );
      }
    } else
      box.append(
        button(
          l("Открыть перепись", "Open census"),
          () => {
            current = t.id;
            select(2);
          },
          "flat-link",
        ),
      );
    return box;
  }
  function overview() {
    const now = data.now;
    const buttons = make("div", "metrics"),
      area = make("div");
    function plot(i: number) {
      metric = i;
      [...buttons.children].forEach((b, j) =>
        b.setAttribute("aria-pressed", String(j === metric)),
      );
      area.replaceChildren(historyPlot(data.series, i));
    }
    metrics.forEach(([key, ru, en, image], i) => {
      const b = button("", () => plot(i), "metric");
      b.append(
        icon(image, 30),
        heading(fmt(now[key]) + (key === "pollution" ? "%" : ""), l(ru, en)),
      );
      buttons.append(b);
    });
    plot(metric);
    const camps = data.towns.filter((t) => t.camp);
    if (camps.length) {
      const list = make("div", "atlas-list");
      body.append(
        section(l("Лагеря помощи", "Field camps") + " · " + fmt(camps.length)),
        list,
      );
      pagination(list, camps, (t) => reliefRow(t), "");
    }
    body.append(buttons, area, summary(data.census));
    body.append(
      stack(
        tile(l("Государства", "Realms"), fmt(now.realms)),
        tile(l("Умные города", "AI cities"), fmt(now.modern)),
        tile(l("Армии в пути", "Marching armies"), fmt(data.armies)),
        tile(l("Болеют", "Ill"), fmt(data.census.ill)),
        tile(l("Голодают", "Hungry"), fmt(data.census.hungry)),
        tile(l("Стихийные бедствия", "Disasters"), fmt(data.disasters)),
      ),
    );
    if (!now.towns)
      body.append(
        make(
          "p",
          "atlas-empty",
          l(
            "Откройте «Жизнь» и поместите поселенцев на сушу.",
            "Choose Life, then place settlers on land.",
          ),
        ),
      );
  }
  function cities() {
    let q = "",
      sort = 0;
    const list = make("div", "atlas-list"),
      tools = make("div", "atlas-filters");
    const render = () => {
      const results = data.towns.filter((t) =>
        (t.name + " " + t.realm).toLowerCase().includes(q),
      );
      const sorters = [
        (a: TownReport, b: TownReport) => b.pop - a.pop,
        (a: TownReport, b: TownReport) => b.age - a.age,
        (a: TownReport, b: TownReport) => a.food / a.pop - b.food / b.pop,
        (a: TownReport, b: TownReport) => b.economy.smog - a.economy.smog,
        (a: TownReport, b: TownReport) => a.name.localeCompare(b.name),
      ];
      results.sort(sorters[sort]);
      pagination(
        list,
        results,
        townRow,
        l("Города не найдены", "No towns found"),
      );
    };
    const sel = choice(
      l("Сортировка", "Sort by"),
      [
        l("Население", "Population"),
        tr("Эпохи"),
        l("Нехватка еды", "Food shortage"),
        l("Загрязнение", "Pollution"),
        l("Название", "Name"),
      ],
      sort,
      (i) => {
        sort = i;
        render();
      },
    );
    tools.append(
      search(l("Город или государство", "Town or realm"), (v) => {
        q = v;
        render();
      }),
      sel,
    );
    render();
    body.append(tools, list);
  }
  function residents() {
    const t = towns.get(current) ?? data.towns[0];
    if (!t) {
      body.append(
        make(
          "div",
          "atlas-empty",
          l("Здесь пока никто не живёт.", "No one lives here yet."),
        ),
      );
      return;
    }
    current = t.id;
    const row = make("div", "atlas-filters");
    const place = choice(
      l("Выбрать город", "Choose town"),
      data.towns.map((a) => a.name + " · " + a.realm),
      data.towns.indexOf(t),
      (k) => {
        current = data.towns[k].id;
        select(2);
      },
    );
    row.append(
      place,
      button(
        l("На карте ↗", "On map ↗"),
        () => jump("town", current),
        "highlight",
      ),
    );
    const banner = make("div", "atlas-banner");
    banner.append(
      townIcon(t, 58),
      heading(
        t.name + " · " + fmt(t.pop),
        t.realm + " · " + eras[t.age][+english],
      ),
      heading(t.mayor, l("Глава города", "Mayor")),
    );
    body.append(row, banner);
    if (t.camp) body.append(reliefRow(t, true));
    banner.append(button(tr("Проекты") + " ›", () => select(5)));
    const e = t.economy;
    const items = stack(
      tile(
        l("Жители / места", "People / beds"),
        fmt(t.pop) + " / " + fmt(t.capacity),
      ),
      tile(
        l("Еда / склад", "Food / storage"),
        fmt(t.food) + " / " + fmt(t.storage),
      ),
      tile(l("Одобрение", "Approval"), e.approval + "%"),
    );
    body.append(items);
    const extra = make("details", "atlas-more");
    extra.append(
      make("summary", "", l("Ресурсы и службы", "Supplies and services")),
    );
    const cards = stack(
      ...supplies.map(([ru, en], k) => tile(l(ru, en), fmt(t.stock[k]))),
    );
    const servicesList = make("div", "service-list");
    for (const kind of new Set(t.services)) {
      const b = make("div", "service-item");
      b.append(townSprite(t, kind, 36), make("span", "", building(kind, t)));
      if (kind >= projectStart)
        b.title = projects[kind - projectStart].text[+english];
      else if (kind >= serviceStart)
        b.title = String(services[kind - serviceStart][4 + Number(english)]);
      servicesList.append(b);
    }
    extra.append(
      cards,
      servicesList,
      pair(
        l("Постройки · гарнизон", "Buildings · garrison"),
        fmt(t.houses) + " · " + fmt(t.soldiers),
      ),
      pair(l("Правитель", "Ruler"), t.ruler),
      pair(l("Казна государства", "Realm treasury"), fmt(t.gold)),
      pair(
        l("Грамотность · смог", "Literacy · smog"),
        e.literacy + "% · " + e.smog + "%",
      ),
      pair(
        l("Уголь · нефть · чипы", "Coal · oil · chips"),
        e.coal + " · " + e.oil + " · " + e.chips,
      ),
      pair(
        l("Остаток энергии · связь · ИИ", "Spare power · network · AI"),
        e.power + " · " + (e.signal ? "✓" : "−") + " · " + (e.ai ? "✓" : "−"),
      ),
    );
    if (t.age >= 9) {
      extra.append(
        pair(
          l("Солнце · ветер · уголь", "Solar · wind · thermal"),
          e.solar + " · " + e.wind + " · " + e.thermal,
        ),
      );
      if (t.age >= 15)
        extra.append(
          pair(
            l("Заряд аккумулятора", "Battery charge"),
            e.battery + " / " + storageCapacity,
          ),
        );
    }
    body.append(extra, make("div", "roster-body"));
    send("roster", { town: t.id });
  }
  function commission() {
    const t = towns.get(current) ?? data.towns[0];
    if (!t) {
      body.append(
        make(
          "p",
          "atlas-empty",
          l(
            "Для строительства нужен город.",
            "Settle a town to begin building.",
          ),
        ),
      );
      return;
    }
    current = t.id;
    const lang = +english;
    const controls = make("div", "atlas-filters");
    const town = choice(
      l("Выбрать город", "Choose town"),
      data.towns.map((a) => a.name + " · " + eras[a.age][lang]),
      data.towns.indexOf(t),
      (k) => {
        current = data.towns[k].id;
        select(5);
      },
    );
    controls.append(
      town,
      button(
        t.project
          ? l("К стройке ↗", "Locate site ↗")
          : l("На карте ↗", "On map ↗"),
        () => jump("town", t.id, t.project?.id),
        "highlight",
      ),
    );
    body.append(controls);
    if (notice) {
      body.append(make("p", "urgent", notice));
      notice = "";
    }
    const active = t.project;
    if (active) {
      const item = projects[active.id];
      const panel = make("div", "project-active");
      const title = make("div", "atlas-banner");
      const status = projectReason[active.status][lang];
      const info = heading(
        item.name[lang],
        status + " · " + active.work + "/" + item.steps,
      );
      const bar = make("progress");
      bar.max = item.steps;
      bar.value = active.work;
      bar.setAttribute("aria-label", status);
      info.append(bar);
      const stop = button(l("Вернуть ресурсы", "Refund"), () =>
        send("commission", { town: t.id, id: active.id, cancel: true }),
      );
      stop.title = l(
        "Прекратить стройку и вернуть использованные материалы",
        "Cancel construction and recover all materials",
      );
      title.append(townSprite(t, active.id + projectStart, 48), info, stop);
      panel.append(
        title,
        make("small", "", item.text[lang]),
        make(
          "small",
          "",
          l(
            "Для продолжения закройте Атлас и включите время.",
            "Close the atlas and resume time for work to continue.",
          ),
        ),
      );
      body.append(panel);
    } else {
      body.append(
        make(
          "p",
          "project-tip",
          l(
            "Выберите стройку. Каждые 20 шагов рабочие берут часть материалов. Если чего-то не хватит, они дождутся поставки.",
            "Pick a project. Crews use a share of materials every 20 ticks and wait for supplies if necessary.",
          ),
        ),
      );
    }
    const suppliesRow = make("div", "project-stocks");
    for (const key of materialsNeeded)
      suppliesRow.append(pair(supplies[key][lang], fmt(t.stock[key])));
    body.append(suppliesRow);
    const list = make("div", "atlas-list"),
      groups = [
        l("Доступны", "Available"),
        l("Построены", "Completed"),
        l("Будущие эпохи", "Future eras"),
      ];
    const counts = [0, 0, 0];
    const phase = (id: number) =>
      t.services.includes(projectStart + id) ? 1 : id > t.age ? 2 : 0;
    const entries = projects
      .map((item, id) => ({ item, id, bucket: phase(id) }))
      .filter((v) => v.id !== active?.id);
    for (const v of entries) counts[v.bucket]++;
    let category = counts[0] ? 0 : counts[1] ? 1 : 2;
    function draw() {
      list.replaceChildren();
      const sorted = entries
        .filter((v) => v.bucket === category)
        .sort((a, b) => (category === 0 ? b.id - a.id : a.id - b.id));
      for (const { item, id, bucket } of sorted) {
        const row = make("div", "project-row");
        const meta = heading(item.name[lang], eras[id][lang]);
        meta.append(make("p", "", item.text[lang]));
        if (bucket === 0) {
          const cost = make("div", "cost");
          for (const [i, k] of materialsNeeded.entries()) {
            if (!item.cost[i]) continue;
            cost.append(
              make(
                "span",
                item.cost[i] > t.stock[k] ? "urgent" : "",
                supplies[k][lang] + " " + item.cost[i],
              ),
            );
          }
          meta.append(cost);
        }
        row.append(townSprite(t, projectStart + id, 54), meta);
        if (!bucket && !active) {
          const b = button(l("Строить", "Build"), () => {
            b.disabled = true;
            send("commission", { town: t.id, id });
          });
          b.setAttribute("aria-label", b.textContent + " · " + item.name[lang]);
          b.dataset.project = String(id);
          row.append(b);
        } else if (bucket === 1)
          row.append(
            button(l("Найти ↗", "Locate ↗"), () => jump("town", t.id, id)),
          );
        list.append(row);
      }
      if (!sorted.length)
        list.append(
          make(
            "div",
            "atlas-empty",
            l(
              "В этой группе пока нет проектов.",
              "There are no projects in this group.",
            ),
          ),
        );
    }
    const filters = make("div", "project-filters");
    groups.forEach((s, i) => {
      const b = button(s + " " + counts[i], () => {
        category = i;
        [...filters.children].forEach((btn, j) =>
          btn.setAttribute("aria-pressed", String(i === j)),
        );
        draw();
      });
      b.setAttribute("aria-pressed", String(category === i));
      filters.append(b);
    });
    body.append(filters, list);
    draw();
  }
  function roster(d: Roster) {
    const box = body.querySelector(".roster-body");
    if (!box || d.id !== current) return;
    const people = make("div", "atlas-list"),
      tools = make("div", "atlas-filters");
    const c = d.demographic;
    let q = "",
      filter = 0;
    const render = () => {
      const rows = d.residents.filter(
        (p) =>
          p.name.toLowerCase().includes(q) &&
          (!filter ||
            (filter === 1 && p.job < 0) ||
            (filter === 2 && (p.sick || p.hungry || p.health < 75)) ||
            (filter >= 3 && p.job === filter - 3)),
      );
      pagination(
        people,
        rows,
        personRow,
        l("Жители не найдены", "No residents found"),
      );
    };
    const roles = choice(
      l("Профессия", "Occupation"),
      [
        tr("Все"),
        l("Дети", "Children"),
        l("Нужна помощь", "In distress"),
        ...jobs.map((s, i) => tr(s) + " · " + c.jobs[i]),
      ],
      0,
      (i) => {
        filter = i;
        render();
      },
    );
    tools.append(
      search(l("Имя жителя", "Resident name"), (v) => {
        q = v;
        render();
      }),
      roles,
    );
    render();
    box.append(summary(c), tools, people);
  }
  function links() {
    const rows = make("div", "atlas-list"),
      count = data.links.reduce((s, a) => s + a.deliveries, 0);
    body.append(
      stack(
        tile(l("Пути", "Routes"), fmt(data.links.length)),
        tile(l("Доставки", "Deliveries"), fmt(count)),
        tile(l("Суда в пути", "Ships at sea"), fmt(data.ships)),
      ),
    );
    body.append(
      section(
        l("Поставки по действующим путям", "Deliveries on active routes"),
      ),
      rows,
    );
    pagination(
      rows,
      [...data.links].sort((a, b) => b.volume - a.volume),
      (link) => {
        const b = make("div", "trade-row");
        const label = link.sea
          ? l("По морю", "By sea")
          : modes[link.mode][+english];
        b.append(
          heading(
            label,
            l("Доставки", "Deliveries") +
              " " +
              fmt(link.deliveries) +
              " · " +
              l("Груз", "Cargo") +
              " " +
              fmt(link.volume),
          ),
        );
        const end = (name: string, id: number) =>
          button(name, () => jump("town", id));
        b.append(
          end(link.first, link.from),
          make("span", "", "↔"),
          end(link.last, link.to),
        );
        return b;
      },
      l(
        "Когда начнётся торговля, здесь появятся маршруты.",
        "Routes appear here once trade starts.",
      ),
    );
  }
  function favourites() {
    const homes = data.towns.filter((t) => t.favourite);
    for (const [title, list] of [
      [l("Жители", "People"), "residents"],
      [l("Города избранных государств", "Towns of favourite realms"), "states"],
    ] as const) {
      const b = make("div", "atlas-list");
      body.append(section(title), b);
      const empty = l(
        "Нажмите звёздочку в карточке на карте.",
        "Press the star on a map card.",
      );
      if (list === "states") pagination(b, homes, townRow, empty);
      else
        pagination(
          b,
          data.favourites,
          (p) => {
            const row = personRow(p);
            const group = make("div", "favourite-row");
            const remove = button("×", () =>
              send("removeStar", { serial: p.serial }),
            );
            remove.setAttribute(
              "aria-label",
              l("Убрать из избранного", "Remove favourite") + " · " + p.name,
            );
            group.append(row, remove);
            return group;
          },
          empty,
        );
    }
  }
  // Clans, tongues, books and relics, all of them live records of the world.
  function heritage() {
    const row = (art: string, title: string, note: string, right: string, go?: () => void) => {
      const b = button("", go ?? (() => {}), "atlas-row");
      b.disabled = !go;
      b.append(icon(art, 32), heading(title, note), make("b", "", right));
      return b;
    };
    const list = <T,>(title: string, values: T[], draw: (v: T) => HTMLElement, empty: string) => {
      const box = make("div", "atlas-list");
      body.append(section(title + " · " + fmt(values.length)), box);
      pagination(box, values, draw, empty);
    };
    const place = (id: number) => towns.get(id)?.name ?? "";
    const books = [...new Map(data.towns.flatMap((t) => t.books.map((b) => [b.id, { ...b, town: t.id }] as const))).values()].sort((a, b) => b.tick - a.tick);
    list(l("Реликвии", "Relics"), data.relics, (r) => {
      const last = r.path[r.path.length - 1],
        b = row("Реликвия", relicName(r.kind, r.seed, +english), passages[last.how][+english] + " · " + last.who, "↗", () => {
          dialog.close();
          inspect();
          send("jump", { x: r.x, y: r.y });
        });
      b.title = r.path.map((a) => calendar(a.tick) + " · " + passages[a.how][+english] + " · " + a.who).join("\n");
      return b;
    }, l("Реликвии создают герои, когда о них узнаёт весь мир.", "Relics are made when a hero becomes known to the world."));
    list(l("Кланы", "Clans"), data.clans, (c) =>
      row("Клан", clanName(c.id, +english), (c.name ? l("Глава ", "Head ") + c.name.name + " · " : "") + place(c.town), fmt(c.size),
        c.name?.health ? () => jump("person", c.chief) : undefined),
      l("Клан появляется, когда в одной семье пять живых родственников.", "A clan appears once five relatives of one family are alive."));
    list(l("Языки", "Languages"), data.tongues.filter((t) => t.towns).sort((a, b) => b.people - a.people), (t) =>
      row("Книга", tr(t.name), (t.root >= 0 ? l("Наречие от ", "Dialect of ") + tr(data.tongues[t.root].name) + " · " : "") + races[t.race].name[+english], fmt(t.people)), "");
    list(l("Книги", "Books"), books, (b) => {
      const topic = topics[b.topic];
      const about = b.topic === 1 ? eras[+b.about][+english] : b.topic === 3 ? creeds[+b.about][+english] : b.topic === 0 ? eventText({ type: 15, msg: b.about }) : tr(b.about);
      return row("Книга", topic.name[+english] + " · " + about, b.author + " · " + calendar(b.tick), place(b.town), () => jump("town", b.town));
    }, l("Книги пишут в городах с библиотекой.", "Books are written in towns with a library."));
  }
  function history() {
    body.append(make("p", "atlas-empty", l("Собираем карту…", "Drawing the map…")));
    send("annals", {});
  }
  function past(d: Annals, terrain: Raster) {
    if (dialog.open && tab === 6) body.replaceChildren(annalsView(d, terrain, calendar));
  }
  function select(i: number) {
    tab = i;
    for (const [j, b] of [...tabs.children].entries())
      b.setAttribute("aria-pressed", String(j === i));
    body.replaceChildren();
    [overview, cities, residents, links, favourites, commission, history, heritage][i]();
    body.scrollTop = 0;
  }
  titles.forEach((s, i) => tabs.append(button(s, () => select(i))));
  function open(id?: number, build = false) {
    if (dialog.open) return;
    tab = build ? 5 : id === undefined ? 0 : 2;
    body.replaceChildren();
    dialog.showModal();
    send("almanac", { town: id });
  }
  function update(d: Report, id: number, message = "") {
    if (!dialog.open) return;
    data = d;
    notice = message;
    current = id;
    el("atlasDate").textContent = calendar(data.now.tick);
    towns.clear();
    data.towns.forEach((t) => towns.set(t.id, t));
    select(tab);
  }
  return { open, update, roster, past };
}
