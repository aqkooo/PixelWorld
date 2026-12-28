import { watchtower } from "./registry/services";
import { research } from "./discoveries";
import { Game, dist } from "./game";
import { Random } from "./math/rng";
import { line } from "./registry/tools";
import { water } from "./registry/materials";
import { habitat } from "./wildlife";
import { storyById, type StoryId } from "./registry/stories";
import { surge } from "./waterCycle";

// Deliberately fictional settlements, placed near rivers and coasts. Countries
// grow from their villages rather than inheriting present-day political borders.
const origins = [
  [31, 30],
  [113, 33],
  [-99, 19],
  [15, 47],
  [78, 24],
  [-48, -17],
  [35, -2],
  [151, -33],
  [70, 46],
  [139, 36],
  [-90, 33],
  [-71, -34],
  [43, 34],
  [7, 9],
  [24, -27],
  [105, 12],
  [-78, -5],
  [2, 48],
  [39, 56],
  [-118, 37],
  [110, -7],
  [-2, 36],
  [89, 23],
  [130, -14],
];
function scatter(
  g: Game,
  r: Random,
  x: number,
  y: number,
  spread: number,
  count: number,
) {
  const kinds = [
    "Олень",
    "Овца",
    "Птица",
    "Заяц",
    "Утка",
    "Стая рыб",
    "Пчёлы",
    "Медведь",
    "Волк",
  ];
  for (let j = 0; j < count && g.animals.length < 240; j++) {
    const k = kinds[j % (kinds.length + 3)] ?? "Олень";
    for (let i = 0; i < 12; i++) {
      const u = Math.round(x + (r.next() - 0.5) * spread),
        v = Math.round(y + (r.next() - 0.5) * spread);
      if (habitat(g, k, u, v) && (k !== "Утка" || water(g.w.read(u, v)))) {
        g.animals.push({ x: u, y: v, kind: k, food: 200 });
        break;
      }
    }
  }
}
export function populate(
  g: Game,
  count: number,
  wild: boolean,
  names?: readonly string[],
  mixed = false,
) {
  const c = g.w.c,
    r = new Random(c.seed + 983);
  const separation = Math.min(
    // Keep nearby capitals in their own regions on the Earth map.
    c.template === 6 ? Math.max(28, Math.min(110, c.width / 36)) : 110,
    Math.max(28, Math.sqrt((c.width * c.height) / Math.max(1, count)) * 0.34),
  );
  for (let i = 0; i < Math.min(24, count); i++) {
    const anchor = c.template === 6 ? origins[i] : undefined;
    for (let attempt = 0; attempt < 200; attempt++) {
      const near = anchor && attempt < 112;
      const x = Math.floor(
          near
            ? ((anchor[0] + 180) * c.width) / 360 +
                (r.next() - 0.5) * attempt * 0.48
            : r.next() * c.width,
        ),
        y = Math.floor(
          near
            ? ((90 - anchor[1]) * c.height) / 180 +
                (r.next() - 0.5) * attempt * 0.48
            : r.next() * c.height,
        );
      if (
        ![4, 5, 14, 22, 25].includes(g.w.read(x, y)) ||
        g.towns.some((t) => dist(t, { x, y }) < separation)
      )
        continue;
      if (
        attempt < 130 &&
        (!g.walk(x - 2, y) ||
          !g.walk(x + 2, y) ||
          !g.walk(x, y - 2) ||
          !g.walk(x, y + 2))
      )
        continue;
      // One realm of each people in turn, humans every other time.
      g.found(x, y, 12, undefined, mixed ? [0, 1, 3, 2, 0, 3][i % 6] : 0);
      if (names?.[i] && g.towns.length === i + 1) nameTown(g, i, names[i]);
      if (wild) scatter(g, r, x, y, 55, 8);
      break;
    }
  }
  if (wild)
    scatter(g, r, c.width / 2, c.height / 2, Math.min(c.width, c.height), 36);
}
function nameTown(g: Game, i: number, name: string) {
  const t = g.towns[i];
  const event = g.history.find(
    (e) => e.type === 0 && e.x === t.x && e.y === t.y,
  );
  if (event) event.msg = "Основан " + name;
  t.name = name;
  g.nations[t.nation].name = name;
}
export function demo(g: Game) {
  const r = new Random(420);
  g.found(211, 235, 17);
  g.found(281, 251, 20);
  g.found(218, 172, 12, undefined, 1);
  g.found(360, 243, 14, undefined, 2);
  g.found(122, 244, 11);
  const names = [
    "Лазурная бухта",
    "Речная слобода",
    "Бор",
    "Восточный мыс",
    "Залесье",
  ];
  for (const [i, t] of g.towns.entries()) {
    nameTown(g, i, names[i]);
    const n = g.nations[t.nation];
    n.name = ["Арден", "Велория", "Северия", "Азур", "Ривен"][i];
    n.color = ["#f37846", "#4b9cfa", "#b485eb", "#e6b137", "#51d5a3"][i];
    t.culture = n.culture = i % 3;
    n.knowledge = i === 0 ? 440 : i === 1 ? 510 : 270;
    if (i) g.relation(i - 1, i, 1);
  }
  const track = [
    [211, 235],
    [222, 237],
    [228, 240],
    [250, 240],
    [258, 245],
    [270, 245],
    [281, 251],
  ];
  for (let i = 1; i < track.length; i++) {
    line(track[i - 1][0], track[i - 1][1], track[i][0], track[i][1], (x, y) => {
      if (g.walk(x, y) && g.w.read(x, y) !== 24)
        g.w.write(x, y, 16, undefined, undefined, false);
      else if (water(g.w.read(x, y)))
        g.w.write(x, y, 24, undefined, undefined, false);
    });
  }
  scatter(g, r, 251, 233, 145, 66);
  // Start with an existing economy so that crossings, crops and fishing boats
  // are visible immediately. The new-world dialog also supports an empty map.
  for (let i = 0; i < 324; i++) g.step();
}

