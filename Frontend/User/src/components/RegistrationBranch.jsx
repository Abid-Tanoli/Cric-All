import React from "react";
import { REGISTRATION_BRANCHES } from "../../../Shared/orgTypes.js";
import { Icon } from "@shared/ui/icons";

/**
 * The single first-choice screen for every create/register entry point. Cards
 * are large and tap-friendly on a phone; the Urdu line is secondary but always
 * present, so a bilingual user can choose without switching language.
 */
export default function RegistrationBranch({ onSelect, selectedKey = "", compact = false }) {
  return (
    <section aria-label="Choose what you are registering" className={compact ? "" : "rounded-xl border border-border bg-card p-4"}>
      <p className="font-semibold text-foreground">
        Choose what you are registering
      </p>
      <p className="mt-1 text-sm text-muted-foreground" lang="ur" dir="rtl">
        آپ کیا رجسٹر کر رہے ہیں؟
      </p>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {REGISTRATION_BRANCHES.map((branch) => {
          const selected = selectedKey === branch.key;
          return (
            <button
              key={branch.key}
              type="button"
              onClick={() => onSelect(branch)}
              aria-pressed={selected}
              className={`flex min-h-[112px] flex-col items-start justify-between gap-2 rounded-xl border p-4 text-left text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-[132px] ${
                selected
                  ? "border-link bg-link/10"
                  : "border-border bg-background hover:border-link/50 hover:bg-accent"
              }`}
            >
              <span className="text-2xl text-link" aria-hidden="true"><Icon name={branch.icon} /></span>
              <span className="min-w-0">
                <span className="block font-semibold leading-tight">{branch.label}</span>
                <span className="mt-1 block text-sm text-muted-foreground" lang="ur" dir="rtl">
                  {branch.labelUr}
                </span>
                <span className="mt-1 hidden text-sm leading-snug text-muted-foreground sm:block">
                  {branch.description}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
