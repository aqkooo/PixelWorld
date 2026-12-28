import { temple } from "./faith";

// Both follow the temple in the list of building numbers.
export const library = temple + 1,
  monument = temple + 2,
  lastBuilding = monument;
const syllables = [
  ["ар", "вен", "ло", "мир", "та", "сол", "ке", "дан", "ри", "ост"],
  ["лиэ", "наэ", "сиа", "вио", "эль", "оэ", "фиа", "тиль"],
  ["гор", "дум", "брок", "хаз", "рун", "штек", "мог", "бар"],
  ["гра", "ург", "шак", "зог", "рух", "кхар", "муг", "дрэ"],
];
export function tongueName(seed: number, race: number) {
  const set = syllables[race];
  const word = set[seed % set.length] + set[(seed >>> 6) % set.length] + ((seed >>> 12) % 3 ? "" : set[(seed >>> 14) % set.length]);
  return word[0].toUpperCase() + word.slice(1);
}
// A word of the tongue, shown when its speakers talk.
export const greeting = (seed: number, race: number, k: number) =>
  syllables[race][(seed >>> (k * 5)) % syllables[race].length];
export const topics = [
  { name: ["Летопись", "Chronicle"], gain: 1, note: ["о событии", "of an event"] },
  { name: ["Трактат", "Treatise"], gain: 3, note: ["о ремёслах", "on the crafts"] },
  { name: ["Песнь", "Saga"], gain: 1, note: ["о герое", "of a hero"] },
  { name: ["Поучение", "Teachings"], gain: 1, note: ["о вере", "of the faith"] },
  { name: ["Травник", "Herbal"], gain: 2, note: ["о зверях и травах", "of beasts and herbs"] },
] as const;
export const relicKinds = [
  { name: ["Корона", "Crown"] },
  { name: ["Рог", "Horn"] },
  { name: ["Чаша", "Chalice"] },
  { name: ["Чешуя", "Scale"] },
  { name: ["Посох", "Staff"] },
] as const;
const relicNames = [
  ["Полуночи", "of Midnight"], ["Семи дорог", "of Seven Roads"], ["Первого снега", "of the First Snow"],
  ["Старой реки", "of the Old River"], ["Тихого грома", "of Quiet Thunder"], ["Падшей звезды", "of the Fallen Star"],
  ["Янтарного берега", "of the Amber Shore"], ["Последней стражи", "of the Last Watch"], ["Каменного сна", "of Stone Sleep"],
  ["Медного солнца", "of the Copper Sun"], ["Дальнего костра", "of the Far Fire"], ["Белой волчицы", "of the White Wolf"],
] as const;
export const relicName = (kind: number, seed: number, lang = 0) =>
  relicKinds[kind].name[lang] + " " + relicNames[(seed >>> 3) % relicNames.length][lang];
export const passages = [
  ["Создана", "Made by"],
  ["Унаследована", "Inherited by"],
  ["В сокровищнице", "Kept in"],
  ["Захвачена", "Seized by"],
  ["Найдена", "Found by"],
  ["Утеряна", "Lost near"],
] as const;