// Settlements, trade partners and a small head start are the only special
// rules at creation. Finished buildings, ships and flights are all produced
// by the ordinary simulation. The saved game needs no setup code to resume.
const capitals = [
  "Мирай",
  "Шаньлин",
  "Аркана",
  "Бронница",
  "Сурия",
  "Арбор",
  "Кивала",
  "Коралловый мыс",
  "Тенгри",
  "Акино",
  "Лейквуд",
  "Эстель",
  "Нурия",
  "Окема",
  "Золотая гавань",
  "Лотос",
  "Амару",
  "Беллерив",
  "Златоречье",
  "Сьерра",
  "Селат",
  "Фарос",
  "Восточная дельта",
  "Кайра",
];
export function beginStory(id: StoryId) {
  const spec = storyById(id)!;
  const g = new Game({ ...spec.config });
  if (id === "bastion") {
    g.found(250,250,32);
    nameTown(g,0,"Янтарный дозор");
    const city=g.towns[0];
    city.soldiers=6;
    city.stock[2]+=48;
    city.stock[0]+=180;
    city.houses.push({kind:watchtower,x:251,y:250,hp:100,level:1});
  } else if (id === "spark") {
    g.found(250, 250, 16);
    research(g, 0, true);
  } else if (id === "flood") {
    demo(g);
    for (const i of [2, 4]) {
      const t = g.towns[i];
      g.relation(0, i, 2);
      t.stock[0] += 80;
      t.stock[1] += 28;
      t.stock[2] += 16;
    }
    surge(g, 234, 240, 32);
  } else if (id === "hearths") {
    g.found(211, 235, 12);
    g.found(281, 251, 12);
    nameTown(g, 0, "Кремень");
    nameTown(g, 1, "Тихий Лог");
    scatter(g, new Random(137), 251, 233, 145, 56);
  } else {
    const modern = id === "earth";
    const names = modern
      ? capitals
      : [
          "Гавань ветров",
          "Остров маяков",
          "Пенистый риф",
          "Соль",
          "Крепость волн",
          "Лазурь",
        ];
    populate(g, names.length, true, names);
    for (const [i, t] of g.towns.entries()) {
      t.stock[1] += modern ? 115 : 50;
      t.stock[2] += modern ? 92 : 32;
      if (modern) {
        t.stock[3] += 14;
        t.stock[5] += 16;
        g.nations[i].gold += 18;
      }
      if (!modern) {
        for (let j = 0; j < i; j++) g.relation(i, j, i - j === 1 ? 2 : 1);
      } else {
        const nearest = g.towns
          .map((a, k) => ({ k, d: dist(t, a) }))
          .filter((a) => a.k !== i)
          .sort((a, b) => a.d - b.d);
        for (const [k, a] of nearest.slice(0, 4).entries())
          if (!g.relation(i, a.k)) g.relation(i, a.k, k ? 1 : 2);
      }
    }
    g.laws.research = g.laws.projects = false;
    for (let j = 0; j < 411; j++) g.step();
    g.laws.research = g.laws.projects = true;
  }
  // A story follows its own script.
  g.laws.ages = g.laws.calamities = g.laws.wonders = false;
  g.story = {
    id,
    start: g.tick,
    done: spec.goals.map(() => -1),
    deliveries: 0,
  };
  if (id === "bastion") {
    g.story.waves=1;
    g.brush("Горнило",274,250,0);
  }
  return g;
}
