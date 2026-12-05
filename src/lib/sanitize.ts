/**
 * Text and number cleaning for form fields and imports. Text is cleaned, not
 * rejected: punctuation, accents (ñ) and emoji stay; control characters,
 * invisible format characters, bidi controls and angle brackets go.
 */

// Tabs and line breaks become spaces, so words pasted from several lines stay apart.
const BREAKS = /[\t\n\v\f\r\u0085\u2028\u2029]/g;
// Control characters, zero-width and other invisible format characters (soft
// hyphen, word joiner, byte-order mark), bidi controls, and `<` `>`.
const STRIP = /[\p{Cc}\u00AD\u061C\u180E\u200B\u200C\u200E\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF<>]/gu;
// A zero-width joiner stays only inside an emoji sequence (woman, joiner, laptop is one emoji).
const EMOJI_BEFORE = /[\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F]$/u;
const EMOJI_AFTER = /^\p{Extended_Pictographic}/u;

function dropLoneJoiners(text: string): string {
  if (!text.includes("\u200D")) return text;
  return text.replace(/\u200D/g, (zwj, at: number) =>
    EMOJI_BEFORE.test(text.slice(Math.max(0, at - 2), at)) && EMOJI_AFTER.test(text.slice(at + 1, at + 3)) ? zwj : "",
  );
}

function strip(value: string): string {
  return dropLoneJoiners(value.replace(BREAKS, " ").replace(STRIP, ""));
}

/** Cuts to `max` code points, so an emoji is never split in half. */
function cut(text: string, max: number): string {
  if (text.length <= max) return text;
  const points = Array.from(text);
  if (points.length <= max) return text;
  return dropLoneJoiners(points.slice(0, max).join(""));
}

/**
 * For a field's onChange: strips unwanted characters and caps the length.
 * It doesn't trim, so typing a space between words still works.
 */
export function typingText(value: string, max: number): string {
  return cut(strip(value), max);
}

/** For submit and import: like `typingText`, plus runs of spaces collapse to one and the ends are trimmed. */
export function cleanText(value: string, max = Infinity): string {
  const text = strip(value).replace(/\s+/g, " ").trim();
  return cut(text, max).trimEnd();
}

/** Digits only, at most `maxLen` of them. */
export function typingDigits(value: string, maxLen: number): string {
  return value.replace(/\D/g, "").slice(0, maxLen);
}

/**
 * Digits and the first dot only, with at most `intDigits` before the dot and
 * `decimals` after it. A pasted "₱1,234.567" becomes "1234.56".
 */
export function typingDecimal(value: string, { decimals, intDigits }: { decimals: number; intDigits: number }): string {
  const kept = value.replace(/[^\d.]/g, "");
  const dot = kept.indexOf(".");
  const whole = (dot < 0 ? kept : kept.slice(0, dot)).slice(0, intDigits);
  if (dot < 0 || decimals <= 0) return whole;
  const fraction = kept.slice(dot + 1).replace(/\./g, "").slice(0, decimals);
  return `${whole}.${fraction}`;
}

/** An email as Firebase compares it: trimmed and lowercased. */
export function cleanEmail(value: string): string {
  return value.trim().toLowerCase();
}
