
export const scales = [0.85, 1, 1.25, 1.5];
// A screen has to keep room for one row of controls, so the chosen size is
// lowered on phones instead of letting buttons run off the edge.
export const fitting = (wanted: number, width: number, height: number) =>
  Math.max(Math.min(wanted, 1), Math.min(wanted, width / 330, height / 330));

type Block = { rule: CSSMediaRule; text: string };
let blocks: Block[] | undefined;
let current = 1;
function rules(list: CSSRuleList, out: Block[]) {
  for (const rule of list)
    if (rule instanceof CSSMediaRule) {
      out.push({ rule, text: rule.media.mediaText });
      rules(rule.cssRules, out);
    }
}
// Zoom enlarges the panels but not the page, so width limits have to grow by
// the same factor. At 150 % a tablet gets the layout of a phone.
export const grown = (query: string, by: number) =>
  query.replace(/(\d+(?:\.\d+)?)px/g, (_, n) => +(n * by).toFixed(2) + "px");
export const uiScale = () => current;
export function applyScale(wanted: number) {
  const next = fitting(wanted, innerWidth, innerHeight);
  if (!blocks) {
    blocks = [];
    for (const sheet of document.styleSheets)
      try {
        rules(sheet.cssRules, blocks);
      } catch {}
  }
  if (next !== current) for (const b of blocks) b.rule.media.mediaText = grown(b.text, next);
  current = next;
  document.documentElement.style.setProperty("--ui", String(next));
  return next;
}
export function picker(title: string, entries: string[], index: number, change: (i: number) => void) {
  const row = document.createElement("label"),
    select = document.createElement("select");
  row.className = "job-choice";
  entries.forEach((s, i) => select.add(new Option(s, String(i))));
  select.selectedIndex = index;
  select.onchange = () => change(select.selectedIndex);
  row.append(title, select);
  return { row, select };
}
export const profiles = [
  { name: ["Полная", "Full"] as const, detail: true, motion: true, clouds: true },
  { name: ["Лёгкая", "Light"] as const, detail: true, motion: true, clouds: false },
  { name: ["Самая лёгкая", "Lightest"] as const, detail: false, motion: false, clouds: false },
];
