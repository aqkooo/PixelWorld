const dictionary: Record<string, string> = {
  Родитель: "Parent",
  "＋ Мир": "＋ World",
  Архив: "Archive",
  "⊞ Весь мир": "⊞ Fit world",
  Летопись: "Chronicle",
  Инспектор: "Inspect",
  Рука: "Pan",
  Пипетка: "Pick",
  Обзор: "View",
  Земля: "Terrain",
  Жизнь: "Life",
  Силы: "Powers",
  Круг: "Circle",
  Квадрат: "Square",
  Звук: "Sound",
  Имя: "Rename",
  Следить: "Follow",
  "Новый мир": "New world",
  Размер: "Size",
  Ширина: "Width",
  Высота: "Height",
  Сид: "Seed",
  Ландшафт: "Landscape",
  "Несохранённые изменения будут потеряны.": "Unsaved changes will be lost.",
  Назад: "Back",
  Создать: "Create",
  "Архив миров": "World archive",
  Записать: "Save",
  Загрузить: "Load",
  "Экспорт .pxw": "Export .pxw",
  Импорт: "Import",
  "Загрузка заменяет открытый мир.": "Loading replaces the current world.",
  Закрыть: "Close",
  "Полевой справочник": "Field guide",
  Понятно: "Got it",
  Свой: "Custom",
  Все: "All",
  "Новое имя": "New name",
  "Мир записан": "World saved",
  "Записать мир в выбранный слот с заменой?": "Overwrite the selected slot?",
  "Выберите «Жизнь» и заселите луг": "Choose Life to settle a meadow",
  "Событий пока нет": "No events yet",
  "Колесо и щипок меняют масштаб. Перемещайте карту правой кнопкой, пробелом с мышью, стрелками или рукой.":
    "Scroll or pinch to zoom. Use right drag, Space and drag, arrow keys or Pan to move.",
  "Поставьте поселенцев на луг и ускорьте время. Выберите инспектор и нажмите на жителя. Для обзора границ смените слой карты.":
    "Place settlers on a meadow, then speed up time. Inspect a person or switch to the Borders layer.",
  "Мир и война меняют отношения ближайшего королевства со всеми остальными. Архив хранит три мира в этом браузере.":
    "Peace and War affect the closest kingdom and all its neighbors. Archive stores three worlds in this browser.",
};
function pairs(ru: string, en: string) {
  const a = en.split("|");
  ru.split("|").forEach((key, i) => (dictionary[key] = a[i]));
}
pairs(
  "Глубина|Море|Лагуна|Песок|Луг|Лес|Скалы|Снег|Огонь|Пепел|Лава|Железо|Золото|Ягоды|Саженец|Тропа|Мостовая|Рыба|Обсидиан|Сухостой",
  "Deep sea|Sea|Lagoon|Sand|Meadow|Forest|Cliffs|Snow|Fire|Ash|Lava|Iron|Gold|Berries|Sapling|Trail|Road|Fish|Obsidian|Dry grass",
);
pairs(
  "Выше|Ниже|Сгладить|Человек|Поселенцы|Олень|Волк|Стая рыб|Птица|Мир|Война|Дождь|Засуха|Плодородие|Благословение|Исцеление|Метеорит|Разлом|Молния|Вихрь|Вулкан|Чума|Лекарство",
  "Raise|Lower|Smooth|Person|Settlers|Deer|Wolf|Shoal|Bird|Peace|War|Rain|Drought|Fertility|Blessing|Heal|Meteor|Rift|Lightning|Twister|Volcano|Plague|Cure",
);
pairs(
  "Континенты|Архипелаг|Пангея|Внутреннее море|Холст|Атолл|Природа|Границы|Отношения|Население|Биомы|Температура|Влажность|Ресурсы|Торговля|Основания|Коронации|Войны|Стихии|Мир I|Мир II|Мир III",
  "Continents|Islands|Pangaea|Inland sea|Canvas|Atoll|Nature|Borders|Relations|Population|Biomes|Temperature|Humidity|Resources|Trade|Foundations|Coronations|Wars|Disasters|Slot I|Slot II|Slot III",
);
pairs(
  "Год|жит.|кор.|Основан|Океан|Побережье|Степь|Роща|Тайга|Тундра|Пустыня|Джунгли|Высокогорье|Солнце|Луна|Ветер|Еда|лес|камень|Руда|золото|товары|Правитель|казна|лет|ур.|сила|Захвачен|Восстание|На престоле",
  "Year|people|realms|Founded|Ocean|Coast|Steppe|Grove|Taiga|Tundra|Desert|Jungle|Mountains|Sun|Moon|Wind|Food|wood|stone|Ore|gold|goods|Ruler|treasury|years|lv.|power|Captured|Revolt|Crowned",
);
pairs(
  "Фермер|Лесоруб|Шахтёр|Строитель|Кузнец|Торговец|Воин|Собиратель|Костёр|Палатка|Поле|Склад|Колодец|Ратуша|Казарма|Рынок|Верфь|Изба|Каменный дом|Дерево|Камень|Бронза|Парус|Стены|Дороги|Медицина|Сила|Мудрость|Жадность|Миролюбие|Отвага|Долголетие|Удача",
  "Farmer|Logger|Miner|Builder|Smith|Merchant|Soldier|Gatherer|Campfire|Tent|Field|Storage|Well|Town hall|Barracks|Market|Dock|Cabin|Stone house|Wood|Stone|Bronze|Sail|Walls|Roads|Medicine|Strength|Wisdom|Greed|Peaceful|Courage|Longevity|Luck",
);
pairs(
  "Карта мира|Слой карты|Инструменты|Радиус кисти|Громкость|Слот|События|Пустой слот|Слишком большой мир|Неверный файл|Повреждённое сохранение|Житель|Город|Нейтралитет|Союз|Рыбаки|Корабль|Колонисты|Армия|Караван|Флот|Копьё|Лук|Броня|Меч|Пауза|Увеличить|Уменьшить|Избранное|Справка",
  "World map|Map layer|Tools|Brush radius|Volume|Slot|Events|Empty slot|World too large|Invalid file|Corrupt save|Resident|City|Neutral|Alliance|Fishers|Ship|Colonists|Army|Caravan|Fleet|Spear|Bow|Armor|Sword|Pause|Zoom in|Zoom out|Favorites|Help",
);
pairs("Эпохи|Стартовая эпоха", "Eras|Starting era");
pairs(
  "Катастрофы|Ракета|Бомба|Царь-бомба|Чёрная дыра|Метеоритный дождь|Спасатели|Эвакуация|Отменить удар|Возврат к моменту до последнего события. Продолжить?|Слишком много событий|Включите время",
  "Disasters|Rocket|Bomb|Tsar Bomba|Black hole|Meteor shower|Rescuers|Evacuate|Undo event|Rewind the entire world to before the last event?|Too many events|Resume time",
);
export const english = location.hash === "#en";
export function tr(s: string) {
  return english
    ? Object.hasOwn(dictionary, s)
      ? dictionary[s]
      : s
          .replace("На престоле", "Crowned")
          .replace("Торговый пакт", "Trade pact")
          .replace("Пустой слот", "Empty slot")
          .replace("Повреждённое сохранение", "Corrupt save")
          .replace("Слишком большой мир", "World too large")
          .replace("Неверный файл", "Invalid file")
          .replace(/[А-Яа-яЁё]+\.?/g, (k) => dictionary[k] ?? k)
    : s;
}
export function translate() {
  if (!english) return;
  document.documentElement.lang = "en";
  for (const el of document.querySelectorAll("[aria-label]"))
    el.setAttribute("aria-label", tr(el.getAttribute("aria-label")!));
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const n = walker.currentNode;
    n.textContent = tr(n.textContent ?? "");
  }
}
