import { apply, type Annals } from "../sim/annals";
import { mark } from "./controls";
import { eventText } from "./chronology";
import { events as eventNames } from "../sim/registry/tools";
import { tr, local as l } from "./language";
import { sheetOf, type Raster } from "./cartography";

// Plays back how the borders moved. The terrain below is today's map.
const eventInk = ["#8be3bc", "#ffd15c", "#f0654a", "#ffb04c"];
export function annalsView(d: Annals, map: Raster, calendar: (tick: number) => string) {
  const box = document.createElement("div");
  box.className = "annals";
  const canvas = document.createElement("canvas");
  const scale = Math.max(1, Math.floor(720 / Math.max(map.w / 8, map.h / 8)));
  const cols = Math.ceil(map.w / 8),
    rows = Math.ceil(map.h / 8);
  const zoom = Math.max(1, Math.min(8, scale));
  canvas.width = cols * zoom;
  canvas.height = rows * zoom;
  canvas.setAttribute("role", "img");
  const ctx = canvas.getContext("2d")!;
  const land = document.createElement("canvas");
  land.width = canvas.width;
  land.height = canvas.height;
  const under = land.getContext("2d")!;
  under.imageSmoothingEnabled = false;
  under.drawImage(sheetOf(map), 0, 0, map.cols, map.rows, 0, 0, land.width, land.height);
  under.fillStyle = "#15171a73";
  under.fillRect(0, 0, land.width, land.height);

  const first = d.frames[0]?.tick ?? d.tick;
  let now = d.tick,
    timer = 0;
  const owners = new Map<number, number>();
  let next = 0;
  const play = document.createElement("button"),
    slider = document.createElement("input"),
    year = document.createElement("strong"),
    legend = document.createElement("div"),
    caption = document.createElement("p");
  legend.className = "annals-realms";
  caption.setAttribute("aria-live", "off");
  slider.type = "range";
  slider.min = String(first);
  slider.max = String(d.tick);
  slider.step = "10";
  slider.setAttribute("aria-label", l("Год на карте", "Year on the map"));

  function seek(tick: number) {
    if (tick < now || !next) {
      owners.clear();
      next = 0;
    }
    now = tick;
    while (next < d.frames.length && d.frames[next].tick <= tick)
      apply(owners, d.frames[next++]);
    slider.value = String(tick);
    draw();
  }
  function draw() {
    ctx.drawImage(land, 0, 0);
    const sizes = new Map<number, number>();
    for (const [cell, realm] of owners) {
      const x = (cell & 2047) * zoom,
        y = (cell >> 11) * zoom;
      sizes.set(realm, (sizes.get(realm) ?? 0) + 1);
      const color = d.realms[realm - 1]?.color ?? "#fff";
      ctx.globalAlpha = 0.62;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, zoom, zoom);
      if (zoom < 3) continue;
      ctx.globalAlpha = 1;
      if (owners.get(cell - 1) !== realm) ctx.fillRect(x, y, 1, zoom);
      if (owners.get(cell + 1) !== realm) ctx.fillRect(x + zoom - 1, y, 1, zoom);
      if (owners.get(cell - 2048) !== realm) ctx.fillRect(x, y, zoom, 1);
      if (owners.get(cell + 2048) !== realm) ctx.fillRect(x, y + zoom - 1, zoom, 1);
    }
    ctx.globalAlpha = 1;
    // Newest first. Fresh events stay on the map for two seasons.
    const recent = d.events.filter((e) => e.tick <= now && e.tick > now - 80 && e.type < 4);
    for (const e of recent.slice(0, 12).reverse()) {
      const x = Math.round((e.x / 8) * zoom),
        y = Math.round((e.y / 8) * zoom);
      ctx.fillStyle = "#15171a";
      ctx.fillRect(x - 5, y - 3, 11, 7);
      ctx.fillRect(x - 3, y - 5, 7, 11);
      ctx.fillStyle = eventInk[e.type];
      ctx.fillRect(x - 3, y - 1, 7, 3);
      ctx.fillRect(x - 1, y - 3, 3, 7);
    }
    year.textContent = calendar(now);
    const event = d.events.find((e) => e.tick <= now);
    caption.textContent = event
      ? tr(eventNames[event.type]) + " · " + eventText(event)
      : l("Мир ещё не знает границ.", "The world has no borders yet.");
    legend.replaceChildren(
      ...[...sizes]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([realm, cells]) => {
          const row = document.createElement("span"),
            swatch = document.createElement("i");
          swatch.style.background = d.realms[realm - 1]?.color ?? "#fff";
          row.append(swatch, (d.realms[realm - 1]?.name ?? "?") + " · " + Math.round((cells * 100) / owners.size) + "%");
          return row;
        }),
    );
    canvas.setAttribute("aria-label", year.textContent + " · " + sizes.size + " " + l("гос.", "realms"));
  }
  const stop = () => {
    clearInterval(timer);
    timer = 0;
    mark(play, "play");
    play.setAttribute("aria-label", l("Показать историю", "Play history"));
  };
  play.onclick = () => {
    if (timer) return stop();
    if (now >= d.tick) seek(first);
    mark(play, "pause");
    play.setAttribute("aria-label", l("Остановить", "Stop"));
    // Any history, short or long, takes about fifteen seconds.
    const step = Math.max(10, Math.ceil((d.tick - first) / 180 / 10) * 10);
    timer = window.setInterval(() => {
      if (!box.isConnected) return stop();
      seek(Math.min(d.tick, now + step));
      if (now >= d.tick) stop();
    }, 83);
  };
  slider.oninput = () => {
    stop();
    seek(Math.min(d.tick, Number(slider.value)));
  };
  const bar = document.createElement("div");
  bar.className = "annals-bar";
  bar.append(play, slider, year);
  box.append(canvas, bar, caption, legend);
  stop();
  seek(d.tick);
  if (d.frames.length < 2) play.disabled = slider.disabled = true;
  return box;
}
