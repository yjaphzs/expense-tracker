import { MAX_WALLET_NAME } from "@/config/limits";
import { cleanText } from "@/lib/sanitize";
import type { Wallet } from "@/types/transaction";

const key = (name: string) => cleanText(name, MAX_WALLET_NAME).toLowerCase();

/**
 * Why a wallet name can't be used (empty once cleaned, or another wallet has
 * it, ignoring case), or null if it's fine. A wallet may always keep its own name.
 */
export function validateWalletName(name: string, wallets: Wallet[], editing?: Wallet | null): string | null {
  const wanted = key(name);
  if (!wanted) return "Enter a name.";
  if (editing && key(editing.name) === wanted) return null;
  const taken = wallets.some((wallet) => wallet.id !== editing?.id && key(wallet.name) === wanted);
  return taken ? "You already have a wallet with this name." : null;
}
