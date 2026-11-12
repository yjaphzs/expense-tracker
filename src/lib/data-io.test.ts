import { describe, expect, it } from "vitest";

import { parseCsv, toCsv } from "./csv";
import { CsvFormatError, parseTransactionsCsv, transactionsToCsv } from "./csv-transactions";
import { ImportError, serializeBackup, validateBackup } from "./import-validation";
import { emptyState } from "./tracker-state";

const wallets = [{ id: "cash", name: "Cash", type: "cash" as const }];

describe("csv", () => {
  it("quotes commas, quotes and line breaks, and parses them back", () => {
    const rows = [["a", 'say "hi"', "x,y", "two\nlines", 5]];
    expect(parseCsv(toCsv(rows))).toEqual([["a", 'say "hi"', "x,y", "two\nlines", "5"]]);
  });

  it("drops blank lines and a byte-order mark", () => {
    expect(parseCsv("﻿a,b\r\n\r\nc,d")).toEqual([
      ["a", "b"],
      ["c", "d"],
    ]);
  });
});

describe("csv transactions", () => {
  it("round-trips an export, creating unknown wallets and categories", () => {
    const csv = transactionsToCsv(
      [
        { id: "1", type: "expense", category: "Pets", amount: 250.5, description: "Food, dog", date: "2026-10-02", walletId: "w2" },
        { id: "2", type: "income", category: "Salary", amount: 1000, description: "", date: "2026-10-01", walletId: "cash" },
      ],
      [...wallets, { id: "w2", name: "Maya", type: "e-wallet-card" }],
    );
    const result = parseTransactionsCsv(csv, wallets, []);
    expect(result.transactions).toHaveLength(2);
    expect(result.transactions[0]).toMatchObject({ category: "Pets", amount: 250.5, description: "Food, dog" });
    expect(result.newWallets.map((w) => w.name)).toEqual(["Maya"]);
    expect(result.newCategories.map((c) => [c.name, c.type])).toEqual([["Pets", "expense"]]);
    expect(result.transactions[1].walletId).toBe("cash");
  });

  it("accepts M/D/YYYY dates, peso signs and any column order; skips bad rows", () => {
    const csv = [
      "amount,wallet,type,date,category",
      '"₱1,234.00",cash,Expense,10/31/2026,food',
      "50,Cash,Transfer out,2026-10-01,Transfer",
      "abc,Cash,Expense,2026-10-01,Food",
      "10,Cash,Expense,2026-02-30,Food",
    ].join("\n");
    const result = parseTransactionsCsv(csv, wallets, []);
    expect(result.transactions).toEqual([
      { type: "expense", category: "Food", amount: 1234, date: "2026-10-31", walletId: "cash", description: "" },
    ]);
    expect(result.skipped.map((s) => s.row)).toEqual([3, 4, 5]);
  });

  it("rejects exponents and other non-decimal amounts", () => {
    const csv = ["date,type,category,amount,wallet", "2026-10-01,Expense,Food,1e3,Cash", "2026-10-01,Expense,Food,-50,Cash"].join("\n");
    const result = parseTransactionsCsv(csv, wallets, []);
    expect(result.transactions.map((t) => t.amount)).toEqual([50]);
    expect(result.skipped).toEqual([{ row: 2, reason: "missing or invalid amount" }]);
  });

  it("files an income or expense under Transfer as Other and cleans text", () => {
    const csv = [
      "date,type,category,amount,wallet,description",
      "2026-10-01,Expense,transfer,10,\u200BCash,  Lunch <b>with</b>\u202E team ",
    ].join("\n");
    const result = parseTransactionsCsv(csv, wallets, []);
    expect(result.transactions[0]).toMatchObject({ category: "Other", walletId: "cash", description: "Lunch bwith/b team" });
    expect(result.newCategories).toEqual([]);
  });

  it("guards text a spreadsheet would run as a formula, and reads it back", () => {
    const tx = { id: "1", type: "expense" as const, category: "Food", amount: 5, description: "=HYPERLINK(1)", date: "2026-10-01", walletId: "cash" };
    const csv = transactionsToCsv([tx], wallets);
    expect(csv).toContain(",'=HYPERLINK(1),");
    expect(parseTransactionsCsv(csv, wallets, []).transactions[0].description).toBe("=HYPERLINK(1)");
  });

  it("explains a missing header", () => {
    expect(() => parseTransactionsCsv("2026-10-01,Expense,10", wallets, [])).toThrow(CsvFormatError);
  });
});

