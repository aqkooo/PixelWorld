// The array index is the unlocking era. The numeric building IDs are part
// of a save file. New landmarks go at the end, just like ordinary services.
export const sites = {
  smokehouse: 27,
  terraces: 28,
  foundry: 29,
  quarry: 30,
  aqueduct: 31,
  fortress: 32,
  press: 33,
  observatory: 34,
  hoist: 35,
  workshop: 36,
  silo: 37,
  airlift: 38,
  radar: 39,
  lab: 40,
  exchange: 41,
  wind: 42,
  robotics: 43,
} as const;
export const projectStart = sites.smokehouse;
export const materialsNeeded = [1, 2, 5] as const;
function project(
  ru: string,
  en: string,
  desc: string,
  hint: string,
  cost: readonly [number, number, number],
  steps: number,
) {
  return { name: [ru, en], text: [desc, hint], cost, steps };
}
export const projects = [
  project(
    "Коптильня",
    "Smokehouse",
    "Даёт место ещё для 64 порций. Когда пищи мало, охотники делятся запасами.",
    "Stores 64 more meals. Hunters share provisions during shortages.",
    [5, 2, 0],
    5,
  ),
  project(
    "Террасные сады",
    "Terraced gardens",
    "Поля дают ещё 2 порции за сбор в тёплую погоду.",
    "Fields yield two additional meals per warm-weather harvest.",
    [6, 5, 0],
    6,
  ),
  project(
    "Литейный двор",
    "Bronze foundry",
    "При выплавке из руды получается вдвое больше товаров.",
    "Doubles the goods smelted from ore.",
    [7, 6, 0],
    6,
  ),
  project(
    "Каменоломня",
    "Stone quarry",
    "Даёт по 2 камня за смену. Это помогает строить жильё и мостить улицы.",
    "Provides two stone each shift for housing and paving.",
    [7, 7, 1],
    7,
  ),
  project(
    "Акведук",
    "Aqueduct",
    "Даёт 8 единиц здоровья и снабжает пожарных водой даже без колодца.",
    "Adds 8 public health points and supplies firefighters without a well.",
    [6, 12, 1],
    8,
  ),
  project(
    "Цитадель",
    "Citadel",
    "Даёт гарнизону 5 дополнительных очков защиты при осаде.",
    "Adds five points to the garrison’s defence in a siege.",
    [10, 14, 2],
    10,
  ),
  project(
    "Типография",
    "Printing house",
    "Грамотность растёт на 3 пункта быстрее за учебный цикл.",
    "Adds three extra literacy points per school cycle.",
    [9, 7, 2],
    7,
  ),
  project(
    "Обсерватория",
    "Observatory",
    "Ускоряет исследования. Город получает 3 дополнительных очка до учёта сложности эпохи.",
    "Adds three research points before the era difficulty adjustment.",
    [9, 10, 2],
    9,
  ),
  project(
    "Паровая шахта",
    "Steam mine",
    "Превращает единицу угля в две единицы руды за смену.",
    "Turns one unit of coal into two ore each shift.",
    [11, 12, 3],
    9,
  ),
  project(
    "Электромастерская",
    "Electrical workshop",
    "За единицу энергии ремонтирует самое повреждённое здание на 12 пунктов.",
    "Repairs 12 points of damage to the most damaged building for one unit of power.",
    [9, 11, 3],
    8,
  ),
  project(
    "Элеватор",
    "Grain elevator",
    "Увеличивает запас продовольствия на 240 порций. Механизация полей даёт больше еды.",
    "Stores 240 extra meals. Mechanised fields yield more food.",
    [10, 13, 3],
    8,
  ),
  project(
    "Санитарная авиация",
    "Air ambulance",
    "Тратит топливо на вылеты к раненым. Лечит до четырёх жителей города за раз.",
    "Uses fuel to reach the wounded. Treats up to four townspeople per sortie.",
    [12, 12, 4],
    10,
  ),
  project(
    "Метеорадар",
    "Weather radar",
    "Даёт урожаю защиту от засухи, ускоряет эвакуацию до запуска спутника.",
    "Buffers drought losses and speeds up evacuations even before a satellite launch.",
    [10, 15, 4],
    10,
  ),
  project(
    "Центр микроэлектроники",
    "Microelectronics lab",
    "Завод выпускает ещё две микросхемы за цикл при наличии сырья и энергии.",
    "The chip plant makes two extra chips per cycle when supplied with power and materials.",
    [11, 13, 5],
    10,
  ),
  project(
    "Электронная биржа",
    "Online exchange",
    "При работающей сети удваивает доход от цифровых услуг.",
    "Doubles digital service revenue while connected to the network.",
    [12, 14, 5],
    11,
  ),
  project(
    "Ветропарк",
    "Wind farm",
    "Даёт 8 единиц энергии и снижает загрязнение. Помогает обходиться без угля.",
    "Provides eight units of power and reduces smog and reliance on coal.",
    [14, 16, 5],
    12,
  ),
  project(
    "Центр робототехники",
    "Robotics hub",
    "Работающий ИИ удваивает выпуск товаров и еды от автоматизации.",
    "A powered AI centre doubles the goods and food from automation.",
    [14, 16, 6],
    12,
  ),
] as const;
export type Project = {
  id: number;
  x: number;
  y: number;
  work: number;
  auto: boolean;
};
export const invested = (id: number, work: number, i: number) =>
  Math.floor((work * projects[id].cost[i]) / projects[id].steps);
export const projectReason = {
  ready: ["Идёт строительство", "Under construction"],
  ground: ["Нужна сухая земля", "Dry land needed"],
  food: ["Закончилась еда", "Out of food"],
  age: ["Нужна другая эпоха", "Requires a later era"],
  timber: ["Не хватает дерева", "Waiting for timber"],
  stone: ["Не хватает камня", "Waiting for stone"],
  goods: ["Не хватает товаров", "Waiting for goods"],
  busy: ["В городе уже идёт стройка", "This town already has a building site"],
  built: ["Уже построено", "Already built"],
  space: ["Нет свободного места на суше", "No suitable land available"],
  noTown: ["Город опустел", "Town abandoned"],
} as const;
