import { settlers } from "./races";
import { powerIndex, radiusFor } from "./disasters";
import { fauna } from "./fleet";

export const surgeRadius = (r: number, tsunami: boolean) =>
  Math.min(44, (tsunami ? 31 : 16) + Math.round(r * 0.45));
export const cycloneRadius = (r: number) => Math.min(11, 3 + Math.floor(r / 7));
export const springWidth = (r: number) => Math.min(4, Math.floor(r / 4));
export const frontRadius = (r: number) => Math.max(5, r);
const singles = new Set([
  "Инспектор",
  "Рука",
  "Пипетка",
  "Вселение",
  "Дракон",
  "Мир",
  "Война",
  "Человек",
  "Полевой лагерь",
  "Горнило","Буревестник","Камнеглот",
  ...fauna,
]);
const status = new Set(["Благословение", "Исцеление", "Чума", "Лекарство"]);
const circular = new Set(["Зомби","Кара","Кольцо огня","Ледяная печать","Звездопад","Пепельный ливень","Рой","Смерть","Возрождение","Фонтан","Остров","Кратер","Молниевод","Молния", "Вулкан", "Разлом", "Гроза"]);
export const surgeTool = (tool: string) =>
  tool === "Наводнение" || tool === "Цунами";
export function brushInfo(tool: string, size: number) {
  const id = powerIndex(tool),
    single = singles.has(tool),
    r = single ? 0 : size;
  const reach =
    id >= 0
      ? radiusFor(id, r)
      : surgeTool(tool)
        ? surgeRadius(r, tool === "Цунами")
        : tool === "Вихрь"
          ? cycloneRadius(r)
          : tool === "Исток"
            ? springWidth(r)
            : settlers.includes(tool)
              ? 0
              : status.has(tool)
                ? Math.max(1, r)
                : r;
  const shape =
    id < 0 &&
    !single &&
    !surgeTool(tool) &&
    !status.has(tool) &&
    !circular.has(tool) &&
    ![...settlers, "Исток", "Вихрь"].includes(tool);
  return { r, id, reach, shape, single };
}
// Shared by the targeting outline and actual impacts. Clamp each centre to
// the map, including all nine members of the meteor shower.
export function targets(
  width: number,
  height: number,
  id: number,
  x: number,
  y: number,
  r: number,
) {
  const count = id === 5 ? 9 : 1;
  return Array.from({ length: count }, (_, j) => {
    const a = 2.4 * j,
      offset = j ? Math.sqrt(j) * r * 1.55 : 0;
    return {
      x: Math.max(0, Math.min(width - 1, Math.round(x + Math.cos(a) * offset))),
      y: Math.max(
        0,
        Math.min(height - 1, Math.round(y + Math.sin(a) * offset)),
      ),
    };
  });
}
