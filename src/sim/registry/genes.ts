// Heritable traits. The bit of a gene is stored with every resident, so the
// order is part of a save file and new genes go at the end.
export const genes = [
  {
    name: ["Великан", "Giant"],
    people: ["Великаны", "Giants"],
    note: ["Приносит больше, но и ест за двоих", "Carries more and eats for two"],
    color: "#e0a04a",
    keep: 0.8,
  },
  {
    name: ["Быстроногий", "Swift"],
    people: ["Быстроногие", "Swiftfeet"],
    note: ["Шагает вдвое быстрее", "Walks twice as fast"],
    color: "#8fd8f0",
    keep: 0.8,
  },
  {
    name: ["Жаберник", "Gilled"],
    people: ["Жаберники", "Gillfolk"],
    note: ["Не тонет в паводок", "Never drowns in a flood"],
    color: "#46b8a8",
    keep: 0.85,
  },
  {
    name: ["Толстокожий", "Thick-skinned"],
    people: ["Толстокожие", "Thickskins"],
    note: ["Почти не болеет и легче переносит осаду", "Rarely falls ill and endures sieges"],
    color: "#9a9490",
    keep: 0.8,
  },
  {
    name: ["Светящийся", "Luminous"],
    people: ["Светящиеся", "Lightborn"],
    note: ["Светится ночью, раны заживают быстрее", "Glows at night and heals faster"],
    color: "#ffe884",
    keep: 0.75,
  },
  {
    name: ["Смышлёный", "Keen"],
    people: ["Смышлёные", "Keenminds"],
    note: ["Вдвое быстрее набирается опыта", "Learns twice as fast"],
    color: "#c48ff0",
    keep: 0.75,
  },
  {
    name: ["Рогатый", "Horned"],
    people: ["Рогатые", "Hornfolk"],
    note: ["Крепче бьёт и лучше держит город", "Strikes harder and holds the town"],
    color: "#f3e3bd",
    keep: 0.8,
  },
  {
    name: ["Хрупкий", "Frail"],
    people: ["Хрупкие", "Frail folk"],
    note: ["Живёт на двадцать лет меньше", "Lives twenty years less"],
    color: "#f0b8c8",
    keep: 0.5,
  },
] as const;
export const gene = {
  giant: 1,
  swift: 2,
  gills: 4,
  hide: 8,
  glow: 16,
  keen: 32,
  horns: 64,
  frail: 128,
} as const;
const crests = [
  ["Медный", "Copper"], ["Седой", "Hoary"], ["Тихий", "Quiet"], ["Красный", "Red"],
  ["Зимний", "Winter"], ["Лунный", "Moon"], ["Старый", "Old"], ["Горный", "Hill"],
  ["Белый", "White"], ["Чёрный", "Black"], ["Дикий", "Wild"], ["Ясный", "Clear"],
] as const;
const beasts = [
  ["Вяз", "Elm"], ["Ворон", "Raven"], ["Молот", "Hammer"], ["Волк", "Wolf"],
  ["Ключ", "Key"], ["Колос", "Wheat"], ["Парус", "Sail"], ["Ёж", "Hedgehog"],
  ["Колокол", "Bell"], ["Сокол", "Falcon"], ["Щит", "Shield"], ["Кедр", "Cedar"],
  ["Лис", "Fox"], ["Маяк", "Beacon"], ["Камень", "Stone"], ["Рог", "Horn"],
] as const;
export function clanName(id: number, lang = 0) {
  const h = Math.imul(id + 1, 2654435761) >>> 0;
  return crests[(h >>> 4) % crests.length][lang] + " " + beasts[(h >>> 12) % beasts.length][lang];
}
export const clanCrest = (id: number) => {
  const h = Math.imul(id + 1, 2654435761) >>> 0;
  return { hue: h % 360, shape: (h >>> 12) % beasts.length };
};
