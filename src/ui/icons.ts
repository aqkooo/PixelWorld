import { bitmap } from "../render/pixel";
import { inks, spriteRows } from "./sprites";

const outline = "#111416";

// One native 16 × 16 tile per name. The free pixels around a drawing get a
// dark contour, so it reads the same on a slot, a button or a dialog.
// "@" names are the flat marks of the category tabs and stay without it.
function tile(name: string) {
  return bitmap("ui16:" + name, 16, 16, (p) => {
    const rows = spriteRows(name);
    if (!rows) return;
    const filled = (x: number, y: number) => !!inks[rows[y]?.[x] ?? "."];
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const ink = inks[rows[y]?.[x] ?? "."];
        if (ink) p.dot(x, y, ink);
        else if (
          name[0] !== "@" &&
          (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1))
        )
          p.dot(x, y, outline);
      }
  });
}
export function icon(name: string, size = 32) {
  const c = document.createElement("canvas");
  c.className = "art";
  c.setAttribute("aria-hidden", "true");
  c.width = c.height = 16;
  // Whole multiples of the grid only.
  c.style.setProperty("--icon", (size < 24 ? 16 : size < 44 ? 32 : 48) + "px");
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tile(name), 0, 0);
  return c;
}
