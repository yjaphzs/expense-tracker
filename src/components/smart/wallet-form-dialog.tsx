"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import { BanknoteIcon, WalletIcon } from "lucide-react";

import {
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/components/shared/responsive-dialog";
import { FormDialogActions } from "@/components/shared/form-dialog-actions";
import { Field } from "@/components/smart/form/field";
import { TypeToggle } from "@/components/smart/form/type-toggle";
import { Input } from "@/components/ui/input";
import { MAX_WALLET_NAME } from "@/config/limits";
import { useTracker } from "@/context/tracker-context";
import { cleanText, typingText } from "@/lib/sanitize";
import { validateWalletName } from "@/lib/wallets";
import type { WalletType } from "@/types/transaction";

/** Add a wallet, or change one's name and type. Names are unique, ignoring case. */
export default function WalletFormDialog() {
  const { data, dialogs, actions } = useTracker();
  const { open, editing } = dialogs.walletForm;
  const id = useId();
  const [name, setName] = useState("");
  const [type, setType] = useState<WalletType>("e-wallet-card");
  const [touched, setTouched] = useState(false);
  const error = validateWalletName(name, data.wallets, editing);
  // A taken name shows as you type; "Enter a name." waits until the field is left.
  const shownError = touched || name.trim() ? error : null;

  useEffect(() => {
    if (!open) return;
    setName(editing?.name ?? "");
    setType(editing?.type ?? "e-wallet-card");
    setTouched(false);
  }, [open, editing]);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (error) return;
    const clean = cleanText(name, MAX_WALLET_NAME);
    if (editing) actions.editWallet(editing.id, { name: clean, type });
    else actions.addWallet(clean, type);
    dialogs.setWalletFormOpen(false);
  };

  return (
    <ResponsiveDialog open={open} onOpenChange={dialogs.setWalletFormOpen}>
      <ResponsiveDialogContent>
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle>{editing ? "Edit Wallet" : "Add Wallet"}</ResponsiveDialogTitle>
          <ResponsiveDialogDescription>
            {editing ? "Rename this wallet or change its type." : "Create a new wallet to track a separate balance."}
          </ResponsiveDialogDescription>
        </ResponsiveDialogHeader>
        <ResponsiveDialogBody>
          <form id={id} onSubmit={onSubmit} className="flex flex-col gap-4">
            <TypeToggle
              label="Type"
              value={type}
              onChange={setType}
              options={[
                { value: "cash", label: <><BanknoteIcon className="size-4" />Cash</> },
                { value: "e-wallet-card", label: <><WalletIcon className="size-4" />E-Wallet / Card</> },
              ]}
            />
            <Field id={`${id}-name`} label="Name">
              <Input
                id={`${id}-name`}
                placeholder={type === "cash" ? "e.g. Petty Cash" : "e.g. GCash, Maya, BDO Credit Card"}
                value={name}
                onChange={(e) => setName(typingText(e.target.value, MAX_WALLET_NAME))}
                onBlur={() => setTouched(true)}
                maxLength={MAX_WALLET_NAME}
                aria-invalid={!!shownError}
                aria-describedby={`${id}-error`}
                required
              />
              <p id={`${id}-error`} className="min-h-4 text-xs text-destructive">
                {shownError}
              </p>
            </Field>
          </form>
        </ResponsiveDialogBody>
        <FormDialogActions formId={id} submitLabel={editing ? "Save Changes" : "Add"} disabled={!!error} />
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
