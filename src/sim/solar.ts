import type { WorldConfig } from "./world/world";

// One visible light cycle spans 420 simulation ticks. The in-game calendar
// compresses history separately, so this is a visual solar clock, not UTC.
const tau = Math.PI * 2;
export const localDay = (time: number, longitude: number) =>
  ((((time - 22) / 420 + longitude) % 1) + 1) % 1;
export function solarTime(c: WorldConfig, time: number, x: number) {
  const minutes = Math.floor(localDay(time, (x + 0.5) / c.width) * 1440);
  return [Math.floor(minutes / 60), minutes % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
export const inclination = (time: number) =>
  0.32 * Math.cos(tau * (time / 4200 + 0.08));
export const solarAngle = (time: number, longitude: number) =>
  Math.cos(tau * (localDay(time, longitude) - 0.5));
export function nightShade(altitude: number) {
  const k = Math.max(0, Math.min(1, (0.24 - altitude) / 0.51));
  return k * k * (3 - 2 * k);
}
export function darkness(c: WorldConfig, time: number, x: number, y: number) {
  if (c.template !== 6) {
    const phase = (time + 160) % 420;
    const k = Math.min(1, Math.max(0, (Math.abs(phase - 165) - 102) / 64));
    return k * k * (3 - 2 * k);
  }
  const latitude = Math.PI * (0.5 - y / c.height),
    tilt = inclination(time);
  return nightShade(
    Math.sin(latitude) * Math.sin(tilt) +
      Math.cos(latitude) * Math.cos(tilt) * solarAngle(time, x / c.width),
  );
}
