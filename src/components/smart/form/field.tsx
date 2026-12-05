"use client";

import { useState, type ReactNode } from "react";

import { Input } from "@/components/ui/input";
import { AMOUNT_HINT, typingAmount } from "@/lib/amount";

interface FieldProps {
  id: string;
  label: string;
  optional?: boolean;
  children: ReactNode;
}

/** A label linked to its control, stacked above it. */
export function Field({ id, label, optional, children }: FieldProps) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium text-muted-foreground">
        {label} {optional && <span className="text-muted-foreground/50">(optional)</span>}
      </label>
      {children}
    </div>
  );
}

interface AmountInputProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  /** The value can't be saved: once the field is left, it's marked and the allowed range shows. */
  invalid?: boolean;
}

/**
 * Peso amount with the decimal keypad on phones. A text field, so stray
 * characters (letters, signs, "e", extra dots) are dropped as you type.
 */
export function AmountInput({ id, value, onChange, invalid }: AmountInputProps) {
  const [touched, setTouched] = useState(false);
  const showHint = !!invalid && touched;
  return (
    <>
      <Input
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        placeholder="0.00"
        value={value}
        onChange={(e) => onChange(typingAmount(e.target.value))}
        onBlur={() => setTouched(true)}
        aria-invalid={showHint || undefined}
        aria-describedby={showHint ? `${id}-hint` : undefined}
        required
        className="font-mono"
      />
      {showHint && (
        <p id={`${id}-hint`} className="text-xs text-destructive">
          {AMOUNT_HINT}
        </p>
      )}
    </>
  );
}
