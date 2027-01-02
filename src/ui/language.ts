import { latin } from "../sim/latin";
const dictionary: Record<string, string> = {
  Титаны:"Titans",
  "Герб":"Arms",
  "Настроение":"Mood",
  "Наблюдение":"Observe",
  "Управлять":"Take control",
  "Битва":"Battle",
  "Осада":"Siege",
  "Стихия":"Disaster",
  "Герб державы":"Arms of the realm",
  "Знак":"Emblem",
  "Цвет":"Colour",
  "Предел титанов: 12":"Titan limit: 12",
  "Горнило":"Furnace",
  "Вселение":"Inhabit",
  "Перенос":"Relocate",
  "Аномалия":"Anomaly",
  "Дух":"Spirit",
  "Светорог":"Brighthorn",
  "Мохнач":"Mossback",
  "Саванна":"Savanna",
  "Грибница":"Mushrooms",
  "Кристалл":"Crystal",
  "Проклятие":"Curse",
  "Мутация":"Mutation",
  "Культура":"Culture",
  "Споры и границы":"Disputes and borders",
  "Разум":"Reason",
  "Хозяйство":"Trades",
  "Языки":"Languages",
  "Библиотека":"Library",
  "Памятник":"Monument",
  "Реликвия":"Relic",
  "Книга":"Book",
  "Роды и виды":"Clans and kinds",
  "Дракон":"Dragon",
  "Зомби":"Undead",
  "Чудовища":"Monsters",
  "Герои":"Heroes",
  "Храм":"Temple",
  "молится":"prays",
  "принимает":"accepts",
  "веру":"the faith",
  "Вера":"Faith",
  "Боец":"Fighter",
  "Защитник":"Defender",
  "Герой":"Hero",
  "Легенда":"Legend",
  "отстоял":"defended",
  "взял":"captured",
  "против мёртвых":"against the undead",
  "драконоборец":"dragonslayer",
  "против титана":"against a titan",
  "охотник":"hunter",
  "Предел драконов: 6":"Dragon limit: 6",
  "Эльфы, гномы и орки":"Elves, dwarves and orcs",
  "Эльфы":"Elves",
  "Гномы":"Dwarves",
  "Орки":"Orcs",
  "Рядом дел нет":"Nothing to do here",
  "Ударить":"Strike",
  "Потушить огонь":"Put out fire",
  "Рубить дерево":"Chop wood",
  "Добыть камень":"Mine",
  "Собрать ягоды":"Pick berries",
  "Собрать урожай":"Harvest the field",
  "Нести домой":"Carry home",
  "Лечить соседа":"Treat neighbour",
  "Перевязать раны":"Dress wounds",
  "Рядом никого нет, выберите жителя":"Nobody is close, pick a resident",
  "Клич можно повторить чуть позже":"You can rally again a little later",
  "Буревестник":"Stormwing",
  "Камнеглот":"Stonejaw",
  "Кара":"Smite",
  "Кольцо огня":"Fire ring",
  "Ледяная печать":"Ice seal",
  "Звездопад":"Starfall",
  "Пепельный ливень":"Ashfall",
  "Рой":"Swarm",
  "Смерть":"Reap",
  "Возрождение":"Rebirth",
  "Фонтан":"Fountain",
  "Остров":"Island",
  "Кратер":"Crater",
  "Молниевод":"Arc lightning",
  Родитель: "Parent",
  "＋ Мир": "＋ World",
  Архив: "Archive",
  Автосохранение: "Autosave",
  Умер: "Died",
  Опустел: "Deserted",
  Повержен: "Slain",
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
  "Текущая игра останется в архиве.": "Your current game stays in the archive.",
  Назад: "Back",
  Создать: "Create",
  "Архив миров": "World archive",
  Записать: "Save",
  Загрузить: "Load",
  "Экспорт .pxw": "Export .pxw",
  Импорт: "Import",
  "При загрузке открытая игра останется в архиве.": "The game you have open stays in the archive when you load another.",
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
pairs(
  "Мельница|Река|Камыши|Лёд|Мост|Разнотравье|Дюны|Заяц|Медведь|Овца|Утка|Пчёлы|Полярные льды|Пресная вода|Болото|Снегопад|Гроза|Заморозить|Оттепель|Озеленить|Исток|Рельеф|Урожайность|Речная долина|Планета Земля",
  "Windmill|River|Reeds|Ice|Bridge|Wildflowers|Dunes|Hare|Bear|Sheep|Duck|Bees|Polar ice|Fresh water|Marsh|Snow|Storm|Freeze|Thaw|Rewild|Spring|Elevation|Crop potential|River valley|Planet Earth",
);
pairs(
  "Скорость времени|Настройки|Мини-карта|Перейти на карте|Весь мир|Показать поселение|Скрыть интерфейс|Вернуть интерфейс|Предыдущие инструменты|Следующие инструменты|Кисть|Законы|Законы мира|Включить все|Готово|Дипломатия|Первая страна|Вторая страна|Поселения|Дикие животные|Отменить|Один шаг|Без людей|Подробности|Закрыть окно",
  "Time speed|Settings|Minimap|Move on map|Fit map|Locate town|Hide interface|Restore interface|Previous tools|Next tools|Brush|Laws|World laws|Enable all|Done|Diplomacy|First country|Second country|Settlements|Wildlife|Undo|One step|No people|Details|Close dialog",
);
pairs(
  "Высоко|Низко|Жарко|Холодно|Сухо|Влажно|Мало|Много|Торговые пути|Заселено|и|Область|Восстановить долину|Мир слишком велик для отмены|Выберите сушу|Подходящей среды здесь нет|Груз|В пути|Отдых|Домой|На работу|Без поселений",
  "High|Low|Hot|Cold|Dry|Wet|Low|High|Trade routes|Populated|and|Area|Restore valley|World too large to undo|Choose dry land|Unsuitable habitat|Cargo|Travelling|Resting|Returning|Working|No towns",
);
pairs(
  "Дамба|Наводнение|Цунами|Паводок|Выберите реку или море",
  "Levee|Flood|Tsunami|Floodwater|Choose a river or sea",
);
pairs(
  "Атлас|Атлас мира|Перепись|Разделы атласа|Что переименовать|Жителя уже нет в живых|Новый житель|Государство|Поселение|Новое имя|Причал|Водяная мельница|Фонтан|Жилой дом|Мельница",
  "Atlas|World atlas|Census|Atlas sections|Rename target|This person has passed away|New resident|Realm|Town|New name|Pier|Watermill|Fountain|Apartments|Mill",
);
pairs("Проекты", "Projects");
pairs("Два материка|Кольцо|Оазисы|Фьорды", "Two continents|Ring|Oases|Fjords");
pairs("Открытия", "Discoveries");
pairs("Сценарии", "Scenarios");
pairs(
  "Полевой лагерь|Лагерь|Переселение|Припасы|Помощь|Закрытие|Потеря",
  "Field camp|Camp|Relocation|Supplies|Relief|Camp closed|Camp lost",
);
pairs(
  "Выберите место рядом с городом|У города уже есть лагерь|Нужен свободный участок на суше|Нет свободного союзника с запасами и путём до лагеря",
  "Pick a place near a town|This town already has a camp|Choose open ground on land|No available ally has supplies and a route to the camp",
);
pairs(
  "Повторить|Найти инструмент|Снимок карты|Сохранить PNG|Достигнут предел животных",
  "Redo|Find a tool|Map photo|Save PNG|Animal limit reached",
);
export function local(ru: string, en: string) {
  return english ? en : ru;
}
export const english = location.hash === "#en";
export function tr(s: string) {
  return english
    ? Object.hasOwn(dictionary, s)
      ? dictionary[s]
      : s
          .replaceAll("Полярные льды", "Polar ice")
          .replaceAll("Пресная вода", "Fresh water")
          .replaceAll("Стая рыб", "Shoal")
          .replaceAll("Чёрная дыра", "Black hole")
          .replaceAll("Царь-бомба", "Tsar Bomba")
          .replaceAll("Метеоритный дождь", "Meteor shower")
          .replaceAll("Каменный дом", "Stone house")
          .replaceAll("Эпохи мира", "Ages of the world")
          .replaceAll("Грибной лес", "Mushroom forest")
          .replaceAll("Кристальные поля", "Crystal fields")
          .replace("Стена построена", "Wall completed")
          .replace("Стена пробита", "Wall breached")
          .replace("Осада · ", "Siege · ")
          .replace("Отступление · ", "Retreat · ")
          .replace("Наступает", "Now begins")
          .replace("Новая речь", "New speech")
          .replace("Книги погибли", "Books lost")
          .replace("Клан возвысился", "A clan rises")
          .replace("Клан угас", "A clan died out")
          .replace("Новый подвид", "A new subspecies")
          .replace("Дракон свил гнездо", "A dragon nests")
          .replace("Мёртвые поднялись", "The dead have risen")
          .replace(" летит к ", " flies to ")
          .replace("Уверовали", "Fervent faith")
          .replace("Отвернулись от веры", "Lost their faith")
          .replace("Молитва услышана", "Prayer answered")
          .replace("Ушёл в легенды", "Passed into legend")
          .replace("Покой мёртвым", "Rest for the dead")
          .replace("Кара дракону", "Smite the dragon")
          .replace("Кара титану", "Smite the titan")
          .replace("против мёртвых", "against the undead")
          .replace("против титана", "against a titan")
          .replace("На престоле", "Crowned")
          .replace("Торговый пакт", "Trade pact")
          .replace("Пустой слот", "Empty slot")
          .replace("Повреждённое сохранение", "Corrupt save")
          .replace("Слишком большой мир", "World too large")
          .replace("Неверный файл", "Invalid file")
          .replace(/[А-Яа-яЁё]+\.?/g, (k) => dictionary[k] ?? latin(k))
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
    const value = n.textContent ?? "";
    const clean = value.trim().replace(/\s+/g, " ");
    if (clean) n.textContent = tr(clean);
  }
  // Names reach the page from many places, so spell them once at the end.
  const spell = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.nodeValue ?? "";
      if (/[а-яё]/i.test(text)) node.nodeValue = latin(text);
    } else node.childNodes.forEach(spell);
  };
  new MutationObserver((changes) => {
    for (const change of changes)
      if (change.type === "characterData") spell(change.target);
      else change.addedNodes.forEach(spell);
  }).observe(document.body, { childList: true, characterData: true, subtree: true });
}
