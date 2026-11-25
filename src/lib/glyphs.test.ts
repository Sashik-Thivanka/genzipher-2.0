import { describe, expect, test } from "bun:test";
import { NUMERALS, SCRAMBLE_GLYPHS, numeral, transliterate } from "./glyphs";

describe("transliterate", () => {
  test("spells the event name one sign per letter", () => {
    expect(Array.from(transliterate("GenZipher"))).toEqual(
      Array.from("𓎼𓇋𓈖𓊃𓇋𓊪𓉔𓇋𓂋"),
    );
  });

  test("reads digraphs before single letters", () => {
    expect(transliterate("Sha")).toBe("𓈙𓄿");
    expect(transliterate("Khan")).toBe("𓐍𓄿𓈖");
  });

  test("ignores spaces, punctuation and digits", () => {
    expect(transliterate("Ra 2.0!")).toBe(transliterate("Ra"));
  });

  test("expands X to two signs", () => {
    expect(Array.from(transliterate("X"))).toHaveLength(2);
  });
});

describe("numeral", () => {
  test("maps 1–9 to stacked strokes", () => {
    expect(numeral(1)).toBe("𓏺");
    expect(numeral(9)).toBe("𓐂");
    expect(NUMERALS).toHaveLength(9);
  });

  test("falls back to digits outside 1–9", () => {
    expect(numeral(0)).toBe("0");
    expect(numeral(12)).toBe("12");
  });
});

test("scramble glyphs are whole code points", () => {
  for (const g of SCRAMBLE_GLYPHS) expect(g.codePointAt(0)! >= 0x13000).toBe(true);
});
