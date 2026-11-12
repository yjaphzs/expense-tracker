import { describe, expect, it } from "vitest";

import type { Wallet } from "@/types/transaction";
import { validateWalletName } from "./wallets";

const wallets: Wallet[] = [
  { id: "cash", name: "Cash", type: "cash" },
  { id: "w2", name: "GCash", type: "e-wallet-card" },
];

describe("validateWalletName", () => {
  it("needs a name once cleaned", () => {
    expect(validateWalletName("  \u200B ", wallets)).toMatch(/Enter/);
  });

  it("rejects a name another wallet has, ignoring case and spaces", () => {
    expect(validateWalletName(" gcash ", wallets)).toMatch(/already/);
    expect(validateWalletName("Cash", wallets, wallets[1])).toMatch(/already/);
  });

  it("accepts a new name, or a wallet keeping its own", () => {
    expect(validateWalletName("Maya", wallets)).toBeNull();
    expect(validateWalletName("GCASH", wallets, wallets[1])).toBeNull();
  });
});