describe("backup validation", () => {
  const backup = { transactions: [], recurring: [], wallets, autosave: true };

  it("accepts 2.0/2.1 backups without budgets or categories", () => {
    const state = validateBackup(backup);
    expect(state.budgets).toEqual([]);
    expect(state.wallets).toEqual(wallets);
  });

  it("round-trips a full backup", () => {
    const state = { ...emptyState(), wallets, budgets: [{ id: "all", amount: 9000 }] };
    expect(validateBackup(JSON.parse(serializeBackup(state)))).toEqual(state);
  });

  it("uses the fallback autosave for QR payloads and rejects broken files", () => {
    expect(validateBackup({ ...backup, autosave: undefined }, false).autosave).toBe(false);
    expect(() => validateBackup({ ...backup, autosave: undefined })).toThrow(ImportError);
    expect(() => validateBackup({ ...backup, wallets: [{ id: 1 }] })).toThrow("Wallet 1 has a missing or invalid id.");
    expect(() => validateBackup({ ...backup, budgets: "x" })).toThrow(/budgets/);
    expect(() => validateBackup([])).toThrow(ImportError);
  });
});

describe("backup item checks", () => {
  const transaction = { id: "t1", type: "expense", category: "Food", amount: 10, description: "", date: "2026-10-01", walletId: "cash" };
  const recurring = {
    ...{ id: "r1", type: "income", category: "Salary", amount: 500, description: "Pay", frequency: "monthly" },
    ...{ startDate: "2026-10-01", lastProcessedDate: null, enabled: true, walletId: "cash" },
  };
  const backup = { transactions: [transaction], recurring: [recurring], wallets, autosave: true };

  it("still imports a backup made by the app", () => {
    expect(validateBackup(backup).transactions).toEqual([transaction]);
    expect(validateBackup(backup).recurring).toEqual([recurring]);
  });

  it("names the item and the problem", () => {
    const withTx = (over: object) => ({ ...backup, transactions: [transaction, { ...transaction, id: "t2", ...over }] });
    expect(() => validateBackup(withTx({ amount: -5 }))).toThrow("Transaction 2 has an invalid amount.");
    expect(() => validateBackup(withTx({ amount: 1e12 }))).toThrow("Transaction 2 has an invalid amount.");
    expect(() => validateBackup(withTx({ amount: "10" }))).toThrow("Transaction 2 has an invalid amount.");
    expect(() => validateBackup(withTx({ date: "2026-02-30" }))).toThrow("Transaction 2 has an invalid date.");
    expect(() => validateBackup(withTx({ type: "refund" }))).toThrow("Transaction 2 has an invalid type.");
    expect(() => validateBackup(withTx({ category: " \u200B " }))).toThrow("Transaction 2 has no category.");
    expect(() => validateBackup(withTx({ id: "t1" }))).toThrow("Transaction 2 has the same id as another transaction.");
    expect(() => validateBackup({ ...backup, recurring: [{ ...recurring, frequency: "yearly" }] })).toThrow(
      "Recurring item 1 has an invalid frequency.",
    );
    expect(() => validateBackup({ ...backup, wallets: [{ id: "w", name: "Bank", type: "bank" }] })).toThrow(
      "Wallet 1 has an invalid type.",
    );
  });

  it("cleans and caps text, rounds amounts, and drops unknown keys", () => {
    const state = validateBackup({
      ...backup,
      transactions: [{ ...transaction, amount: 10.456, description: `  <script>${"x".repeat(200)}`, extra: 1 }],
      wallets: [{ id: "cash", name: "Cash\u200B\u202E", type: "cash" }],
    });
    // 107 = 100 plus room for the " (auto)" that auto-added recurring entries append.
    expect(state.transactions[0]).toEqual({ ...transaction, amount: 10.46, description: `script${"x".repeat(101)}` });
    expect(state.wallets[0].name).toBe("Cash");
  });

  it("keeps an auto-added entry's (auto) suffix on a full-length description", () => {
    const description = `${"x".repeat(100)} (auto)`;
    const state = validateBackup({ ...backup, transactions: [{ ...transaction, description }] });
    expect(state.transactions[0].description).toBe(description);
  });

  it("allows wallets that no longer exist, and keeps end dates on or after the start", () => {
    const state = validateBackup({
      ...backup,
      transactions: [{ ...transaction, walletId: "gone" }],
      recurring: [{ ...recurring, endDate: "2026-09-01" }],
    });
    expect(state.transactions[0].walletId).toBe("gone");
    expect(state.recurring[0].endDate).toBe("2026-10-01");
  });
});
