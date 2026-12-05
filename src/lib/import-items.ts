import { MAX_CATEGORY_NAME, MAX_DESCRIPTION, MAX_STORED_DESCRIPTION, MAX_WALLET_NAME } from "@/config/limits";
import { toAmount } from "@/lib/amount";
import { clampEndDate, FREQUENCY_OPTIONS, isLocalDateStr } from "@/lib/recurring-schedule";
import { cleanText } from "@/lib/sanitize";
import type { Budget, CustomCategory, RecurringTransaction, Transaction, Wallet } from "@/types/transaction";

/** A backup that can't be imported; the message names the item and the problem. */
export class ImportError extends Error {}

const TYPES = ["income", "expense"] as const;
const WALLET_TYPES = ["cash", "e-wallet-card"] as const;
const FREQUENCIES = FREQUENCY_OPTIONS.map((option) => option.value);
const MAX_ICON = 40;
// DEFAULT_CATEGORY_ICON in lib/category-icons.ts (not imported: it pulls in the icon set).
const DEFAULT_ICON = "other";

export const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/**
 * Readers for one item's fields. Each returns a checked value or throws an
 * ImportError naming the item, e.g. "Transaction 12 has an invalid amount."
 * Text is cleaned and capped rather than rejected, so older backups still import.
 */
function fieldsOf(value: unknown, label: string) {
  const fail = (problem: string): never => {
    throw new ImportError(`${label} ${problem}.`);
  };
  const item = isObject(value) ? value : fail("isn't valid");
  const has = (key: string) => item[key] !== undefined && item[key] !== null;
  const typed = <T>(key: string, check: (v: unknown) => v is T, name: string): T => {
    const v = item[key];
    return check(v) ? v : fail(`has an invalid ${name}`);
  };
  return {
    has,
    id: () => (typeof item.id === "string" && item.id !== "" ? item.id : fail("has a missing or invalid id")),
    oneOf: <T extends string>(key: string, allowed: readonly T[]) =>
      typed(key, (v): v is T => allowed.includes(v as T), key),
    amount: () => (typeof item.amount === "number" && toAmount(item.amount)) || fail("has an invalid amount"),
    date: (key: string, name: string) => typed(key, isLocalDateStr, name),
    string: (key: string, name: string) => typed(key, (v): v is string => typeof v === "string", name),
    flag: (key: string, name: string) => typed(key, (v): v is boolean => typeof v === "boolean", name),
    /** Cleaned text; missing optional text reads as "", and required text can't be missing or end up empty. */
    text: (key: string, max: number, required = false) => {
      if (!has(key)) return required ? fail(`has no ${key}`) : "";
      const clean = cleanText(typed(key, (v): v is string => typeof v === "string", key), max);
      return clean || !required ? clean : fail(`has no ${key}`);
    },
  };
}

export function readTransaction(value: unknown, label: string): Transaction {
  const f = fieldsOf(value, label);
  const transaction: Transaction = {
    id: f.id(),
    type: f.oneOf("type", TYPES),
    category: f.text("category", MAX_CATEGORY_NAME, true),
    amount: f.amount(),
    description: f.text("description", MAX_STORED_DESCRIPTION),
    date: f.date("date", "date"),
    // A wallet that no longer exists is allowed: the app can leave those behind.
    walletId: f.string("walletId", "wallet"),
  };
  if (f.has("transfer")) transaction.transfer = f.flag("transfer", "transfer flag");
  if (f.has("transferId")) transaction.transferId = f.string("transferId", "transfer id");
  return transaction;
}

export function readRecurring(value: unknown, label: string): RecurringTransaction {
  const f = fieldsOf(value, label);
  const item: RecurringTransaction = {
    id: f.id(),
    type: f.oneOf("type", TYPES),
    category: f.text("category", MAX_CATEGORY_NAME, true),
    amount: f.amount(),
    description: f.text("description", MAX_DESCRIPTION),
    frequency: f.oneOf("frequency", FREQUENCIES),
    startDate: f.date("startDate", "start date"),
    lastProcessedDate: f.has("lastProcessedDate") ? f.date("lastProcessedDate", "last run date") : null,
    enabled: f.has("enabled") ? f.flag("enabled", "on/off setting") : true,
    walletId: f.has("walletId") ? f.string("walletId", "wallet") : "",
  };
  const endDate = f.has("endDate") ? clampEndDate(item.startDate, f.date("endDate", "end date")) : undefined;
  if (endDate) item.endDate = endDate;
  return item;
}

export function readWallet(value: unknown, label: string): Wallet {
  const f = fieldsOf(value, label);
  return { id: f.id(), name: f.text("name", MAX_WALLET_NAME, true), type: f.oneOf("type", WALLET_TYPES) };
}

export function readBudget(value: unknown, label: string): Budget {
  const f = fieldsOf(value, label);
  const budget: Budget = { id: f.id(), amount: f.amount() };
  if (f.has("category")) budget.category = f.text("category", MAX_CATEGORY_NAME, true);
  return budget;
}

export function readCategory(value: unknown, label: string): CustomCategory {
  const f = fieldsOf(value, label);
  return {
    id: f.id(),
    name: f.text("name", MAX_CATEGORY_NAME, true),
    type: f.oneOf("type", TYPES),
    icon: f.text("icon", MAX_ICON) || DEFAULT_ICON,
  };
}
