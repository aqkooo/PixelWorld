// Ages of the world: years when the whole climate leans one way.
// Their numbers are saved, so new ages go at the end.
export const ages = [
  { name: ["Тихий век", "Quiet Age"], degrees: 0, wet: 0, rain: 0, drought: 0, storm: 0, yield: 1, art: "Луг" },
  { name: ["Век солнца", "Age of Sun"], degrees: 6, wet: -18, rain: -4, drought: 12, storm: 0, yield: 1, art: "Засуха" },
  { name: ["Век льда", "Age of Ice"], degrees: -13, wet: 0, rain: 6, drought: 0, storm: 0, yield: 0.85, art: "Лёд" },
  { name: ["Век дождей", "Age of Rains"], degrees: -2, wet: 36, rain: 26, drought: -10, storm: 2, yield: 1.05, art: "Дождь" },
  { name: ["Век туманов", "Age of Mists"], degrees: -3, wet: 24, rain: 4, drought: -10, storm: 0, yield: 0.95, art: "Камыши" },
  { name: ["Век бурь", "Age of Storms"], degrees: 0, wet: 12, rain: 8, drought: 0, storm: 14, yield: 0.92, art: "Гроза" },
  { name: ["Век чудес", "Age of Wonders"], degrees: 1, wet: 8, rain: 0, drought: 0, storm: 0, yield: 1.1, art: "Аномалия" },
  { name: ["Век пепла", "Age of Ash"], degrees: -5, wet: -8, rain: 0, drought: 6, storm: 0, yield: 0.78, art: "Пепел" },
] as const;
export const ageLength = 1600;
export const anomalies = [
  ["Сад наизнанку", "Garden Inside Out"],
  ["Кристальный шторм", "Crystal Storm"],
  ["Тихое время", "Still Time"],
] as const;
export const spirits = [
  ["Дух леса", "Forest spirit"],
  ["Дух воды", "Water spirit"],
  ["Дух камня", "Stone spirit"],
] as const;
