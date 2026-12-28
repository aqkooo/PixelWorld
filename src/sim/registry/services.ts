/** Kind indices are part of saved worlds. Extend the list only at the end. */
export const services = [
  [
    "Школа",
    "School",
    4,
    10,
    "Обучает детей и повышает грамотность",
    "Teaches children and raises literacy",
  ],
  [
    "Дозорная башня",
    "Watchtower",
    5,
    12,
    "Усиливает гарнизон при осаде",
    "Strengthens the defending garrison",
  ],
  [
    "Лечебница",
    "Clinic",
    7,
    12,
    "Сокращает болезни и помогает раненым",
    "Treats sickness and wounded residents",
  ],
  [
    "Пожарное депо",
    "Fire station",
    8,
    14,
    "Тушит огонь возле города при наличии колодца",
    "Puts out local fires when a well is available",
  ],
  [
    "Вокзал",
    "Station",
    8,
    16,
    "Ускоряет поезда на торговых путях",
    "Speeds up rail freight",
  ],
  [
    "Городской сад",
    "City park",
    9,
    18,
    "Снижает загрязнение, улучшает настроение жителей",
    "Reduces pollution and improves morale",
  ],
] as const;
export const serviceStart = 21;
export const school = 21,
  watchtower = 22,
  clinic = 23,
  firehouse = 24,
  station = 25,
  park = 26;
export const supplies = [
  ["Еда", "Food"],
  ["Древесина", "Timber"],
  ["Камень", "Stone"],
  ["Руда", "Ore"],
  ["Золото", "Gold"],
  ["Товары", "Goods"],
] as const;
