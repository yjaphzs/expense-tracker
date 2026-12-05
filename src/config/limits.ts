/**
 * Every max length for text people type or import, in one place. Lengths
 * count code points (an emoji is one), via `typingText` / `cleanText`.
 */

/** Transaction, recurring and transfer descriptions. */
export const MAX_DESCRIPTION = 100;
/**
 * A saved transaction's description: auto-added recurring entries append
 * " (auto)" to a full-length description (hooks/use-recurring-transactions.ts).
 */
export const MAX_STORED_DESCRIPTION = MAX_DESCRIPTION + " (auto)".length;
export const MAX_WALLET_NAME = 30;
/** Custom category names (built-in names are all shorter). */
export const MAX_CATEGORY_NAME = 24;
export const MAX_DISPLAY_NAME = 50;
export const MAX_SEARCH = 100;
/** The longest valid email address. */
export const MAX_EMAIL = 254;

/** New passwords (sign-in passwords have no maximum, so older accounts still get in). */
export const MIN_PASSWORD = 6;
export const MAX_PASSWORD = 128;
