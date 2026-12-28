// Named starts are optional. Their settings live alongside the path and
// hints so that the generator, world preview and Atlas all agree.
const objective = (
  goal: number,
  ru: string,
  en: string,
  hint: string,
  tip: string,
) => ({ goal, name: [ru, en], tip: [hint, tip] });
export const stories = [
  {
    id: "hearths",
    icon: "Огонь",
    title: ["Два очага", "Two hearths"],
    intro: [
      "Две группы в каменном веке. Помогите им вырастить первый урожай и пережить зиму.",
      "Two Stone Age camps. Help them grow their first harvest and make it through winter.",
    ],
    config: { width: 512, height: 512, seed: 192, template: 7, startEra: 0 },
    focus: 0,
    goals: [
      objective(
        40,
        "40 жителей",
        "40 residents",
        "Дайте людям еду, жильё и время. Можно пригласить поселенцев.",
        "Provide food, homes and time, or invite settlers.",
      ),
      objective(
        2,
        "Два поля",
        "Two fields",
        "Оставьте место для полей. В неолите фермеры начнут посев.",
        "Save space for fields. Farmers plant them in the Neolithic.",
      ),
      objective(
        1,
        "Коптильня",
        "Smokehouse",
        "Откройте в Атласе «Проекты». Коптильня хранит запасы еды.",
        "Open Projects in the Atlas. Smokehouses increase food storage.",
      ),
    ],
  },
  {
    id: "sails",
    icon: "Парус",
    title: ["Морской союз", "Sea league"],
    intro: [
      "Шесть портов на архипелаге. Проведите торговые суда через проливы и заселите новый остров.",
      "Six ports in an archipelago. Guide trade through the straits and settle another island.",
    ],
    config: { width: 768, height: 512, seed: 19, template: 1, startEra: 5 },
    focus: 0,
    goals: [
      objective(
        10,
        "Доставки морем",
        "Sea deliveries",
        "Проверяйте слой «Торговля». Судам нужны верфи, товары и мирный путь.",
        "Check the Trade layer. Ships need ports, goods and peaceful routes.",
      ),
      objective(
        7,
        "Семь городов",
        "Seven towns",
        "Высадите поселенцев на свободном острове или дождитесь колонии.",
        "Place settlers on a free island or wait for a colony.",
      ),
      objective(
        1,
        "Типография",
        "Printing press",
        "Дождитесь Возрождения и закажите типографию в одном из портов.",
        "Reach the Renaissance and commission a printing press in a port.",
      ),
    ],
  },
  {
    id: "earth",
    icon: "Мирок",
    title: ["Земля 2026", "Earth 2026"],
    intro: [
      "24 державы, авиация, спутники и ИИ. Рельеф основан на карте Земли. Страны и города вымышлены.",
      "24 realms, air travel, satellites and AI. Terrain follows Earth. Nations and cities are fictional.",
    ],
    config: { width: 1440, height: 720, seed: 192, template: 6, startEra: 16 },
    focus: 4,
    goals: [
      objective(
        25,
        "Воздушные поставки",
        "Air freight",
        "Свяжите торговлей удалённые столицы с аэропортами. Следите за нефтью.",
        "Connect distant capitals with airports through trade. Watch their oil.",
      ),
      objective(
        3,
        "Три ветропарка",
        "Three wind farms",
        "В разных городах закажите ветропарки для снижения выбросов.",
        "Order wind farms in different towns to cut emissions.",
      ),
      objective(
        500,
        "Жители городов с ИИ",
        "People in AI cities",
        "Проверьте энергию, чипы и дата-центры в переписи города.",
        "Check energy, chips and data centers in each town's census.",
      ),
    ],
  },
  {
    id: "flood",
    icon: "Наводнение",
    title: ["Большая вода", "Rising waters"],
    intro: [
      "Паводок идёт с востока на Лазурную бухту. Поставьте дамбы вдоль берега и организуйте помощь жителям.",
      "A flood is approaching Azure Bay from the east. Build levees along the bank and bring aid to the townspeople.",
    ],
    config: { width: 512, height: 512, seed: 192, template: 7, startEra: 0 },
    focus: 0,
    goals: [
      objective(
        1,
        "Убежище у бухты",
        "Shelter by the bay",
        "На карте угроз (V) разверните лагерь или поставьте его на сухом месте до 40 клеток к западу от бухты.",
        "Deploy a camp via the hazard map (V), or choose dry land within 40 tiles west of the bay.",
      ),
      objective(
        1,
        "Первая помощь",
        "First shipment",
        "Ещё раз откройте карту угроз или перепись бухты, запросите помощь у союзника и дождитесь груза.",
        "Reopen the hazard map or the bay census, request allied aid and wait for the shipment.",
      ),
      objective(
        14,
        "Жители после паводка",
        "People after the flood",
        "Перекройте воду дамбой. Когда она уйдёт, помогите городу восстановить население.",
        "Hold the water back with a levee. Once it drains, rebuild the population.",
      ),
    ],
  },
  {
    id: "spark",
    icon: "Благословение",
    title: ["Искра разума", "Spark of mind"],
    intro: ["От костра до ИИ. Академия выбирает путь сама. В окне «Эпохи» можно изменить её решения.", "From fire to AI. Your academy chooses a path. Open Eras to steer its decisions."],
    config: { width: 512, height: 512, seed: 91, template: 4, startEra: 0 },
    focus: 0,
    goals: [
      objective(1, "Первое открытие", "First discovery", "Запустите время и разрешите исследования.", "Run time with research enabled."),
      objective(17, "17 открытий одной страны", "17 discoveries in one realm", "Откройте по одной технологии каждой эпохи.", "Learn one technology per era."),
      objective(1, "Город с ИИ и 17 открытиями", "AI city with 17 discoveries", "Дайте городу камень для чипов и энергию для дата-центра.", "Supply stone for chips and power for a data center."),
    ],
  },
  {
    id: "bastion",
    icon: "Горнило",
    title: ["Последний бастион", "Last Bastion"],
    intro: ["Три волны идут на город. Дозорная башня стреляет каждые 12 тактов за один камень. Солдаты увеличивают урон. Между волнами есть 80 тактов.", "Survive three waves. The watchtower spends one stone per salvo every 12 ticks. Soldiers boost damage. Recover for 80 ticks between waves."],
    config: { width: 512, height: 512, seed: 91, template: 4, startEra: 5 },
    focus: 0,
    goals: [
      objective(1,"Отбить Горнило","Repel the furnace","Удерживайте титана в радиусе 24 клеток от башни.","Keep the titan within 24 tiles of your tower."),
      objective(1,"Пережить грозу","Weather the storm","Заморозьте быстрого Буревестника. Башня продолжит стрелять.","Freeze the swift storm titan. The tower keeps firing."),
      objective(1,"Выстоять против двух титанов","Survive the twin siege","Помогите башне Карой. В городе должен остаться хотя бы один житель.","Use Smite to help the tower. Keep at least one citizen alive."),
    ],
  },
] as const;
export type StoryId = (typeof stories)[number]["id"];
export type StoryState = {
  id: StoryId;
  start: number;
  done: number[];
  deliveries: number;
  waves?: number;
};
export function storyById(id: unknown) {
  return stories.find((a) => a.id === id);
}
