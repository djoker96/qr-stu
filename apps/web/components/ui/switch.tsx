"use client";

import { useId } from "react";
import { useOptionalLocale } from "@/lib/intl-client";
import { dashboardText } from "@/lib/dashboard-copy";

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  description?: string;
  id?: string;
}

export function Switch({ checked, onChange, label, description, id }: SwitchProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const locale = useOptionalLocale();
  const tx = (value: string) => dashboardText(locale, value);
  const translatedLabel = label ? tx(label) : undefined;
  const translatedDescription = description ? tx(description) : undefined;
  return (
    <div className="flex items-start gap-3">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={translatedLabel}
        id={controlId}
        onClick={() => onChange(!checked)}
        className={[
          // Keep the small track; extend its hit area without moving the label.
          "relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent before:absolute before:inset-x-0 before:-inset-y-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          checked ? "bg-primary" : "bg-input",
        ].join(" ")}
      >
        <span
          className={[
            "pointer-events-none block h-4 w-4 rounded-full bg-background shadow-lg ring-0 transition-transform",
            checked ? "translate-x-4" : "translate-x-0",
          ].join(" ")}
        />
      </button>
      {(translatedLabel || translatedDescription) && (
        <div className="flex flex-col gap-0.5">
          {translatedLabel && (
            <label htmlFor={controlId} className="text-sm font-medium cursor-pointer">
              {translatedLabel}
            </label>
          )}
          {translatedDescription && (
            <span className="text-xs text-muted-foreground">{translatedDescription}</span>
          )}
        </div>
      )}
    </div>
  );
}
