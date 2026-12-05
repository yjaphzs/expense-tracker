import { typingDecimal } from "@/lib/sanitize";

/** The largest amount a transaction, recurring item or budget may have. */
export const MAX_AMOUNT = 999_999_999.99;

/** Shown under an amount field that holds something it can't save. */
export const AMOUNT_HINT = "Enter an amount from 0.01 to 999,999,999.99.";

/** For an amount field's onChange: digits and one dot, up to 9 digits before it and 2 after. */
export function typingAmount(raw: string): string {
  return typingDecimal(raw, { decimals: 2, intDigits: 9 });
}

/** A number as pesos rounded to cents, or null unless it's finite, above 0 and at most MAX_AMOUNT. */
export function toAmount(value: number): number | null {
  if (!Number.isFinite(value)) return null;
  const cents = Math.round(value * 100) / 100;
  return cents > 0 && cents <= MAX_AMOUNT ? cents : null;
}

/**
 * A typed amount ("1234.5", ".5", "12.") as pesos rounded to cents, or null.
 * Only plain decimals count: no signs, exponents ("1e3") or separators.
 */
export function parseAmount(raw: string): number | null {
  const text = raw.trim();
  if (!/^(\d+\.?\d*|\.\d+)$/.test(text)) return null;
  return toAmount(Number(text));
}
