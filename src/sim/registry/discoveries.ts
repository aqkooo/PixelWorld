// Each row belongs to one era. Saves persist names, never a UI column or a
// translated label. Both paths can be tried, but only one is active per row.
function idea<K extends string>(id: K, ru: string, en: string, effect: string, hint: string) {
  return { id, name: [ru, en], effect: [effect, hint] };
}
export const discoveries = [
  [
    idea("flint", "Кремнёвые орудия", "Flint tools", "Носильщики приносят на 1 больше дерева или камня за ходку.", "Carry one extra unit of timber or stone per trip."),
    idea("baskets", "Плетёные корзины", "Woven baskets", "В каждой доставке еды от жителя на 1 порцию больше.", "Residents deliver one more meal per food run."),
  ],
  [
    idea("canals", "Оросительные каналы", "Irrigation canals", "В засуху каждое поле даёт ещё 2 порции за сбор.", "Each field yields two extra meals in dry weather."),
    idea("frames", "Каркасные дома", "Timber framing", "На обычные здания и верфи уходит 3 дерева вместо 4.", "Standard buildings and shipyards use three timber instead of four."),
  ],
  [
    idea("moulds", "Литейные формы", "Casting moulds", "При каждой плавке из той же руды получается ещё 1 товар.", "Each batch of smelted ore produces an extra good."),
    idea("joints", "Столярные соединения", "Joinery", "Плановый ремонт здания стоит 1 дерево вместо 2.", "Routine building repairs cost one timber instead of two."),
  ],
  [
    idea("plough", "Железный плуг", "Iron plough", "Каждое поле даёт на 1 порцию больше за сбор.", "Harvest one more meal per field."),
    idea("armour", "Кольчуга", "Chain mail", "Казарма добавляет 2 очка к защите города при осаде.", "Barracks grant two extra defence points during a siege."),
  ],
  [
    idea("nets", "Рыболовные сети", "Fishing nets", "Рыбаки привозят в порт 10 порций вместо 6.", "Fishing boats land ten meals instead of six."),
    idea("coins", "Монетный двор", "Minting", "Каждая завершённая торговая поставка приносит ещё 1 золото.", "Earn one extra gold for each completed trade shipment."),
  ],
  [
    idea("guilds", "Цеховые гильдии", "Craft guilds", "Навык работника растёт на 2 за доставку вместо 1.", "Workers earn two skill points per delivery instead of one."),
    idea("buckets", "Пожарные дружины", "Bucket brigades", "С колодцем или акведуком жители тушат до двух клеток огня даже без депо.", "A well or aqueduct lets volunteers put out two fires at a time without a fire station."),
  ],
  [
    idea("books", "Школьные учебники", "Schoolbooks", "Ученики получают ещё 1 очко навыка за сезон в школе.", "Students gain one extra skill point per school season."),
    idea("compass", "Морские карты", "Sea charts", "Торговые и спасательные рейсы через море идут на 2 клетки быстрее за ход.", "Maritime trade and relief missions move two extra tiles per turn."),
  ],
  [
    idea("sanitation", "Городская гигиена", "Public hygiene", "В городе с лечебницей риск передачи болезни вдвое ниже.", "Halve the risk of spreading sickness in towns with a clinic."),
    idea("salons", "Научные общества", "Learned societies", "В городах с рынком наука получает 2 очка до поправки на эпоху.", "Towns with a market earn two more research points before era scaling."),
  ],
  [
    idea("filters", "Дымовые фильтры", "Smoke filters", "При работающей фабрике за смену уходит ещё 2 единицы смога.", "Remove two extra smog points on shifts when the factory runs."),
    idea("express", "Скорый поезд", "Express rail", "Поезда проходят ещё 2 клетки за ход.", "Freight trains move two extra tiles per turn."),
  ],
  [
    idea("turbines", "Паровые турбины", "Steam turbines", "Электростанция тратит 1 уголь за запуск вместо 2.", "A power station burns one coal instead of two per run."),
    idea("lighting", "Уличный свет", "Street lighting", "Если осталась энергия, поддержка растёт ещё на 2 пункта за опрос.", "Spare power raises public approval by two extra points per poll."),
  ],
  [
    idea("refining", "Переработка нефти", "Oil refining", "Нефтебаза выпускает ещё 1 топливо за смену.", "Fuel depots produce one extra fuel per shift."),
    idea("asphalt", "Скоростные трассы", "Motorways", "Грузовики проходят ещё 3 клетки за ход.", "Trucks cover three more tiles per turn."),
  ],
  [
    idea("airways", "Воздушные коридоры", "Air corridors", "Самолёты пролетают ещё 5 клеток за ход.", "Planes cover five more tiles per turn."),
    idea("propeller", "Экономичные двигатели", "Efficient engines", "Торговый самолёт и борт помощи тратят 1 топливо вместо 2.", "Trade and relief flights use one fuel instead of two."),
  ],
  [
    idea("survey", "Съёмка местности", "Orbital surveys", "Если на орбите есть спутник, каждый город добывает ещё 1 камень за смену.", "An orbiting satellite helps each town extract one extra stone per shift."),
    idea("agromet", "Агрометеорология", "Crop forecasting", "При наличии спутника в засуху каждое поле даёт ещё 3 порции.", "An orbiting satellite saves three meals per field in dry weather."),
  ],
  [
    idea("silicon", "Микролитография", "Microlithography", "Заводу чипов нужна 1 единица энергии вместо 2.", "Chip foundries use one unit of power instead of two."),
    idea("cad", "Цифровые чертежи", "Digital drafting", "При автоматизации с чипами фабрика выпускает ещё 1 товар.", "Chip automation produces one extra factory good."),
  ],
  [
    idea("telehealth", "Телемедицина", "Telemedicine", "Работающая сеть добавляет 8 пунктов к лечению.", "An online network adds eight points to healthcare."),
    idea("payments", "Электронные платежи", "Digital payments", "Город с работающей сетью приносит ещё 2 золота за смену.", "Each connected town earns two extra gold per shift."),
  ],
  [
    idea("meters", "Умные счётчики", "Smart meters", "Уголь включается при запасе ниже 10 единиц энергии вместо 12.", "Thermal generation starts below ten units of power instead of twelve."),
    idea("greenbelt", "Зелёный пояс", "Green belt", "Если есть городской сад, за смену уходит ещё 3 единицы смога.", "A city park removes three more smog points per shift."),
  ],
  [
    idea("precision", "Точное земледелие", "Precision farming", "При активном ИИ каждая бригада даёт ещё 3 порции за смену.", "With active AI, each crew produces three extra meals per shift."),
    idea("maintenance", "Прогноз поломок", "Predictive maintenance", "ИИ восстанавливает 6 единиц прочности самому повреждённому зданию за смену.", "Active AI repairs six damage points on the weakest building per shift."),
  ],
] as const;

export type Discovery = (typeof discoveries)[number][number]["id"];
export type Academy = {
  learned: (Discovery | null)[];
  current: Discovery | null;
  work: number;
  auto: boolean;
};
export const researchSteps = (age: number) => 4 + Math.floor(age / 4);
export const ageOf = (id: unknown) =>
  discoveries.findIndex((pair) => pair.some((item) => item.id === id));
export const byDiscovery = (id: unknown) => discoveries[ageOf(id)]?.find((a) => a.id === id);
export const knows = (nation: { academy?: Academy }, id: Discovery) =>
  nation.academy?.learned.includes(id) ?? false;
