// Building numbers belong to save files. Appearance and the inspector are
// based on the same era, including when a realm outgrows its founding village.
export function dwelling(kind: number, age: number) {
  if (kind !== 1 && kind !== 9 && kind !== 10) return;
  const level = kind === 1 ? 0 : kind === 9 ? 1 : 2;
  if (age === 0) return level === 0 ? "tent" : "hut";
  if (age < 4) return "hut";
  if (age < 8) return level === 2 ? "stone" : "timber";
  if (age < 10) return "brick";
  if (age >= 13 && level === 2) return "highrise";
  return "apartments";
}
export const dwellings = {
  tent: ["Палатка", "Tent"],
  hut: ["Хижина", "Roundhouse"],
  timber: ["Изба", "Timber house"],
  stone: ["Каменный дом", "Stone house"],
  brick: ["Кирпичный дом", "Brick house"],
  apartments: ["Жилой дом", "Apartments"],
  highrise: ["Высотный дом", "High-rise"],
} as const;
