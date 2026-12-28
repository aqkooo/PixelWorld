import { tools } from "../sim/registry/tools";
export const hints: Record<string, readonly [string, string]> = {
  "Горнило":["Огненный титан выжигает кольца вокруг себя. Чем многолюднее мир, тем крепче титаны.","Summon a titan that scorches rings of land. Titans grow tougher as the world fills up."],
  "Буревестник":["Крылатый титан бьёт молниями по городам.","Summon a winged titan that strikes towns with lightning."],
  "Камнеглот":["Каменный титан дробит почву и дома.","Summon a titan that crushes ground and houses."],
  "Кара":["Снимает 100 здоровья у титанов в круге.","Deal 100 damage to titans inside the circle."],
  "Кольцо огня":["Поджигает землю по границе кисти.","Ignite the perimeter of your brush."],
  "Ледяная печать":["Замораживает воду и удерживает титанов на 100 тактов.","Freeze water and immobilise titans for 100 ticks."],
  "Звездопад":["Три метеора падают треугольником.","Drop three meteors in a triangle."],
  "Пепельный ливень":["Засыпает горящую и плодородную почву пеплом.","Bury fires and fertile land in ash."],
  "Рой":["Выпускает пчёл над подходящими клетками.","Release bees over suitable ground."],
  "Смерть":["Убивает всех жителей в радиусе кисти.","Kill all residents within the circle."],
  "Возрождение":["Восстанавливает землю после пожара и лечит жителей.","Restore burned land and heal residents."],
  "Фонтан":["Создаёт источник с мелководьем и рыбой.","Create a shallow pool stocked with fish."],
  "Остров":["Поднимает остров с лесом и песчаным берегом.","Raise a wooded island with a beach."],
  "Кратер":["Образует котловину с каменным ободом.","Carve a basin with a rocky rim."],
  "Молниевод":["Посылает цепь из пяти разрядов на восток.","Send five lightning strikes eastward."],
  "Наблюдение":["Камера сама показывает, что происходит в мире. Любое касание возвращает управление. Клавиша O.","The camera shows what happens in the world by itself. Any touch gives control back. Press O."],
  "Вселение":["Выберите жителя и живите за него: ходите, работайте и сражайтесь.","Pick a resident and live as them: walk, work and fight."],
  "Аномалия":["Магическая область на два с половиной года: цветение, кристаллы или остановленное время.","A magic place for two and a half years: wild bloom, crystals or time standing still."],
  "Дух":["Дух леса, воды или камня, смотря где он появился. Лечит свою землю.","A spirit of forest, water or stone, depending on the place. It tends its own land."],
  "Светорог":["Редкий зверь с сияющим рогом. Лечит жителей рядом.","A rare beast with a shining horn. It heals people nearby."],
  "Мохнач":["Огромный тихий зверь. На его следах вырастает трава.","A huge gentle beast. Grass grows in its tracks."],
  "Саванна":["Сухая трава и редкие деревья. Здесь кормятся стада.","Dry grass and scattered trees where herds graze."],
  "Грибница":["Грибы растут во влажной земле и расходятся вокруг, на сухой исчезают.","Mushrooms spread over moist ground and vanish where it is dry."],
  "Кристалл":["Шахтёры добывают из кристаллов ценные товары, пока жила не кончится.","Miners turn crystals into valuable goods until the vein runs out."],
  "Перенос":["Коснитесь жителей, затем нового места. Вдали от городов они начнут новое поселение.","Tap residents, then their new place. Far from towns they start a settlement of their own."],
  "Проклятие":["Шесть лет жители в круге слабеют и работают хуже. Благословение снимает проклятие.","For six years people in the circle weaken and work badly. A blessing lifts the curse."],
  "Мутация":["Каждый житель в круге получает новый признак. Он передаётся детям.","Every resident in the circle gains a new trait and may pass it on to children."],
  "Дракон":["Вьёт гнездо на ближайших скалах, жжёт города и уносит золото. Кара и башни его ранят.","Nests on the nearest rocks, burns towns and carries off gold. Smite and towers wound it."],
  "Зомби":["Укушенный житель после смерти поднимается. Лечение снимает укус, благословение упокоит мёртвых.","Bitten residents rise after death. Healing cures the bite, a blessing lays the dead to rest."],
  "Эльфы":["Живут долго, кормятся лесом, строят дома в деревьях. Орков не терпят.","Long-lived forest folk with homes in the trees. Sworn enemies of the orcs."],
  "Гномы":["Добывают больше камня и руды, крепко держат оборону. Орков не терпят.","Miners with stout walls and round doors. Sworn enemies of the orcs."],
  "Орки":["Быстро плодятся и ходят в набеги. Воюют с эльфами и гномами с первого дня.","Numerous raiders, at war with elves and dwarves from the first day."],
  Инспектор: [
    "Выберите жителя, здание или флаг города. Звёздочка добавит в избранное.",
    "Select a resident, building or town flag. The star adds a favourite.",
  ],
  Рука: [
    "Перетаскивайте мир. Колёсико и щипок меняют масштаб.",
    "Drag the world. Scroll or pinch to zoom.",
  ],
  Пипетка: [
    "Возьмите материал с карты, чтобы рисовать им дальше.",
    "Sample a material from the map and paint with it.",
  ],
  Выше: [
    "Поднимите морское дно, насыпьте холмы или горы.",
    "Raise the seabed, make hills or lift mountains.",
  ],
  Ниже: [
    "Опустите землю. В глубоких впадинах появится море.",
    "Lower the terrain. Deep basins become seas.",
  ],
  Сгладить: [
    "Сгладьте перепады высот между соседними клетками.",
    "Smooth out sudden changes in elevation.",
  ],
  Исток: [
    "Поставьте на склоне. Русло спустится к воде или впадине.",
    "Start on a slope. The channel runs towards water or a basin.",
  ],
  Дамба: [
    "Замкните контур вокруг низины, чтобы сдержать паводок.",
    "Enclose low ground to hold floodwater back.",
  ],
  Глубина: [
    "Проведите глубокий морской пролив между островами.",
    "Carve a deep channel between islands.",
  ],
  Море: [
    "Большая акватория для рыбы и флота. Пешком не пройти.",
    "Open water for fish and ships. Impassable on foot.",
  ],
  Лагуна: [
    "Добавьте мелководье вдоль берегов. Не пропускает пешеходов.",
    "Paint shallow coastal water. Blocks walkers.",
  ],
  Песок: [
    "Насыпьте полосу пляжа над уровнем воды.",
    "Lay a strand of sand just above the waterline.",
  ],
  Луг: [
    "Ровная плодородная суша для полей и поселений.",
    "Fertile open ground for fields and settlements.",
  ],
  Лес: [
    "Посадите деревья. Лесорубы принесут в город древесину.",
    "Plant woodland. Woodcutters carry timber home.",
  ],
  Скалы: [
    "Высокий непроходимый хребет. Защищает от паводка.",
    "A high, impassable ridge that stops floods.",
  ],
  Снег: [
    "Заснеженные вершины перекрывают путь жителям и волнам.",
    "Snowy summits block residents and floodwater.",
  ],
  Земля: [
    "Обнажите грунт. На сырой почве снова вырастет трава.",
    "Expose bare soil. Grass grows back with enough moisture.",
  ],
  Огонь: [
    "Подожгите растительность. Дождь и пожарные могут её спасти.",
    "Ignite vegetation. Rain and firefighters can save it.",
  ],
  Пепел: [
    "Оставьте след пожара. Попробуйте восстановить его дождём.",
    "Leave a burn scar. Try restoring it with rain.",
  ],
  Лава: [
    "Раскалённая поверхность опасна для людей и животных.",
    "Molten ground is hazardous to people and wildlife.",
  ],
  Железо: [
    "Создайте залежи руды для шахтёров и кузнецов.",
    "Provide ore for miners and smiths.",
  ],
  Золото: [
    "Создайте жилу, из которой шахтёры добывают золото.",
    "Place a deposit for miners to collect gold.",
  ],
  Ягоды: [
    "Сборщики отнесут ягоды домой. На месте куста останется росток.",
    "Gatherers take fruit home and leave a sapling.",
  ],
  Саженец: [
    "Заложите будущий лес. Росткам нужно время для роста.",
    "Seed a future forest. Allow time for saplings to grow.",
  ],
  Тропа: [
    "Наметьте грунтовую дорогу через поля и между домами.",
    "Lay an unpaved path through fields and between homes.",
  ],
  Мостовая: [
    "Замостите городские улицы и подходы к мостам.",
    "Pave streets and approaches to bridges.",
  ],
  Рыба: [
    "Водная клетка с рыбой. Для живых косяков есть «Стая рыб».",
    "A water tile with fish. Choose Shoal for moving fish.",
  ],
  Обсидиан: [
    "Застывшая порода останавливает волну паводка.",
    "Solid volcanic rock stops floodwater.",
  ],
  Сухостой: [
    "Сухая горючая растительность. Оживает после дождя.",
    "Dry, flammable vegetation recovers with rain.",
  ],
  Река: [
    "Нарисуйте русло вручную. Рядом с водой полям легче расти.",
    "Paint a channel by hand. Nearby water helps crops.",
  ],
  Камыши: [
    "Влажные заросли для болотистых берегов.",
    "Wet reeds for marshy riverbanks.",
  ],
  Лёд: [
    "Замёрзшая поверхность. Используйте «Оттепель», чтобы растопить.",
    "Frozen surface. Thaw it to restore open water.",
  ],
  Мост: [
    "Проведите от берега до берега. Настил появится только над водой.",
    "Draw from bank to bank. Decking is placed only on water.",
  ],
  Разнотравье: [
    "Цветущий луг для пчёл и травоядных.",
    "A meadow in bloom for pollinators and grazers.",
  ],
  Дюны: ["Покройте землю грядами сухого песка.", "Paint ridges of dry sand."],
  Человек: [
    "Добавьте одного взрослого жителя на суше.",
    "Add one adult resident on dry land.",
  ],
  Поселенцы: [
    "Основывают город на свободной суше или пополняют соседний.",
    "Found a town on open land or add people near a settlement.",
  ],
  Спасатели: [
    "Лечат людей, тушат огонь и ремонтируют уцелевшие здания.",
    "Heal residents, put out fires and repair surviving buildings.",
  ],
  "Полевой лагерь": [
    "На два года даёт городу 12 мест, 20 еды, 8 дерева и 4 камня. Расходует еду на лечение.",
    "Gives a nearby town 12 beds for two years, 20 food, 8 wood and 4 stone. Treatments use food.",
  ],
  Эвакуация: [
    "Уведите людей от опасного центра до удара.",
    "Move people away from danger before impact.",
  ],
  Волк: [
    "Выслеживает травоядных при включённой пищевой цепи.",
    "Hunts grazers when the food chain is enabled.",
  ],
  Олень: [
    "Пасётся на суше и убегает от хищников.",
    "Grazes on land and flees from predators.",
  ],
  Птица: ["Летает над сушей и морем.", "Flies over land and water."],
  "Стая рыб": [
    "Выпустите косяк в реку, озеро или море.",
    "Release fish in a river, lake or sea.",
  ],
  Заяц: [
    "Небольшой травоядный зверёк, добыча волков и медведей.",
    "A small grazer hunted by wolves and bears.",
  ],
  Медведь: [
    "Охотится на суше. Зимой впадает в спячку.",
    "Hunts on land and hibernates in winter.",
  ],
  Овца: [
    "Пасётся рядом с другими травоядными. Берегите от волков.",
    "Grazes with other herbivores. Keep wolves away.",
  ],
  Утка: ["Может плавать и выходить на берег.", "Can swim and walk ashore."],
  Пчёлы: [
    "Помогают опылять поля. Выпустите рядом с фермами.",
    "Boost pollination. Release near fields.",
  ],
  Мир: [
    "Ближайшая держава заключит союзы со всеми остальными.",
    "Ally the nearest realm with all others.",
  ],
  Война: [
    "Ближайшая держава вступит в войну со всеми остальными.",
    "Send the nearest realm to war with all others.",
  ],
  Ракета: [
    "Обозначьте цель. До удара у жителей есть 22 шага.",
    "Mark an impact zone. Residents have 22 ticks to flee.",
  ],
  Бомба: [
    "Локальный взрыв через 12 шагов. Урон убывает к краю.",
    "A local blast after 12 ticks. Damage falls off at the edge.",
  ],
  "Царь-бомба": [
    "Мощная ударная волна через 36 шагов. Проверьте границу круга.",
    "A massive shock wave after 36 ticks. Check its outline first.",
  ],
  "Чёрная дыра": [
    "Притягивает всё живое из внешнего кольца, затем поглощает центр.",
    "Pulls life in from the outer ring and consumes the centre.",
  ],
  Метеорит: [
    "При падении в воду вызывает цунами. На земле оставляет кратер.",
    "Leaves a crater on land or triggers a tsunami on water.",
  ],
  "Метеоритный дождь": [
    "Девять метеоритов по очереди упадут в отмеченные круги.",
    "Nine meteors land in succession at the marked circles.",
  ],
  Наводнение: [
    "Начните на воде. Ромб отмечает дальность волны по низинам.",
    "Start on water. The diamond marks maximum reach through lowlands.",
  ],
  Цунами: [
    "Волна с моря затопит низкие берега. Помогут дамбы.",
    "A wave floods low shores. Levees can help.",
  ],
  Вихрь: [
    "Движется по карте, срывает деревья и повреждает постройки.",
    "Moves across the map, uprooting trees and damaging buildings.",
  ],
  Дождь: [
    "Увлажняет почву и тушит пожары. Пунктир отмечает облако.",
    "Moistens soil and puts out fires. Dashes outline the cloud.",
  ],
  Засуха: [
    "Высушивает почву и снижает урожай. Помогает орошение.",
    "Dries soil and reduces yields. Irrigation can help.",
  ],
  Гроза: [
    "Создаёт грозовой фронт над местностью.",
    "Bring a thunderstorm to the area.",
  ],
  Заморозить: [
    "Превратите воду в лёд, а луга в снег.",
    "Freeze water into ice and cover meadows with snow.",
  ],
  Оттепель: [
    "Растопите лёд и снег. От высоты зависит, что появится на их месте.",
    "Melt ice and snow. Elevation determines what replaces them.",
  ],
  Озеленить: [
    "Верните траву и деревья на пепелище или пустошь.",
    "Restore grass and trees to burnt or barren ground.",
  ],
  Плодородие: [
    "Создайте на проходимой суше влажный луг.",
    "Turn walkable ground into moist grassland.",
  ],
  Благословение: [
    "Даёт жителям особую черту. Они приносят больше ресурсов.",
    "Grant a trait that increases residents’ deliveries.",
  ],
  Исцеление: [
    "Мгновенно восстанавливает здоровье и снимает болезнь.",
    "Instantly restore health and cure illness.",
  ],
  Разлом: [
    "Расколите сушу узким затопленным разломом.",
    "Cut a narrow flooded rift through land.",
  ],
  Молния: [
    "Ударьте в выбранную клетку. Горючие участки загорятся.",
    "Strike the selected tile and ignite flammable ground.",
  ],
  Вулкан: [
    "Поднимите гору с раскалённым жерлом.",
    "Raise a mountain with a molten crater.",
  ],
  Чума: [
    "Жители в круге заболеют. Помогут лекарство и лечебницы.",
    "Residents in the circle fall ill. Medicine and clinics help.",
  ],
  Лекарство: [
    "Вылечите заболевших и восстановите здоровье соседей.",
    "Cure sick residents and restore their neighbours’ health.",
  ],
};
const terms: Record<string, string> = {
  Человек: "люди человек жители народ human humans people",
  Поселенцы:
    "люди спавн город деревня королевство народ цивилизация village spawn town city people",
  "Полевой лагерь":
    "помощь спасение беженцы убежище лечение бедствие палатка aid shelter camp relief refugees tent",
  Перенос: "телепорт переместить move teleport",
  Мутация: "признак ген gene trait",
  Исцеление: "лечение аптечка здоровье health heal",
  Глубина: "океан ocean",
  Скалы: "гора горы камень скала stone mountain peak",
  Песок: "пляж beach",
  Дамба: "плотина защита потоп flood dam",
  Дождь: "вода пожар тушить rain water fire",
  Наводнение: "вода потоп паводок волна floodwater",
  Вихрь: "торнадо ураган смерч tornado storm hurricane",
  Разлом: "землетрясение earthquake",
  "Чёрная дыра": "космос гравитация сингулярность blackhole gravity",
  "Царь-бомба": "взрыв ядерная атомная ядерка царьбомба nuclear nuke",
  Ракета: "missile запуск",
  Метеорит: "астероид комета космос asteroid comet",
  Лес: "дерево деревья древесина wood tree",
  Тропа: "дорога путь road",
  Мостовая: "дорога улица асфальт street road",
  "Стая рыб": "рыбы море рыба косяк fish",
  Луг: "трава земля поле grass",
  Инспектор: "смотреть персонаж житель найти лупа inspect person",
};
const normalize = (s: string) =>
  s
    .toLowerCase()
    .replaceAll("ё", "е")
    .replace(/[^a-zа-я0-9]+/g, " ")
    .trim();
const groups = Object.keys(tools) as (keyof typeof tools)[];
export const catalog = [...new Set(Object.values(tools).flat())].map(
  (name) => ({ name, group: groups.find((k) => tools[k].includes(name))! }),
);
export function searchTools(
  text: string,
  pinned: Set<string>,
  nameOf: (s: string) => string,
) {
  const words = normalize(text).split(" ").filter(Boolean);
  return catalog
    .map((entry) => {
      const { name, group } = entry;
      const title = normalize(name + " " + nameOf(name));
      const tags = normalize(
        [group, nameOf(group), terms[name] ?? "", ...hints[name]].join(" "),
      );
      const score = words.reduce(
        (n, w) =>
          n +
          (title.startsWith(w)
            ? 20
            : title.includes(w)
              ? 10
              : tags.includes(w)
                ? 1
                : -10000),
        0,
      );
      return { ...entry, score: score + Number(pinned.has(name)) * 2 };
    })
    .filter((r) => r.score >= 0)
    .sort((a, b) => b.score - a.score);
}
