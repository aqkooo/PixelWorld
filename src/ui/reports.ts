import { creeds, temple, wishes } from "../sim/registry/faith";
import { rank, weapon } from "../sim/heroes";
import { races } from "../sim/registry/races";
import { library, monument, relicName } from "../sim/registry/culture";
import { eventText } from "./chronology";
import { moodOf, moods } from "../sim/daily";
import { wallNames } from "../sim/walls";
import { clanName, genes } from "../sim/registry/genes";
import { mark } from "./controls";
import { english, tr, local as l } from "./language";
import { dwelling, dwellings } from "../sim/registry/dwellings";
import { architecture } from "../render/architecture";
import { villager } from "../render/life";
import { hash } from "../sim/math/rng";
import { jobs, buildings, traits } from "../sim/registry/tools";
import { services, serviceStart, supplies } from "../sim/registry/services";
import {
  projects,
  projectReason,
  projectStart,
} from "../sim/registry/projects";
import { eras, facilities } from "../sim/registry/eras";
import type { Citizen, TownReport } from "../sim/almanac";
import type { Card } from "../app/inspect";
import { icon } from "./icons";
import { heraldry } from "./arms";

export type Send = (action: string, data?: object) => void;
export const byId = (id: string) => document.getElementById(id)!;
export function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls = "",
  text = "",
) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text) el.textContent = text;
  return el;
}
export function button(label: string, click: () => void, cls = "") {
  const b = make("button", cls, label);
  b.type = "button";
  b.onclick = click;
  return b;
}
export function choice(
  label: string,
  entries: string[],
  index: number,
  update: (v: number) => void,
) {
  const box = make("select");
  box.setAttribute("aria-label", label);
  entries.forEach((s, i) => box.add(new Option(s, String(i))));
  box.selectedIndex = index;
  box.onchange = () => update(box.selectedIndex);
  return box;
}
export const fmt = (n: number) => n.toLocaleString(english ? "en-US" : "ru-RU");
export const age = (n: number) =>
  fmt(n) +
  l(
    n % 10 === 1 && n % 100 !== 11
      ? " год"
      : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)
        ? " года"
        : " лет",
    n === 1 ? " year" : " years",
  );
