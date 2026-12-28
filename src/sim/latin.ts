// Names of people, towns and realms are stored as the player sees them in
// Russian. The English interface spells them in Latin letters.
const from = "абвгдеёжзийклмнопрстуфхцчшщъыьэюя";
const to = "a b v g d e yo zh z i y k l m n o p r s t u f kh ts ch sh shch  y  e yu ya".split(" ");
export function latin(s: string) {
  return s.replace(/[а-яё]/gi, (c) => {
    const low = c.toLowerCase(),
      out = to[from.indexOf(low)] ?? "";
    return c === low ? out : out.charAt(0).toUpperCase() + out.slice(1);
  });
}
