export const powers = [
  { name: "Ракета", base: 10, delay: 22 },
  { name: "Бомба", base: 6, delay: 12 },
  { name: "Царь-бомба", base: 58, delay: 36 },
  { name: "Чёрная дыра", base: 24, delay: 52 },
  { name: "Метеорит", base: 12, delay: 19 },
  { name: "Метеоритный дождь", base: 7, delay: 24 },
  { name: "Спасатели", base: 18, delay: 45 },
  { name: "Эвакуация", base: 25, delay: 30 },
];
export const powerIndex = (name: string) =>
  powers.findIndex((p) => p.name === name);
export function radiusFor(id: number, brush: number) {
  return id < 0
    ? brush
    : Math.min(90, powers[id].base + Math.floor(brush * 0.55));
}
export type Hazard = {
  x: number;
  y: number;
  id: number;
  r: number;
  start: number;
  hit: number;
  end: number;
  ring: number;
};
