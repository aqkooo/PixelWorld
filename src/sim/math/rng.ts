export function hash(x: number, y: number, s: number) {
  let a =
    Math.imul(x, 374761393) ^
    Math.imul(y, 668265263) ^
    Math.imul(s, 1597334677);
  a = Math.imul(a ^ (a >>> 13), 1274126177);
  return (a ^ (a >>> 16)) >>> 0;
}
export class Random {
  constructor(public state: number) {}
  next() {
    let a = (this.state = (this.state + 0x6d2b79f5) | 0);
    a = Math.imul(a ^ (a >>> 15), 1 | a);
    a ^= a + Math.imul(a ^ (a >>> 7), 61 | a);
    return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
  }
}
