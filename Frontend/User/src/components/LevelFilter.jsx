import React from "react";
import { useSearchParams } from "react-router-dom";
import OrgTypeFilter, { orgTypeFromSearchParams } from "./OrgTypeFilter";
import { isFeatureEnabled } from "../config/features";

// T8.1 / docs/product/10-LOCAL-BROWSE.md §3.2: Cricinfo's one chip row
// (Int'l, Domestic, Youth...) becomes CricAll's local levels. Same `?orgType=`
// URL value and API filter as OrgTypeFilter, so a shared link keeps working.
export const LEVELS = [
  { value: "", label: "All" },
  { value: "local_club", label: "Local clubs" },
  { value: "registered_club", label: "Registered clubs" },
  { value: "school", label: "Schools" },
  { value: "college", label: "Colleges" },
  { value: "university", label: "Universities" },
  { value: "company", label: "Companies" },
];

/** One side-scrolling row of 48px chips; exactly one is pressed. */
export function LevelChips({ ariaLabel = "Level", options }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const current = orgTypeFromSearchParams(searchParams);
  const levels = options ? [LEVELS[0], ...options.map(({ value, label }) => ({ value, label }))] : LEVELS;

  const pick = (value) => {
    const params = new URLSearchParams(searchParams);
    if (value) params.set("orgType", value);
    else params.delete("orgType");
    setSearchParams(params, { replace: true });
  };

  return (
    <div role="group" aria-label={ariaLabel} className="col-span-full -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0">
      {levels.map((level) => {
        const pressed = level.value === current;
        return (
          <button
            key={level.value || "all"}
            type="button"
            aria-pressed={pressed}
            onClick={() => pick(level.value)}
            className={`min-h-[48px] shrink-0 rounded-full border px-4 !text-base font-semibold ${
              pressed
                ? "border-transparent bg-[var(--ui-primary)] text-[var(--ui-on-primary)]"
                : "border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
            }`}
          >
            {level.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * The level filter for list pages: chips with the simple UI, the old
 * "Organization type" select without it (VITE_SIMPLE_UI=false).
 */
export default function LevelFilter({ ariaLabel, options }) {
  if (isFeatureEnabled("simpleUi")) return <LevelChips ariaLabel={ariaLabel || "Level"} options={options} />;
  return <OrgTypeFilter {...(ariaLabel ? { ariaLabel } : {})} {...(options ? { options } : {})} />;
}
