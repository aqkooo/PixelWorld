// Peoples of the world. The index is stored with every resident, town and
// realm, so new peoples go at the end. Zero is also what old saves mean.
export const races = [
  {
    name: ["Люди", "Humans"],
    tool: "Поселенцы",
    note: ["Быстро осваивают новые земли и ремёсла.", "Quick to settle and to learn."],
    life: 0, // extra quarters of a year
    breed: 1, // chance of a child each season, above one means twins
    study: 0,
    attack: 0,
    defence: 0,
    crops: 0, // extra goods for a load of food or timber
    ores: 0, // extra goods for a load of stone, ore or gold
    draft: 5, // one soldier for so many residents
  },
  {
    name: ["Эльфы", "Elves"],
    tool: "Эльфы",
    note: [
      "Живут вдвое дольше, кормятся лесом, детей у них мало. С орками враждуют.",
      "Live twice as long and feed on the forest, but raise few children. Enemies of the orcs.",
    ],
    life: 360,
    breed: 0.55,
    study: 1,
    attack: 1,
    defence: 2,
    crops: 2,
    ores: 0,
    draft: 5,
  },
  {
    name: ["Гномы", "Dwarves"],
    tool: "Гномы",
    note: [
      "Добывают больше камня и руды и крепко держат оборону. С орками враждуют.",
      "Dig up more stone and ore and hold their walls. Enemies of the orcs.",
    ],
    life: 160,
    breed: 0.75,
    study: 1,
    attack: 1,
    defence: 5,
    crops: 0,
    ores: 3,
    draft: 5,
  },
  {
    name: ["Орки", "Orcs"],
    tool: "Орки",
    note: [
      "Быстро плодятся, медленно учатся и ходят в набеги. Воюют с эльфами и гномами.",
      "Multiply fast, learn slowly and love a raid. At war with elves and dwarves.",
    ],
    life: -60,
    breed: 1.3,
    study: -2,
    attack: 4,
    defence: 0,
    crops: 0,
    ores: 0,
    draft: 3,
  },
] as const;
export const settlers: readonly string[] = races.map((r) => r.tool);
// How much two peoples dislike each other, from zero to one.
const grudges = [
  [0, 0, 0, 0.35],
  [0, 0, 0.12, 1],
  [0, 0.12, 0, 1],
  [0.35, 1, 1, 0],
];
export const grudge = (a = 0, b = 0) => grudges[a][b];

const words = (s: string) => s.split(" ");
const towns = [
  undefined,
  [words("Сиа Ива Лие Нэа Эви Ола Фиа Аэ"), words("лист росса вия тэль шель ниа")],
  [words("Гар Бур Дум Кром Хаг Брон Штоль Рогг"), words("горн камень дол свод жила врата")],
  [words("Грак Ург Краг Заг Рук Мог Шур Дрог"), words("клык хаш дур так рыл гар")],
];
const people = [
  undefined,
  [
    words("Нэвиа Сиоль Аэра Лиэн Ваэль Тиас Ориэ Юнэль Мирэ Сэлви Ильмо Фаэн Иллэ Рианэ Эстэ Олиэ"),
    words("Роса Листва Сумрак Ручей Перо Папоротник Туман Лунь Полынь Шёпот Звон Ветвь"),
  ],
  [
    words("Борг Дорна Гуна Хольд Ферра Брик Тода Гримма Рогг Ульда Кромм Магда Торн Берта Храфн Дагна"),
    words("Молот Кирка Гранит Медь Наковальня Борода Руда Уголь Клёпка Горн Засов Кремень"),
  ],
  [
    words("Грак Ушра Морг Зура Кхар Шага Рунга Бруг Драка Газга Урза Хрок Мазга Тург Яхра Скарг"),
    words("Клык Кость Череп Топор Шрам Волк Кулак Дым Шип Гром Рог Рёв"),
  ],
];
export function townName(race: number, a: number, b: number) {
  const set = towns[race];
  if (set) return set[0][a % set[0].length] + set[1][b % set[1].length];
}
export function givenName(race: number, a: number, b: number) {
  const set = people[race];
  if (set) return set[0][a % set[0].length] + " " + set[1][b % set[1].length];
}
