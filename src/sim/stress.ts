import { Game } from "./game";
// Reproducible load scenario available with #stress.
export function stress() {
  const g = new Game({ width: 10000, height: 10000, seed: 742, template: 4 });
  g.tick = 100;
  for (let i = 0; i < 50; i++) {
    const x = 900 + (i % 10) * 880,
      y = 1000 + Math.floor(i / 10) * 1700;
    g.found(x, y, 400);
    const t = g.towns[i];
    t.houses.push({ x: x + 2, y, kind: 6, hp: 100, level: 1 });
    t.stock[5] = 20;
    if (i) g.relation(i - 1, i, 3);
    g.brush("Лес", x + 42, y, 26);
    g.brush("Огонь", x + 42, y, 5);
  }
  return g;
}
export function memory(g: Game) {
  let bytes = 0;
  for (const group of [
    g.p,
    g.w.overview,
    ...g.w.chunks.values(),
    ...g.w.lod.values(),
  ]) {
    for (const value of Object.values(group))
      if (ArrayBuffer.isView(value)) bytes += value.byteLength;
  }
  return bytes;
}
