import { describe, expect, it } from "vitest";

import { cleanEmail, cleanText, typingDecimal, typingDigits, typingText } from "./sanitize";

describe("typingText", () => {
  it("strips control, zero-width and bidi characters and angle brackets", () => {
    expect(typingText("a\u200Bb\u0000c\u202Ed\u2066e\uFEFF", 50)).toBe("abcde");
    expect(typingText("<b>Lunch</b>", 50)).toBe("bLunch/b");
  });

  it("keeps punctuation, accents and emoji", () => {
    expect(typingText("Piña colada & fries (₱120) 🍹", 50)).toBe("Piña colada & fries (₱120) 🍹");
  });

  it("keeps the joiner inside an emoji sequence but drops a stray one", () => {
    expect(typingText("👩\u200D💻 work", 50)).toBe("👩\u200D💻 work");
    expect(typingText("a\u200Db", 50)).toBe("ab");
  });

  it("turns line breaks and tabs into spaces and doesn't trim", () => {
    expect(typingText("one\ntwo\tthree ", 50)).toBe("one two three ");
  });

  it("caps the length in code points without splitting an emoji", () => {
    expect(typingText("abcdef", 3)).toBe("abc");
    expect(typingText("ab😀cd", 3)).toBe("ab😀");
  });
});

describe("cleanText", () => {
  it("collapses spaces and trims", () => {
    expect(cleanText("  Grab   to   work  ", 50)).toBe("Grab to work");
  });

  it("trims what the cap leaves at the end", () => {
    expect(cleanText("abc def", 4)).toBe("abc");
  });

  it("has no cap unless given one", () => {
    expect(cleanText("x".repeat(500))).toHaveLength(500);
  });
});

describe("typingDigits", () => {
  it("keeps digits only, up to the length", () => {
    expect(typingDigits("1a2-3e4", 3)).toBe("123");
  });
});

describe("typingDecimal", () => {
  const amount = (value: string) => typingDecimal(value, { decimals: 2, intDigits: 9 });

  it("keeps digits and the first dot, with at most 2 decimals", () => {
    expect(amount("₱1,234.567")).toBe("1234.56");
    expect(amount("1.2.3")).toBe("1.23");
    expect(amount("12.")).toBe("12.");
  });

  it("drops letters, signs and exponents", () => {
    expect(amount("abc")).toBe("");
    expect(amount("1e5")).toBe("15");
    expect(amount("--1")).toBe("1");
    expect(amount("+7")).toBe("7");
  });

  it("caps the digits before the dot", () => {
    expect(amount("1234567890.5")).toBe("123456789.5");
  });

  it("allows no dot when decimals is 0", () => {
    expect(typingDecimal("12.5", { decimals: 0, intDigits: 4 })).toBe("12");
  });
});

describe("cleanEmail", () => {
  it("trims and lowercases", () => {
    expect(cleanEmail("  Juan@Example.COM ")).toBe("juan@example.com");
  });
});