export function pair(a: string, b: string) {
  const div = make("div", "report-pair");
  div.append(make("span", "", a), make("strong", "", b));
  return div;
}
export function sprite(source: OffscreenCanvas, h: number) {
  const c = make("canvas", "portrait");
  c.width = c.height = 32;
  const display = h > 48 ? 64 : 32;
  c.style.width = c.style.height = display + "px";
  c.setAttribute("aria-hidden", "true");
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  const ratio = 32 / Math.max(source.width, source.height);
  const scale = ratio >= 1 ? Math.floor(ratio) : ratio;
  const w = Math.round(source.width * scale), height = Math.round(source.height * scale);
  ctx.drawImage(source, (32-w)>>1, (32-height)>>1, w, height);
  return c;
}
export function job(p: Citizen) {
  return !p.health
    ? l("Умер", "Deceased")
    : p.job === -1
      ? l("Ребёнок", "Child")
      : tr(jobs[p.job]);
}
export function portrait(p: Citizen, t: TownReport, h = 36) {
  return sprite(
    villager(
      p.job < 0 ? 8 : p.job,
      hash(p.serial, 13, 3) % 4,
      t.color,
      p.leader,
      p.sick,
      0,
      p.age >= 65 + races[p.race].life / 8,
      p.race,
      p.gene,
    ),
    h,
  );
}
export function building(kind: number, t: TownReport) {
  if (kind === temple) return l("Храм", "Temple");
  if (kind === library) return l("Библиотека", "Library");
  if (kind === monument) return l("Памятник", "Monument");
  if (kind >= projectStart) return projects[kind - projectStart].name[+english];
  if (kind === 0 && t.age >= 4) return tr("Фонтан");
  const home = dwelling(kind, t.age);
  if (home) return dwellings[home][+english];
  if (t.age >= 9 && kind === 4) return l("Водонапорная башня", "Water tower");
  if (t.age >= 9 && kind === 8) return l("Грузовой порт", "Cargo port");
  if (kind < buildings.length) return tr(buildings[kind]);
  if (kind === 20) return tr("Мельница");
  return kind >= serviceStart
    ? services[kind - serviceStart][english ? 1 : 0]
    : facilities[kind - 11][+english];
}
export function townSprite(t: TownReport, kind: number, h = 48) {
  if (!kind && t.age < 4) return icon("Огонь", h);
  return sprite(architecture(kind, t.culture, 0, t.age, false, 1, t.race), h);
}
export function townIcon(t: TownReport, h = 48) {
  return townSprite(
    t,
    t.age >= 8 ? 10 : t.age >= 4 ? 5 : t.age >= 1 ? 9 : 1,
    h,
  );
}
export function heading(a: string, b: string) {
  const box = make("div", "report-heading");
  box.append(make("strong", "", a), make("span", "", b));
  return box;
}
export function health(p: Citizen) {
  const meter = make("div", "health");
  meter.title = l("Здоровье", "Health") + " · " + p.health + "/100";
  const fill = make("i");
  fill.style.width = p.health + "%";
  if (p.health < 50) fill.style.background = "#ff8c68";
  meter.append(fill);
  return meter;
}
export function inspector(
  send: Send,
  open: (town: number, build?: boolean) => void,
) {
  const el = byId,
    container = el("card"),
    profile = el("profile");
  let card: Card | undefined,
    last = "",
    identity = "";
  function expand(active: boolean) {
    container.classList.toggle("expanded", active);
    container.scrollTop = 0;
    const toggle = el("expandCard");
    toggle.setAttribute("aria-expanded", String(active));
    toggle.textContent = active
      ? l("Свернуть", "Collapse")
      : l("Подробности", "Details");
  }
  // The card refreshes twice a second. Do not pull a button from under a finger.
  let held = false,
    openGenes = false;
  container.addEventListener("pointerdown", () => (held = true));
  for (const event of ["pointerup", "pointercancel"])
    addEventListener(event, () => setTimeout(() => (held = false)));
  el("expandCard").onclick = () =>
    expand(!container.classList.contains("expanded"));
  const dialog = el("naming") as HTMLDialogElement;
  const scope = el("renameScope") as HTMLSelectElement,
    input = el("nameField") as HTMLInputElement;
  el("rename").onclick = () => {
    const town = card?.place,
      resident = card?.resident;
    if (!town) return;
    scope.replaceChildren();
    scope.hidden = !!resident;
    if (!resident)
      scope.append(
        new Option(tr("Поселение"), "town"),
        new Option(tr("Государство"), "realm"),
      );
    const name = () => {
      input.value =
        resident?.name ?? (scope.value === "town" ? town.name : town.realm);
      input.select();
    };
    dialog.querySelector("form")!.onsubmit = (e) => {
      const value = input.value.trim();
      if (!value) {
        e.preventDefault();
        input.focus();
        return;
      }
      send("rename", {
        town: town.id,
        scope: scope.value,
        name: value,
        serial: resident?.serial ?? -1,
      });
    };
    scope.onchange = name;
    dialog.showModal();
    name();
  };
  const arms = heraldry(send);
  el("arms").onclick = () => {
    if (card?.place) arms.open(card.place);
  };
  el("focusTown").onclick = () => {
    if (card?.place) send("town", { id: card.town });
  };
  el("townInfo").onclick = () => {
    if (card?.place) open(card.town);
  };
  el("townProject").onclick = () => {
    if (card?.place) open(card.town, true);
  };
  const showPerson = (p: Citizen, t: TownReport, d: Card) => {
    const row = make("div", "person-summary");
    const bio = heading(p.name, races[p.race].name[+english] + " · " + age(p.age) + " · " + job(p));
    if (p.health) bio.append(health(p));
    row.append(portrait(p, t, 54), bio);
    const mood = [
      p.spell === 1 && l("Благословение", "Blessed"),
      p.spell === 2 && l("Проклятие", "Cursed"),
      p.bitten ? l("Укушен", "Bitten") : p.sick && l("Болеет", "Ill"),
      p.hungry && l("Голод", "Hungry"),
      p.leader && l("Правитель", "Ruler"),
      p.mayor && l("Глава города", "Mayor"),
    ]
      .filter(Boolean)
      .join(" · ");
    profile.append(row);
    if (mood)
      profile.append(make("b", p.sick || p.hungry ? "urgent" : "warm", mood));
    if (p.health)
      profile.append(
        button(l("Вселиться", "Live as them"), () => send("embody", { serial: p.serial }), "highlight embody"),
      );
    if (p.hero)
      profile.append(
        make(
          "b",
          "warm",
          rank(p.hero.fame)[english ? 2 : 1] +
            " · " +
            weapon(p.hero.arms, p.race, +english) +
            " · " +
            l("слава ", "fame ") +
            p.hero.fame,
        ),
      );
    if (p.relic)
      profile.append(make("b", "warm", relicName(p.relic.kind, p.relic.seed, +english) + l(" · владельцев ", " · owners ") + p.relic.path.length));
    const info = make("div", "character-stats");
    info.append(
      pair(l("Здоровье", "Health"), p.health + "/100"),
      pair(l("Навык", "Skill"), p.skill + "/100"),
      pair(l("Черта", "Trait"), tr(traits[p.trait])),
    );
    if (p.health) info.append(pair(l("Настроение", "Mood"), moods[moodOf(p.mood)][+english] + " · " + p.mood));
    if (p.clan >= 0) info.append(pair(l("Клан", "Clan"), clanName(p.clan, +english)));
    profile.append(info);
    if (p.health && p.feelings.length)
      profile.append(
        make(
          "small",
          "",
          [...p.feelings]
            .sort((a, b) => Math.abs(b[0]) - Math.abs(a[0]))
            .slice(0, 4)
            .map((f) => (f[0] > 0 ? "+" : "−") + Math.abs(f[0]) + " " + f[1 + +english])
            .join(", "),
        ),
      );
    if (p.health) {
      const box = make("details", "genes"),
        have = genes.filter((_, k) => p.gene & (1 << k)).map((a) => a.name[+english]);
      const title = make("summary", "", l("Признаки · ", "Heritage · ") + (have.join(", ") || l("нет", "none")));
      box.append(title);
      box.open = openGenes;
      box.ontoggle = () => (openGenes = box.open);
      genes.forEach((a, k) => {
        const row = make("label"),
          tick = make("input"),
          text = make("span", "", a.name[+english]);
        tick.type = "checkbox";
        tick.checked = !!(p.gene & (1 << k));
        tick.onchange = () => send("genes", { serial: p.serial, gene: p.gene ^ (1 << k) });
        text.append(make("small", "", a.note[+english]));
        row.append(tick, text);
        box.append(row);
      });
      profile.append(box);
    }
    if (p.health) {
      if (p.cargo)
        profile.append(
          pair(l("Несёт", "Carrying"), supplies[p.cargo - 1][+english]),
        );
      if (d.sheltering || d.seekingCare)
        profile.append(
          pair(
            l("Занятие", "Activity"),
            d.sheltering
              ? l("Эвакуация", "Evacuating")
              : l("К лагерю", "Seeking shelter"),
          ),
        );
      else if (p.bedtime)
        profile.append(pair(l("Занятие", "Activity"), p.asleep ? l("Спит", "Asleep") : l("Идёт спать", "Going to bed")));
      else if (p.job === -1)
        profile.append(
          pair(
            l("Занятие", "Activity"),
            d.atSchool
              ? d.stuck
                ? l("На уроке", "At school")
                : l("Идёт в школу", "Walking to school")
              : l("Играет", "Playing"),
          ),
        );
      else {
        const change = make("label", "job-choice", l("Работа", "Job"));
        const select = choice(l("Работа", "Job"), jobs.map(tr), p.job, (j) => {
          send("profession", { serial: p.serial, job: j });
          select.blur();
        });
        change.append(select);
        profile.append(change);
      }
    }
    const family = make("div", "relatives");
    function relative(label: string, name: string, person?: Citizen) {
      const b = button(
        label + " · " + name,
        () => send("person", { serial: person!.serial }),
        "flat-link",
      );
      b.disabled = !person?.health;
      if (!person?.health) b.textContent += " †";
      family.append(b);
    }
    const kin = d.related!;
    if (kin.parentName)
      relative(l("Родитель", "Parent"), kin.parentName, kin.parent);
    for (const child of kin.children)
      relative(l("Потомок", "Child"), child.name, child);
    if (family.childElementCount) profile.append(family);
    el("focusTown").textContent = "↗ " + t.name;
  };
  function showTown(t: TownReport, d: Card) {
    const row = make("div", "person-summary");
    row.append(
      townIcon(t, 54),
      heading(t.name, t.realm + " · " + (t.race ? races[t.race].name[+english] + " · " : "") + eras[t.age][+english]),
    );
    profile.append(row);
    const site = t.project;
    const context = site
      ? projects[site.id].name[+english] +
        " · " +
        Math.floor((site.work * 100) / projects[site.id].steps) +
        "%"
      : l("Жителей ", "Population ") +
        fmt(t.pop) +
        " · " +
        l("Еда ", "Meals ") +
        fmt(t.food);
    if (!d.house) profile.append(make("div", "card-context", context));
    if (d.house) {
      const h = d.house;
      const info = make("div", "house-info");
      info.append(
        townSprite(t, h.kind, 32),
        heading(
          building(h.kind, t),
          l("Уровень ", "Level ") + h.level + " · " + h.hp + "%",
        ),
      );
      profile.append(info);
      if (h.kind === temple)
        profile.append(
          make("small", "", l("Держит веру и верность города. Отсюда просят о помощи.", "Keeps the faith and loyalty of the town. Prayers rise from here.")),
        );
      else if (h.kind === library)
        profile.append(make("small", "", l("Книг: ", "Books: ") + t.books.length + l(". Чтение ускоряет науку и учёбу детей.", ". Reading speeds up science and schooling.")));
      else if (h.kind === monument) {
        if (t.memorial)
          profile.append(make("small", "plaque", l("Год ", "Year ") + (1 + Math.floor(t.memorial.tick / 160)) + " · " + eventText(t.memorial)));
      } else if (h.kind >= projectStart)
        profile.append(
          make("small", "", projects[h.kind - projectStart].text[+english]),
        );
      else if (h.kind >= serviceStart)
        profile.append(
          make("small", "", services[h.kind - serviceStart][english ? 5 : 4]),
        );
    }
    profile.append(
      pair(
        l("Жители / места", "People / beds"),
        fmt(t.pop) + " / " + fmt(t.capacity),
      ),
      pair(
        l("Еда на складе", "Stored food"),
        fmt(Math.min(t.food, t.storage)) + " / " + fmt(t.storage),
      ),
      ...(t.food > t.storage
        ? [
            pair(
              l("Излишек еды", "Surplus food"),
              "+" + fmt(t.food - t.storage),
            ),
          ]
        : []),
      pair(l("Постройки", "Buildings"), fmt(t.houses)),
      pair(l("Гарнизон", "Garrison"), fmt(t.soldiers)),
    );
    if (t.pop) profile.append(pair(l("Настроение", "Mood"), moods[moodOf(t.cheer)][+english] + " · " + t.cheer));
    if (t.wall) {
      const a = t.wall;
      profile.append(
        pair(
          a.level ? wallNames[a.level - 1][+english] : l("Стена", "Wall"),
          a.level && a.hp < a.max
            ? a.hp
              ? l("цела на ", "intact ") + Math.round((100 * a.hp) / a.max) + "%"
              : l("пробита", "breached")
            : a.level && !a.work
              ? l("цела", "intact")
              : (a.level ? l("усиливают ", "upgrading ") : l("строят ", "building ")) + Math.floor((100 * a.work) / a.need) + "%",
        ),
      );
    }
    if (t.camp) {
      const camp = t.camp;
      profile.append(
        button(
          tr("Полевой лагерь") +
            " · " +
            l("Приёмов ", "Treated ") +
            camp.treated +
            " ↗",
          () => send("town", { id: t.id, site: -1 }),
          "flat-link",
        ),
      );
      if (camp.inbound.length)
        profile.append(pair(l("Помощь из", "Aid from"), camp.inbound[0].from));
    }
    if (t.pop) profile.append(pair(l("Глава города", "Mayor"), t.mayor));
    if (t.pop) {
      profile.append(
        pair(creeds[t.creed][+english], l("вера ", "faith ") + t.faith + (t.fear ? l(" · страх ", " · fear ") + t.fear : "")),
      );
      if (t.prayer !== undefined)
        profile.append(make("b", "warm", l("Молятся: ", "Praying for: ") + wishes[t.prayer].name[+english].toLowerCase()));
    }
    if (t.speech) profile.append(pair(l("Язык", "Language"), tr(t.speech)));
    if (t.strain >= 0) profile.append(pair(l("Подвид", "Subspecies"), genes[t.strain].people[+english]));
    if (t.pop) {
      const row = make("label", "job-choice", l("Отбор", "Selection"));
      const select = choice(
        l("Отбор", "Selection"),
        [l("Не задан", "None"), ...genes.map((a) => a.name[+english])],
        t.breed + 1,
        (k) => {
          send("breed", { town: t.id, gene: k - 1 });
          select.blur();
        },
      );
      row.title = l("Дети в этом городе чаще рождаются с выбранным признаком", "Children of this town are more often born with this trait");
      row.append(select);
      profile.append(row);
    }
    if (t.project) {
      const item = projects[t.project.id];
      profile.append(
        pair(
          item.name[+english],
          Math.floor((100 * t.project.work) / item.steps) + "%",
        ),
      );
      if (t.project.status !== "ready")
        profile.append(
          make("small", "urgent", projectReason[t.project.status][+english]),
        );
    }
    el("focusTown").textContent = l("К центру", "Centre");
  }
  return (d: Card) => {
    if (held && !container.hidden) return;
    if (container.hidden) expand(false);
    card = d;
    container.hidden = false;
    const t = d.place,
      p = d.resident;
    el("actions").hidden = !t;
    el("arms").hidden = !!p || !t?.pop;
    if (t && !p) arms.sync(t);
    el("cardLinks").hidden = !t?.pop;
    el("townProject").hidden = !t?.pop || !!p;
    mark(el("star"), d.star ? "pinned" : "pin");
    el("star").title = p
      ? l("Избранный житель", "Favourite person")
      : l("Избранное государство", "Favourite realm");
    el("star").setAttribute("aria-pressed", String(!!d.star));
    el("follow").hidden = !p?.health;
    el("follow").classList.toggle("on", d.following);
    el("follow").setAttribute("aria-pressed", String(d.following));
    el("lines").textContent = d.lines.map(tr).join("\n");
    const id = p ? "p" + p.serial : "t" + d.town;
    if (identity !== id) {
      container.scrollTop = 0;
      identity = id;
    }
    const key = JSON.stringify([
      t,
      p,
      d.house,
      d.related,
      d.atSchool,
      d.stuck,
      d.sheltering,
      d.seekingCare,
    ]);
    // A live report must not close a native list while the player is using it.
    if (
      last === key ||
      (profile.contains(document.activeElement) &&
        document.activeElement?.tagName === "SELECT" &&
        profile.dataset.id === id)
    )
      return;
    profile.dataset.id = id;
    last = key;
    profile.replaceChildren();
    el("cardTitle").textContent = tr(p ? "Житель" : t ? "Город" : "Инспектор");
    if (t) {
      if (p) showPerson(p, t, d);
      else showTown(t, d);
    }
  };
}
