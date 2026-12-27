import { hash } from "./rng";
function dot(x: number, y: number, u: number, v: number, s: number) {
  const h = hash(x, y, s);
  return (h & 1 ? u : -u) + (h & 2 ? v : -v);
}
export function noise(x: number, y: number, s: number) {
  const i = Math.floor(x),
    j = Math.floor(y),
    u = x - i,
    v = y - j,
    a = u * u * (3 - 2 * u),
    b = v * v * (3 - 2 * v);
  return (
    (1 - b) * ((1 - a) * dot(i, j, u, v, s) + a * dot(i + 1, j, u - 1, v, s)) +
    b *
      ((1 - a) * dot(i, j + 1, u, v - 1, s) +
        a * dot(i + 1, j + 1, u - 1, v - 1, s))
  );
}
