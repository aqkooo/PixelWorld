// Game stages are intentionally compressed. Dates denote scenarios, not a historical calendar.
export const eras = [
  [
    "Каменный век",
    "Stone Age",
    "Охота и собирательство поддерживают лагерь.",
    "Hunting and gathering supply the camp.",
  ],
  [
    "Неолит",
    "Neolithic",
    "Земледелие и орошение увеличивают урожай.",
    "Irrigation and farming improve harvests.",
  ],
  [
    "Бронзовый век",
    "Bronze Age",
    "Литьё открывает мастерские и обработку руды.",
    "Casting unlocks workshops and ore processing.",
  ],
  [
    "Железный век",
    "Iron Age",
    "Железные инструменты ускоряют добычу. Снаряжение усиливает войско.",
    "Iron tools improve mining and equipment strengthens troops.",
  ],
  [
    "Античность",
    "Antiquity",
    "Письменность ускоряет обучение. Паруса открывают порты и колонии.",
    "Writing accelerates learning. Sails unlock ports and colonies.",
  ],
  [
    "Средневековье",
    "Middle Ages",
    "Укрепления защищают города. Мельницы дают больше пищи.",
    "Fortifications protect towns. Mills produce more food.",
  ],
  [
    "Возрождение",
    "Renaissance",
    "Печатные станки распространяют знания. Мощёные дороги ускоряют торговлю.",
    "Printing spreads knowledge. Paved roads speed trade.",
  ],
  [
    "Просвещение",
    "Enlightenment",
    "Академии и санитария ускоряют исследования и лечение.",
    "Academies and sanitation improve research and recovery.",
  ],
  [
    "Промышленная эпоха",
    "Industrial Age",
    "Уголь и пар питают фабрики и поезда. Загрязнение ухудшает здоровье.",
    "Coal and steam power factories and trains. Pollution harms health.",
  ],
  [
    "Электрификация",
    "Electrification",
    "Электростанции питают города. Больницы снижают смертность.",
    "Power stations supply cities. Hospitals reduce mortality.",
  ],
  [
    "Моторизация",
    "Motor Age",
    "Нефть питает грузовики. Механизация увеличивает урожай.",
    "Oil fuels freight trucks and mechanized farming.",
  ],
  [
    "Авиация",
    "Aviation",
    "Аэропорты открывают воздушные маршруты через горы и моря.",
    "Airports connect cities across mountains and seas.",
  ],
  [
    "Космическая эра",
    "Space Age",
    "Спутники улучшают урожай и предупреждают о бедствиях.",
    "Satellites improve harvests and disaster response.",
  ],
  [
    "Компьютерная эра",
    "Computer Age",
    "Микросхемы автоматизируют производство и лаборатории.",
    "Chips automate production and laboratories.",
  ],
  [
    "Интернет",
    "Internet",
    "Сети передают знания союзникам и приносят доход от услуг.",
    "Networks share research with allies and earn service revenue.",
  ],
  [
    "Энергопереход",
    "Energy transition",
    "Солнечные станции работают днём. Аккумуляторы запасают избыток, ночью помогают ветер и уголь.",
    "Solar plants charge batteries during the day. Stored power, wind and coal supply the night shift.",
  ],
  [
    "2026 · Эра ИИ",
    "2026 · AI era",
    "Центры обработки данных используют чипы и энергию для автоматизации, лечения и логистики.",
    "Data centers use chips and power for automation, medicine and logistics.",
  ],
] as const;
export const priorities = [
  ["Баланс", "Balanced"],
  ["Наука", "Research"],
  ["Промышленность", "Industry"],
  ["Экология", "Environment"],
  ["Медицина", "Healthcare"],
] as const;
export const facilities = [
  ["Фабрика", "Factory"],
  ["Электростанция", "Power plant"],
  ["Нефтебаза", "Fuel depot"],
  ["Аэропорт", "Airport"],
  ["Космодром", "Spaceport"],
  ["Завод чипов", "Chip foundry"],
  ["Узел связи", "Network hub"],
  ["Солнечная станция", "Solar farm"],
  ["Дата-центр", "Data center"],
] as const;
export const lastEra = eras.length - 1;
export const storageCapacity = 36;
export const era = (knowledge: number) =>
  Math.min(lastEra, Math.floor(knowledge / 100));
export const economy = () => ({
  literacy: 0,
  approval: 65,
  coal: 0,
  oil: 0,
  power: 0,
  solar: 0,
  thermal: 0,
  wind: 0,
  battery: 0,
  smog: 0,
  chips: 0,
  health: 0,
  signal: 0,
  ai: 0,
});
export const modes = [
  ["Пешком", "Foot"],
  ["Поезд", "Train"],
  ["Грузовик", "Truck"],
  ["Самолёт", "Plane"],
] as const;
export const governments = [
  ["Совет старейшин", "Council of elders"],
  ["Монархия", "Monarchy"],
  ["Республика", "Republic"],
  ["Федерация", "Federation"],
] as const;
export const government = (age: number) =>
  age < 3 ? 0 : age < 7 ? 1 : age < 12 ? 2 : 3;
export const taxes = [
  ["Низкие налоги", "Low tax"],
  ["Обычные налоги", "Standard tax"],
  ["Высокие налоги", "High tax"],
] as const;
