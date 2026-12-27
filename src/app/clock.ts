export class Clock {
  debt = 0;
  advance(ms: number, speed: number) {
    this.debt = speed
      ? Math.min(1000, this.debt + Math.min(100, ms) * speed)
      : 0;
    const ticks = Math.floor(this.debt / 100);
    this.debt -= ticks * 100;
    return ticks;
  }
}
