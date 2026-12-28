import { expect, test } from "vitest";
import { latin } from "../src/sim/latin";
test("names are spelled in Latin letters and other text is left alone", () => {
  expect(latin("Лазурная бухта")).toBe("Lazurnaya bukhta");
  expect(latin("Щукино · 12 Town")).toBe("Shchukino · 12 Town");
  expect(latin("Объём, Юля")).toBe("Obyom, Yulya");
});
