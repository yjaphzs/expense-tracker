import type { TrackerState } from "@/types";
import {
  ImportError,
  isObject,
  readBudget,
  readCategory,
  readRecurring,
  readTransaction,
  readWallet,
} from "@/lib/import-items";

export { ImportError };

type ItemReader<T> = (value: unknown, label: string) => T;

/** Checks and cleans every item of one list; ids must be unique within it. */
function readList<T extends { id: string }>(items: unknown[], noun: string, read: ItemReader<T>): T[] {
  const seen = new Set<string>();
  return items.map((raw, index) => {
    const label = `${noun} ${index + 1}`;
    const item = read(raw, label);
    if (seen.has(item.id)) throw new ImportError(`${label} has the same id as another ${noun.toLowerCase()}.`);
    seen.add(item.id);
    return item;
  });
}

/**
 * Checks a parsed backup (JSON file or QR payload) and returns a full state
 * built from checked, cleaned items (unknown keys are dropped). Throws an
 * ImportError naming the first problem, e.g. "Transaction 12 has an invalid
 * amount." `fallbackAutosave` is used when the payload has no autosave flag
 * (QR payloads may not).
 */
export function validateBackup(parsed: unknown, fallbackAutosave?: boolean): TrackerState {
  if (!isObject(parsed)) throw new ImportError("This file isn't an Expense Tracker backup.");
  // Transactions, wallets and recurring are in every backup; budgets and categories (2.2.0+) may be missing.
  const list = <T extends { id: string }>(field: keyof TrackerState, noun: string, read: ItemReader<T>, optional = false) => {
    const value = parsed[field];
    if (optional && value === undefined) return [];
    if (!Array.isArray(value)) throw new ImportError(optional ? `Invalid "${field}".` : `Missing or invalid "${field}".`);
    return readList(value, noun, read);
  };
  const transactions = list("transactions", "Transaction", readTransaction);
  const wallets = list("wallets", "Wallet", readWallet);
  const recurring = list("recurring", "Recurring item", readRecurring);
  const budgets = list("budgets", "Budget", readBudget, true);
  const categories = list("categories", "Category", readCategory, true);
  const autosave = typeof parsed.autosave === "boolean" ? parsed.autosave : fallbackAutosave;
  if (typeof autosave !== "boolean") throw new ImportError(`Missing or invalid "autosave".`);
  return { transactions, recurring, wallets, budgets, categories, autosave };
}

/** The backup file's contents: every field, pretty-printed. */
export function serializeBackup(state: TrackerState): string {
  const { transactions, recurring, wallets, budgets, categories, autosave } = state;
  return JSON.stringify({ transactions, recurring, wallets, budgets, categories, autosave }, null, 2);
}
