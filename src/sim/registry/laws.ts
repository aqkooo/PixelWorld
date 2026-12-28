export const rules = [
  [
    "projects",
    "Инициатива городов",
    "Town initiative",
    "При избытке припасов города сами начинают особые стройки",
    "Towns with spare supplies commission their own landmarks",
  ],
  [
    "seasons",
    "Смена сезонов",
    "Seasons",
    "Снег, листопад и сроки сбора урожая",
    "Snow, fall colors and harvest times",
  ],
  [
    "weather",
    "Перемены погоды",
    "Weather",
    "Естественные осадки и засухи",
    "Natural rainfall and droughts",
  ],
  [
    "wildfire",
    "Распространение огня",
    "Wildfire",
    "Огонь переходит на сухую растительность",
    "Fire can spread to dry plants",
  ],
  [
    "regrowth",
    "Восстановление леса",
    "Forest regrowth",
    "На вырубках вновь вырастут деревья",
    "Trees can return to cleared ground",
  ],
  [
    "foodChain",
    "Охота и выпас",
    "Hunting and grazing",
    "Хищники преследуют добычу, стада пасутся",
    "Predators chase prey and herds graze",
  ],
  [
    "births",
    "Рождаемость",
    "Births",
    "В сытых городах появляются дети",
    "Thriving towns raise children",
  ],
  [
    "aging",
    "Старение",
    "Aging",
    "Жители стареют и умирают от старости",
    "People age and can die of old age",
  ],
  [
    "infection",
    "Заражение",
    "Contagion",
    "Болезни передаются соседям",
    "Infections spread between neighbours",
  ],
  [
    "expansion",
    "Расселение",
    "Expansion",
    "Переселенцы основывают новые города",
    "Settlers can found new towns",
  ],
  [
    "research",
    "Развитие технологий",
    "Research",
    "Страны изучают новые технологии и переходят в другие эпохи",
    "Nations develop technology and advance through ages",
  ],
  [
    "trade",
    "Торговые караваны",
    "Trade caravans",
    "Отправка еды, топлива и чипов между дружественными городами",
    "Friendly cities exchange food, fuel and chips",
  ],
  [
    "highways",
    "Междугородние дороги",
    "Intercity roads",
    "Караваны прокладывают дороги и мосты через узкие реки",
    "Caravans build roads and bridges across narrow rivers",
  ],
  [
    "relief",
    "Помощь после бедствий",
    "Disaster relief",
    "Города разбивают лагеря, переносят затопленные центры и делятся припасами с союзниками",
    "Towns set up camps, relocate flooded centres and share supplies with allies",
  ],
  [
    "diplomacy",
    "Самостоятельная дипломатия",
    "Independent diplomacy",
    "Державы сами заключают союзы и объявляют войны",
    "States choose peace, alliances and war",
  ],
  [
    "monsters",
    "Чудовища",
    "Monsters",
    "Изредка в горах просыпается дракон, а в руинах поднимаются мёртвые",
    "Now and then a dragon wakes in the mountains or the dead rise in ruins",
  ],
  [
    "mutations",
    "Мутации",
    "Mutations",
    "Изредка дети рождаются с новым признаком",
    "Now and then a child is born with a new trait",
  ],
] as const;
export type Rule = (typeof rules)[number][0];
export type Laws = Record<Rule, boolean>;
export function newLaws(): Laws {
  return Object.fromEntries(rules.map(([key]) => [key, true])) as Laws;
}
export const seasons = [
  ["Весна", "Spring"],
  ["Лето", "Summer"],
  ["Осень", "Autumn"],
  ["Зима", "Winter"],
] as const;
export const weatherTypes = [
  ["Ясно", "Clear"],
  ["Дождь", "Rain"],
  ["Засуха", "Drought"],
  ["Снегопад", "Snow"],
  ["Гроза", "Thunderstorm"],
] as const;
