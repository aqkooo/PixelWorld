import { clamp, WorldConfig } from "../sim/world/world";
export class Camera {
  x = 0;
  y = 0;
  z = 1;
  w = 1;
  h = 1;
  constructor(public c: WorldConfig) {}
  get min() {
    return (
      Math.min(
        this.w / this.c.width,
        Math.max(this.h * 0.55, this.h - 240) / this.c.height,
      ) * 0.97
    );
  }
  fit() {
    this.x = this.c.width / 2;
    this.z = this.min;
    this.y = this.c.height / 2 + Math.min(55, this.h * 0.07) / this.z;
  }
  screenToWorld(x: number, y: number) {
    return {
      x: (x - this.w / 2) / this.z + this.x,
      y: (y - this.h / 2) / this.z + this.y,
    };
  }
  worldToScreen(x: number, y: number) {
    return {
      x: (x - this.x) * this.z + this.w / 2,
      y: (y - this.y) * this.z + this.h / 2,
    };
  }
  zoom(x: number, y: number, f: number) {
    const q = this.screenToWorld(x, y);
    this.z = clamp(this.z * f, this.min, 32);
    this.x = q.x - (x - this.w / 2) / this.z;
    this.y = q.y - (y - this.h / 2) / this.z;
    this.pan(0, 0);
  }
  pan(x: number, y: number) {
    this.x = clamp(this.x - x / this.z, 0, this.c.width);
    this.y = clamp(this.y - y / this.z, 0, this.c.height);
  }
  bounds() {
    return [this.screenToWorld(0, 0), this.screenToWorld(this.w, this.h)];
  }
}
