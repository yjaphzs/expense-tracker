import { describe, expect, it } from "vitest";

import { MAX_AMOUNT, parseAmount, toAmount, typingAmount } from "./amount";

describe("typingAmount", () => {
  it("keeps a peso amount with 2 decimals and 9 whole digits", () => {
    expect(typingAmount("₱1,234.567")).toBe("1234.56");
    expect(typingAmount("1234567890")).toBe("123456789");
    expect(typingAmount("-1e5")).toBe("15");
  });
});

describe("parseAmount", () => {
  it("reads plain decimals, rounded to cents", () => {
    expect(parseAmount("1234.5")).toBe(1234.5);
    expect(parseAmount(" .5 ")).toBe(0.5);
    expect(parseAmount("12.")).toBe(12);
    expect(parseAmount("999999999.99")).toBe(MAX_AMOUNT);
  });

  it("rejects blanks, zero, signs, exponents and separators", () => {
    for (const raw of ["", ".", "0", "0.00", "0.001", "-5", "+5", "1e3", "1,000", "Infinity", "abc", "1.2.3"]) {
      expect(parseAmount(raw), raw).toBeNull();
    }
  });

  it("rejects amounts over the maximum", () => {
    expect(parseAmount("1000000000")).toBeNull();
  });
});

describe("toAmount", () => {
  it("rounds to cents and checks the range", () => {
    expect(toAmount(10.456)).toBe(10.46);
    expect(toAmount(0)).toBeNull();
    expect(toAmount(-1)).toBeNull();
    expect(toAmount(Number.NaN)).toBeNull();
    expect(toAmount(Number.POSITIVE_INFINITY)).toBeNull();
    expect(toAmount(MAX_AMOUNT + 1)).toBeNull();
  });
});
