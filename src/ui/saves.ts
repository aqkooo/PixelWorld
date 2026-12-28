import { keep, pack, shelf, slot, unpack, type About } from "./archive";
import { icon } from "./icons";
import { mark } from "./controls";
import { local as l, tr, english } from "./language";

const el = (id: string) => document.getElementById(id)!;
const dialog = () => el("files") as HTMLDialogElement;
const slots = ["0", "1", "2"];
const auto = "auto",
  spare = "previous",
  older = "earlier";
const every = 90_000;
type Options = {
  send: (action: string, data?: object) => void;
  note: (text: string) => void;
  loading: () => void;
  running: () => boolean;
};

// Manual slots, the automatic save and the offer to go on with it. The world
// is written only after the player has changed something, so opening the game
// and looking at the demo valley never replaces a real game.
export function saves({ send, note, loading, running }: Options) {
  let mine = false,
    // The first automatic save of a new world moves the older one aside.
    continued = false,
    pending = false,
    // Edits made on pause are worth a save too.
    dirty = false,
    pause = every;
  const offer = el("resume");
  const line = (a?: About) =>
    a
      ? tr("Год") + " " + (1 + Math.floor(a.tick / 160)) + " · " +
        a.people.toLocaleString(english ? "en" : "ru") + " " + l("жит.", "people") + " · " +
        a.width + "×" + a.height + " · " +
        new Date(a.time).toLocaleString(english ? "en" : "ru", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
      : l("Запись без описания", "Saved without details");

  async function load(source: Promise<Blob>, own = false) {
    try {
      const json = await unpack(await source);
      loading();
      const kept = leave();
      send("load", { json });
      touch();
      continued = own || kept;
    } catch (e) {
      note(String(e instanceof Error ? e.message : e));
    }
    dialog().close();
  }
  // The game on screen goes to the spare place before another one replaces it.
  function leave() {
    if (mine) send("save", { slot: spare });
    return mine;
  }
  function touch() {
    // The first minutes of a game matter too.
    if (!mine) setTimeout(request, 10_000);
    mine = dirty = true;
    offer.hidden = true;
  }
  async function list() {
    const rows = await shelf([auto, spare, older, ...slots]).catch(() => []);
    el("slots").replaceChildren(
      ...rows
        .filter((r) => r.full || slots.includes(r.name))
        .map((r) => {
          const row = document.createElement("div"),
            text = document.createElement("div"),
            title = document.createElement("strong"),
            info = document.createElement("span");
          row.className = "slot";
          title.textContent =
            r.name === auto ? l("Автосохранение", "Autosave")
            : r.name === spare ? l("Прошлая игра", "Previous game")
            : r.name === older ? l("Позапрошлая игра", "Earlier game")
            : tr(["Мир I", "Мир II", "Мир III"][+r.name]);
          info.textContent = r.full ? line(r.about) : l("Свободно", "Empty");
          text.append(title, info);
          row.append(icon(!slots.includes(r.name) ? "Эпохи" : r.full ? "Мирок" : "Архив"), text);
          const act = (label: string, click: () => void) => {
            const b = document.createElement("button");
            b.textContent = label;
            b.setAttribute("aria-label", label + " · " + title.textContent);
            b.onclick = click;
            row.append(b);
          };
          if (slots.includes(r.name))
            act(tr("Записать"), () => {
              if (!r.full || confirm(tr("Записать мир в выбранный слот с заменой?")))
                send("save", { slot: r.name });
            });
          if (r.full) act(tr("Загрузить"), () => void load(slot(r.name), r.name === auto));
          return row;
        }),
    );
  }
  function request() {
    if (!mine || pending) return;
    pending = true;
    dirty = false;
    send("save", { slot: auto });
  }
  // The desktop shell waits for this before it closes the window.
  const waiting: (() => void)[] = [];
  const settle = () => {
    pending = false;
    for (const go of waiting.splice(0)) go();
  };
  window.pixelLeave = () => {
    if (!mine) return Promise.resolve();
    request();
    return new Promise<void>((go) => waiting.push(go));
  };
  async function store(name: string, json: string, about: About, ms: number) {
    try {
      const blob = await pack(json);
      if (name === auto) {
        await keep(auto, blob, about, continued ? [] : [spare, older]);
        continued = true;
        // Huge worlds take a moment to write. Do that less often.
        pause = ms > 250 ? every * 4 : every;
        return;
      }
      await keep(name, blob, about, name === spare ? [older] : []);
      if (name === spare) return;
      note("Мир записан");
    } finally {
      if (name === auto) settle();
    }
  }
  const tick = () => {
    if ((running() || dirty) && !document.hidden) request();
    setTimeout(tick, pause);
  };
  setTimeout(tick, pause);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) request();
  });
  el("archive").onclick = () => {
    void list().then(() => dialog().showModal());
  };
  void shelf([auto]).then(([r]) => {
    if (!r?.full || mine) return;
    const go = document.createElement("button"),
      text = document.createElement("span"),
      no = document.createElement("button");
    text.textContent = line(r.about);
    go.textContent = l("Продолжить", "Continue");
    go.className = "highlight";
    go.onclick = () => void load(slot(auto), true);
    no.setAttribute("aria-label", tr("Закрыть"));
    mark(no, "close");
    no.onclick = () => (offer.hidden = true);
    offer.replaceChildren(icon("Эпохи"), text, go, no);
    offer.hidden = false;
  }, () => {});
  return {
    load, store, touch,
    // A new world starts its own line of automatic saves.
    fresh: () => {
      const kept = leave();
      touch();
      continued = kept;
      setTimeout(request, 10_000);
    },
    failed: settle,
  };
}
