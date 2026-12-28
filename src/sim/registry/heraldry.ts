// Arms of the realms: one emblem and one colour. The emblem lets a player tell
// two realms apart without seeing colour at all.
export const emblems: { name: [string, string]; rows: string[] }[] = [
  { name: ["Крест", "Cross"], rows: ["...##...", "...##...", ".######.", ".######.", "...##...", "...##...", "...##..."] },
  { name: ["Полумесяц", "Crescent"], rows: ["..####..", ".###....", ".##.....", ".##.....", ".##.....", ".###....", "..####.."] },
  { name: ["Солнце", "Sun"], rows: ["#..##..#", "..####..", ".######.", "########", ".######.", "..####..", "#..##..#"] },
  { name: ["Башня", "Tower"], rows: ["#.#..#.#", "########", ".######.", "..####..", "..####..", "..#..#..", ".##..##."] },
  { name: ["Древо", "Tree"], rows: ["..####..", ".######.", "########", ".######.", "...##...", "...##...", "..####.."] },
  { name: ["Стрела", "Arrow"], rows: ["...##...", "..####..", ".######.", "##.##.##", "...##...", "...##...", "...##..."] },
  { name: ["Кольцо", "Ring"], rows: ["..####..", ".##..##.", "##....##", "##....##", "##....##", ".##..##.", "..####.."] },
  { name: ["Волны", "Waves"], rows: ["........", ".##..##.", "########", "#..##..#", ".##..##.", "########", "#..##..#"] },
  { name: ["Ромб", "Lozenge"], rows: ["...##...", "..####..", ".##..##.", "##....##", ".##..##.", "..####..", "...##..."] },
  { name: ["Молот", "Hammer"], rows: [".######.", "########", ".######.", "...##...", "...##...", "...##...", "...##..."] },
  { name: ["Рыба", "Fish"], rows: ["........", "..###..#", ".#.##.##", "########", ".#####.#", "..###..#", "........"] },
  { name: ["Шахматы", "Chequers"], rows: ["##..##..", "##..##..", "..##..##", "..##..##", "##..##..", "##..##..", "..##..##"] },
];
// Eight tones that stay apart for red-green and blue-yellow vision.
export const plain = ["#e69f00", "#56b4e9", "#00a878", "#f0e442", "#3f7fd0", "#e0632a", "#cc79a7", "#f4f1e6"];
export const paints = [
  "#d8432f", "#f08a35", "#f1c63c", "#8fc548", "#3f9b57", "#3fb7a6",
  "#4c93e0", "#4b5fc4", "#8e62d0", "#cf62a8", "#a8764a", "#e8e2cf",
];
export const fills = 8;

type Bearer = { color: string; emblem?: number };
export const emblemOf = (n: Bearer, id: number) => n.emblem ?? (id * 5 + (id / emblems.length | 0)) % emblems.length;
export const fillOf = (id: number) => (id + (id >> 3)) % fills;
export const colorOf = (n: Bearer, id: number, safe: boolean) => (safe ? plain[id % plain.length] : n.color);

function rgb(color: string): [number, number, number] {
  if (color[0] === "#") {
    const n = parseInt(color.slice(1, 7), 16);
    return [n >> 16, (n >> 8) & 255, n & 255];
  }
  const [h = 0, s = 0, l = 50] = (color.match(/[\d.]+/g) ?? []).map(Number);
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const part = (n: number) => {
    const k = (n + h / 30) % 12;
    return 255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return [part(0), part(8), part(4)];
}
// The ink that reads best on a colour.
export function ink(color: string) {
  const [r, g, b] = rgb(color);
  return r * 0.299 + g * 0.587 + b * 0.114 > 118 ? "#17191a" : "#fff7d6";
}
