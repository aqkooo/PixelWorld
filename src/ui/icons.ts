import { bitmap, type Pen } from "../render/pixel";
import { tent } from "../render/relief";
import { oak, pine, rock, undergrowth } from "../render/flora";
import { beast, sailing } from "../render/life";
import { fauna } from "../sim/registry/fleet";
import { materials } from "../sim/registry/materials";

const border = "#18223d",
  pale = "#fff7d9",
  silver = "#96c5db",
  blue = "#4398e0",
  aqua = "#51d6ca",
  leaf = "#73bc3e",
  lime = "#c3e85a",
  gold = "#ffbd41",
  brown = "#9a5738",
  red = "#ed5739",
  purple = "#9774ef";
function star(p: Pen, x: number, y: number, c: string) {
  p.box(x - 1, y - 4, 3, 9, c);
  p.box(x - 4, y - 1, 9, 3, c);
  p.box(x - 2, y - 2, 5, 5, c);
  p.dot(x, y, pale);
}
function sun(p: Pen, x: number, y: number) {
  for (const [dx, dy] of [
    [0, 8],
    [0, -8],
    [8, 0],
    [-8, 0],
    [6, 6],
    [6, -6],
    [-6, -6],
    [-6, 6],
  ])
    p.box(x + dx - 1, y + dy - 1, 2, 2, gold);
  p.oval(x, y, 5, 5, "#f88432");
  p.oval(x - 1, y - 1, 4, 4, gold);
  p.box(x - 3, y - 3, 3, 2, pale);
}
function world(p: Pen) {
  p.oval(12, 12, 11, 11, border);
  p.oval(12, 12, 10, 10, "#29529d");
  p.oval(11, 11, 9, 9, blue);
  p.oval(10, 10, 8, 8, "#55cfe0");
  p.box(6, 4, 9, 3, leaf);
  p.box(4, 6, 8, 4, leaf);
  p.box(7, 9, 8, 3, leaf);
  p.box(11, 11, 6, 4, leaf);
  p.box(10, 13, 5, 5, "#54a443");
  p.box(10, 17, 3, 3, "#49954a");
  p.box(18, 8, 3, 6, "#459c5a");
  p.box(17, 7, 3, 4, lime);
  p.box(7, 4, 6, 2, lime);
  p.box(5, 6, 4, 2, lime);
  p.box(8, 9, 5, 2, lime);
  p.box(4, 13, 3, 1, pale);
  p.box(6, 3, 6, 1, pale);
  p.box(4, 5, 2, 2, pale);
  p.box(17, 16, 2, 1, aqua);
  p.box(9, 21, 5, 1, silver);
}
function person(p: Pen, x: number, y: number, c: string) {
  p.box(x - 4, y - 6, 8, 8, border);
  p.box(x - 3, y - 6, 6, 7, "#ffbc78");
  p.box(x - 4, y - 7, 8, 3, brown);
  p.box(x - 4, y - 5, 2, 3, brown);
  p.dot(x, y - 3, border);
  p.dot(x + 2, y - 3, border);
  p.box(x - 4, y + 1, 8, 6, c);
  p.box(x - 2, y + 1, 3, 2, pale);
  p.box(x - 3, y + 7, 2, 2, brown);
  p.box(x + 1, y + 7, 2, 2, brown);
}
function pigment(p: Pen, c: string) {
  p.oval(12, 15, 9, 5, brown);
  p.box(3, 11, 19, 6, brown);
  p.box(5, 15, 5, 5, "#c87a3f");
  p.box(14, 15, 3, 5, "#864335");
  p.oval(12, 11, 9, 5, c);
  p.box(5, 10, 6, 1, "#fff7c180");
  p.box(12, 8, 4, 2, "#fff7c199");
  p.box(9, 14, 8, 1, "#19304a66");
}
function clouds(p: Pen) {
  p.oval(12, 11, 10, 4, silver);
  p.oval(11, 8, 6, 5, pale);
  p.oval(6, 10, 4, 3, pale);
  p.oval(17, 10, 4, 3, pale);
}
function gem(p: Pen, c: string) {
  for (let y = 0; y < 16; y++) {
    const width = 2 + Math.floor(7 * (1 - Math.abs(y - 6) / 9));
    p.box(12 - width, 5 + y, width * 2, 1, c);
    p.box(12 - width, 5 + y, width, 1, "#fff5b469");
  }
  p.box(4, 10, 16, 1, pale);
  p.box(9, 6, 3, 3, pale);
}
function drawIcon(p: Pen, name: string) {
  switch (name) {
    case "Планета Земля":
    case "Мирок":
      world(p);
      break;
    case "Атлас":
      p.box(1, 4, 22, 16, border);
      p.box(2, 5, 20, 14, pale);
      p.box(9, 5, 6, 14, "#c99c57");
      p.box(3, 6, 5, 12, "#92d6de");
      p.box(10, 6, 4, 12, "#68b3ca");
      p.box(16, 6, 5, 12, "#92d6de");
      p.box(3, 7, 5, 4, leaf);
      p.box(5, 9, 3, 5, leaf);
      p.box(10, 8, 3, 2, lime);
      p.box(11, 11, 3, 4, leaf);
      p.box(16, 12, 5, 5, leaf);
      p.box(17, 11, 3, 3, lime);
      p.line(10, 3, 10, 11, border);
      p.box(11, 2, 6, 4, red);
      p.box(11, 2, 4, 1, gold);
      p.dot(10, 12, pale);
      break;
    case "Обзор":
      for (let i = 0; i < 19; i++) {
        const h = Math.round(6 * Math.sin((i * Math.PI) / 18));
        p.box(3 + i, 12 - h, 1, 1 + 2 * h, pale);
      }
      p.oval(12, 12, 5, 5, blue);
      p.oval(12, 12, 3, 3, border);
      p.box(10, 9, 3, 2, pale);
      break;
    case "Мир":
      p.line(3, 20, 19, 4, brown);
      for (let i = 0; i < 4; i++) {
        p.oval(5 + i * 4, 13 - i * 3, 2, 3, lime);
        p.oval(10 + i * 3, 17 - i * 3, 3, 1, leaf);
      }
      break;
    case "Война":
      for (const d of [-1, 1]) {
        for (let i = -8; i <= 8; i++) {
          p.box(
            11 + d * i,
            11 + i,
            3,
            2,
            i > 5 ? brown : i === 5 ? gold : silver,
          );
          if (i < 5) p.dot(11 + d * i, 11 + i, pale);
        }
        p.line(12 + d * 2, 20, 12 + d * 8, 14, gold);
      }
      break;
    case "Река":
      for (let j = 2; j < 22; j++) {
        const x = 9 + Math.round(4 * Math.sin(j * 0.35));
        p.box(x - 2, j, 10, 1, leaf);
        p.box(x, j, 6, 1, blue);
        p.box(x, j, 2, 1, aqua);
      }
      break;
    case "Лагуна":
      p.oval(12, 14, 11, 6, gold);
      p.oval(12, 13, 9, 5, aqua);
      p.oval(13, 13, 6, 3, blue);
      p.box(6, 6, 2, 8, brown);
      p.oval(7, 6, 6, 2, leaf);
      p.box(6, 4, 4, 2, lime);
      break;
    case "Глубина":
      p.oval(12, 12, 10, 10, "#243e79");
      p.box(11, 5, 3, 11, aqua);
      for (let i = 0; i < 6; i++) p.box(6 + i, 13 + i, 13 - 2 * i, 1, pale);
      break;
    case "Оттепель":
      sun(p, 9, 9);
      p.box(6, 16, 16, 5, aqua);
      p.box(6, 16, 16, 2, pale);
      p.oval(17, 12, 2, 3, blue);
      break;
    case "Инспектор":
      for (let i = 0; i <= 6; i++)
        p.box(13 + i, 13 + i, 4, 4, i === 0 ? cream : gold);
      p.oval(9, 9, 8, 8, border);
      p.oval(9, 9, 7, 7, silver);
      p.oval(9, 9, 5, 5, "#227ab7");
      p.oval(8, 8, 4, 4, "#52ceed");
      p.box(6, 5, 4, 2, pale);
      p.box(5, 7, 2, 2, pale);
      break;
    case "Рука":
      for (let i = 0; i < 4; i++) {
        const y = [4, 2, 3, 6][i];
        p.box(6 + 4 * i, y, 3, 12, "#ef9c61");
        p.box(6 + 4 * i, y, 2, 11, "#ffda95");
      }
      p.box(6, 11, 15, 7, "#f3ae6c");
      p.box(3, 10, 4, 6, "#ffd799");
      p.box(5, 14, 11, 4, "#ffcc86");
      p.box(8, 18, 10, 4, blue);
      p.box(8, 18, 10, 1, pale);
      break;
    case "Пипетка":
      for (let i = 0; i < 13; i++)
        p.box(5 + i, 16 - i, 3, 4, i < 6 ? aqua : pale);
      p.box(15, 2, 7, 6, purple);
      p.line(12, 5, 19, 12, gold);
      p.box(4, 20, 3, 3, aqua);
      break;
    case "Земля":
    case "Горы":
      p.oval(12, 18, 10, 3, leaf);
      p.oval(10, 17, 8, 2, lime);
      p.c.drawImage(rock(2, true, true), 1, 1, 20, 19);
      p.c.drawImage(pine(1, false), 14, 7, 10, 15);
      break;
    case "Жизнь":
    case "Поселенцы":
      person(p, 5, 12, leaf);
      person(p, 18, 11, blue);
      person(p, 11, 13, red);
      break;
    case "Человек":
      person(p, 12, 11, blue);
      break;
    case "Катастрофы":
    case "Метеорит":
    case "Метеоритный дождь":
      for (let i = 0; i < 13; i++) {
        p.box(6 + i, 12 - i, 12 - i, 12 - i, red);
        p.box(7 + i, 13 - i, 9 - i, 9 - i, gold);
      }
      p.oval(8, 16, 6, 6, brown);
      p.oval(8, 16, 4, 4, "#5e4654");
      p.box(6, 13, 3, 2, "#e0924f");
      if (name === "Метеоритный дождь") {
        p.box(18, 15, 4, 5, gold);
        p.box(3, 4, 3, 4, red);
      }
      break;
    case "Силы":
    case "Молния":
    case "Гроза":
      if (name === "Гроза") clouds(p);
      p.rows(5, 2, { x: gold, o: "#fff187" }, [
        "......xxxxxxx",
        ".....xxxxxxx",
        "....xooxxxx",
        "....xooxxx",
        "...xooxxx",
        "...xooxx",
        "..xooxx",
        ".xooxx",
        ".xooxxxxxxxxxx",
        "xoooooooooxxx",
        "xxxxxxxxxxxx",
        "......xooxx",
        ".....xooxx",
        ".....xoox",
        "....xoox",
        "....xox",
        "...xox",
        "...xx",
        "..x",
      ]);
      break;
    case "Летопись":
    case "Законы":
      p.box(3, 5, 18, 16, brown);
      p.box(4, 4, 16, 15, gold);
      p.box(4, 4, 7, 13, pale);
      p.box(12, 4, 8, 13, "#ffdba1");
      for (let i = 0; i < 3; i++) {
        p.box(5, 7 + i * 3, 4, 1, brown);
        p.box(14, 7 + i * 3, 5, 1, brown);
      }
      p.box(15, 15, 3, 7, red);
      break;
    case "Эпохи":
    case "Песочные часы":
      p.box(5, 2, 14, 3, brown);
      p.box(5, 19, 14, 3, brown);
      p.box(5, 2, 14, 1, gold);
      p.box(5, 19, 14, 1, gold);
      for (let j = 0; j < 14; j++) {
        const n = Math.floor(Math.abs(j - 6.5) * 0.75);
        p.box(11 - n, 5 + j, 2 + 2 * n, 1, silver);
        p.box(12 - n, 5 + j, n * 2, 1, j < 4 || j > 10 ? gold : pale);
      }
      break;
    case "Архив":
      p.box(2, 7, 20, 14, "#612f2a");
      p.box(3, 5, 18, 14, "#ab572f");
      p.box(5, 4, 14, 2, "#e5913e");
      p.box(2, 11, 20, 2, border);
      for (const i of [4, 17]) p.box(i, 5, 3, 15, "#f7ae40");
      p.box(9, 10, 6, 6, gold);
      p.box(10, 10, 4, 1, pale);
      p.box(11, 12, 2, 3, brown);
      break;
    case "Меню":
      for (let i = 0; i < 3; i++) {
        p.box(2, 5 + i * 6, 20, 2, silver);
        p.box([6, 15, 9][i] - 2, 3 + i * 6, 5, 6, gold);
        p.box([6, 15, 9][i] - 2, 3 + i * 6, 5, 1, pale);
      }
      break;
    case "Снегопад":
    case "Лёд":
    case "Заморозить":
      p.box(10, 2, 4, 20, silver);
      p.box(2, 10, 20, 4, silver);
      p.line(4, 4, 20, 20, pale);
      p.line(4, 20, 20, 4, pale);
      for (const x of [4, 16]) for (const y of [4, 16]) p.box(x, y, 4, 4, pale);
      p.box(9, 9, 6, 6, pale);
      p.box(11, 11, 2, 2, blue);
      break;
    case "Снег":
    case "Скалы":
      p.c.drawImage(rock(1, true, name === "Снег"), 0, 1, 24, 22);
      break;
    case "Выше":
    case "Ниже":
    case "Сгладить":
      pigment(p, leaf);
      if (name === "Сгладить") {
        p.box(3, 5, 18, 3, silver);
        break;
      }
      for (let j = 0; j < 6; j++)
        p.box(11 - j, name === "Выше" ? j + 1 : 12 - j, j * 2 + 2, 1, pale);
      p.box(10, 5, 4, 5, pale);
      break;
    case "Ясная ночь":
      p.oval(11, 12, 8, 8, "#7596cc");
      p.oval(11, 11, 7, 7, "#ffe5a5");
      p.oval(14, 8, 6, 6, border);
      p.box(15, 6, 3, 1, pale);
      p.box(16, 5, 1, 3, pale);
      p.box(18, 15, 3, 1, gold);
      p.box(19, 14, 1, 3, gold);
      p.dot(13, 11, pale);
      break;
    case "Ясно":
    case "Засуха":
      sun(p, 12, 12);
      break;
    case "Дождь":
      clouds(p);
      for (let i = 0; i < 4; i++)
        p.box(4 + i * 5, 16 + (i % 2) * 2, 2, 4, aqua);
      break;

    case "Море":

    case "Исток":
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 20; i++) {
          const y = Math.round(Math.sin((i + j) * 0.65)) + 6 + j * 5;
          p.box(i + 2, y, 1, 5, [aqua, blue, "#2c5baa"][j]);
          p.dot(i + 2, y, pale);
        }
      if (name === "Исток") p.c.drawImage(rock(1, true, true), 4, 0, 16, 13);
      break;
    case "Лес":
    case "Озеленить":
      p.c.drawImage(oak(1, name === "Лес" ? 1 : 0), 1, 0, 21, 24);
      break;
    case "Камыши":
    case "Ягоды":
    case "Саженец":
    case "Луг":
    case "Разнотравье":
    case "Сухостой":
    case "Дюны":
    case "Плодородие":
      p.c.drawImage(
        undergrowth(materials.find((m) => m.name === name)?.id ?? 25, 2),
        0,
        -2,
        24,
        24,
      );
      break;
    case "Лава":
      p.oval(12, 15, 11, 7, "#422e3c");
      p.oval(12, 13, 10, 6, "#a3302e");
      p.oval(12, 13, 9, 5, "#ff7623");
      p.oval(8, 11, 4, 2, "#553641");
      p.oval(15, 15, 4, 2, "#492f3a");
      p.line(6, 16, 14, 11, cream);
      p.line(14, 11, 17, 12, gold);
      p.box(16, 4, 2, 3, gold);
      p.box(9, 3, 2, 2, red);
      break;
    case "Огонь":
    case "Вулкан":
      p.rows(4, 1, { r: red, y: gold, o: "#ff872d", w: "#ffe978" }, [
        ".......r",
        ".......rr",
        ".......rr",
        "......ror",
        "..r...roor",
        "..rr.rooor",
        "..rroroyorr",
        "..rooooyyor..r",
        "..rooyoyyyo.rr",
        ".rooyyyyyyyorr",
        ".rooyywwyyyorr",
        "rooyyywwyyyyoor",
        "rooyywwwwyyyyoor",
        "royywwwwwwyyyorr",
        "royywwwwwwyyyoor",
        ".royywwwwwyyyor",
        "..royywwwyyyor",
        "...rooyyyyyor",
        ".....roooor",
      ]);
      if (name === "Вулкан")
        p.c.drawImage(rock(1, true, false), -1, 10, 26, 14);
      break;
    case "Золото":
    case "Железо":
    case "Обсидиан":
      gem(p, name === "Золото" ? gold : name === "Железо" ? silver : purple);
      break;
    case "Чёрная дыра":
      p.oval(12, 12, 10, 10, purple);
      p.oval(12, 12, 8, 8, border);
      p.oval(12, 13, 12, 3, "#b288ff");
      p.oval(12, 11, 7, 7, "#080922");
      p.box(3, 13, 14, 1, pale);
      break;
    case "Бомба":
    case "Царь-бомба":
      p.box(14, 3, 5, 6, brown);
      star(p, 18, 4, gold);
      p.oval(11, 14, 8, 8, border);
      p.oval(10, 13, 6, 6, name === "Бомба" ? "#52607c" : red);
      p.box(6, 10, 4, 2, pale);
      p.box(12, 16, 5, 2, border);
      break;
    case "Ракета":
      for (let i = 0; i < 16; i++)
        p.box(3 + i, 16 - i, 5, 5, i > 11 ? red : i < 4 ? gold : pale);
      p.oval(14, 9, 2, 2, blue);
      p.box(3, 11, 6, 4, red);
      p.box(9, 17, 4, 5, red);
      break;
    case "Чума":
    case "Исцеление":
    case "Лекарство":
    case "Спасатели":
      p.oval(
        12,
        12,
        10,
        10,
        name === "Чума" ? purple : name === "Лекарство" ? aqua : red,
      );
      p.box(10, 6, 4, 12, pale);
      p.box(6, 10, 12, 4, pale);
      break;
    case "Границы":
    case "Дипломатия":

    case "Флаг":
      for (let j = 0; j < 2; j++) {
        const x = 3 + 10 * j,
          y = j ? 6 : 3;
        p.box(x, y, 2, 17, brown);
        p.box(x + 1, y, 1, 16, pale);
        p.box(x + 2, y, 8, 8, j ? blue : red);
        p.box(x + 2, y, 8, 1, cream);
        p.box(x + 3, y + 3, 3, 2, pale);
      }
      break;
    case "Рыба":
      p.c.drawImage(beast("Стая рыб", 1), 0, 0, 24, 21);
      break;
    case "Парус":
      p.c.drawImage(sailing(0), 0, 0, 24, 24);
      break;
    case "Вихрь":
      for (let i = 0; i < 5; i++)
        p.oval(
          12 + (i % 2) * 2,
          4 + i * 4,
          10 - i * 2,
          2,
          i % 2 ? aqua : silver,
        );
      break;
    case "Разлом":
      pigment(p, brown);
      p.line(14, 4, 9, 12, red);
      p.line(9, 12, 14, 12, gold);
      p.line(14, 12, 9, 22, red);
      break;
    case "Благословение":
      star(p, 9, 10, gold);
      star(p, 16, 16, pale);
      break;
    case "Полевой лагерь":
    case "Помощь":
      p.c.drawImage(tent(), 0, 0, 24, 23);
      break;
    case "Эвакуация":
      person(p, 7, 11, red);
      p.box(11, 9, 10, 3, pale);
      for (let y = 0; y < 5; y++) p.box(16, 6 + y, y + 1, 9 - 2 * y, pale);
      break;
    case "Дамба":
      p.box(2, 4, 21, 17, "#34445c");
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 3; i++) {
          const x = 3 + i * 6 + (j % 2),
            y = 5 + j * 5;
          p.box(x, y, 5, 4, j % 2 ? "#8a99a9" : "#a4b6bb");
          p.box(x, y, 5, 1, pale);
        }
      p.box(0, 17, 24, 3, blue);
      p.box(1, 17, 7, 1, aqua);
      p.box(12, 17, 9, 1, aqua);
      break;
    case "Цунами":
    case "Наводнение":
      if (name === "Наводнение") {
        p.box(8, 8, 10, 11, brown);
        p.box(10, 10, 3, 4, gold);
        for (let i = 0; i < 7; i++) p.box(12 - i, 3 + i, 2 + i * 2, 1, red);
      } else {
        p.oval(10, 12, 9, 9, pale);
        p.oval(9, 14, 9, 9, aqua);
        p.oval(14, 12, 6, 5, blue);
        p.oval(16, 13, 6, 5, border);
        p.box(17, 7, 3, 2, pale);
        p.oval(5, 15, 3, 4, blue);
      }
      for (let i = 0; i < 23; i++) {
        const y = 16 + Math.round(Math.sin(i * 0.6));
        p.box(i, y, 1, 22 - y, blue);
        p.dot(i, y, pale);
        p.dot(i, y + 1, aqua);
      }
      break;
    case "Мост":
      for (let i = 0; i < 6; i++) {
        p.box(1 + i * 4, 8, 3, 9, gold);
        p.box(1 + i * 4, 8, 3, 2, pale);
      }
      p.box(1, 14, 23, 2, brown);
      break;
    default:
      if (fauna.includes(name)) p.c.drawImage(beast(name, 0), 0, 0, 24, 21);
      else pigment(p, materials.find((m) => m.name === name)?.color ?? leaf);
  }
}
const cream = "#fef3ba";
import {enamel,paint} from "./enamel"

export function icon(name: string, size = 32) {
  const c = document.createElement("canvas");
  c.className = "art";
  c.setAttribute("aria-hidden", "true");
  c.width = c.height = 32;
  c.style.setProperty("--icon", size < 24 ? "16px" : "32px");
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  const tile = bitmap("ui32:" + name, 32, 32, (p) => {
    if (enamel[name]) paint(p.c, name);
    else {
      // Centre the original pixel drawings without stretching individual dots.
      p.c.translate(4,4);
      drawIcon(p, name);
    }
  });
  ctx.drawImage(tile, 0, 0);
  return c;
}
