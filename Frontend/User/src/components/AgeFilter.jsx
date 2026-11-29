import React from "react";
import { useSearchParams } from "react-router-dom";
import { isFeatureEnabled } from "../config/features";

// T8.3 / docs/product/10-LOCAL-BROWSE.md §2: the age row that sits under the
// level chips on Matches. Same values as Match.ageGroup and Team.ageGroup, so
// `?ageGroup=U-15` is both the shareable URL and the /matches API filter.
export const AGE_GROUPS = [
  { value: "", label: "All ages" },
  { value: "U-19", label: "Under-19" },
  { value: "U-17", label: "Under-17" },
  { value: "U-15", label: "Under-15" },
  { value: "U-13", label: "Under-13" },
  { value: "U-10", label: "Under-10" },
  { value: "Open", label: "Open age" },
];

const VALUES = AGE_GROUPS.map((age) => age.value).filter(Boolean);

/** A validated ageGroup (one value or a comma list) from the URL, else "". */
export function ageGroupFromSearchParams(searchParams) {
  const raw = String(searchParams?.get?.("ageGroup") || "").trim();
  if (!raw || raw.toLowerCase() === "all") return "";
  const values = raw.split(",").map((value) => value.trim()).filter((value) => VALUES.includes(value));
  return [...new Set(values)].join(",");
}

/** One side-scrolling row of 48px chips; exactly one is pressed. */
export function AgeChips({ ariaLabel = "Age" }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const current = ageGroupFromSearchParams(searchParams);

  const pick = (value) => {
    const params = new URLSearchParams(searchParams);
    if (value) params.set("ageGroup", value);
    else params.delete("ageGroup");
    setSearchParams(params, { replace: true });
  };

  return (
    <div role="group" aria-label={ariaLabel} className="col-span-full -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
      {AGE_GROUPS.map((age) => {
        const pressed = age.value === current;
        return (
          <button
            key={age.value || "all"}
            type="button"
            aria-pressed={pressed}
            onClick={() => pick(age.value)}
            className={`min-h-[48px] shrink-0 rounded-full border px-4 !text-base font-semibold ${
              pressed
                ? "border-transparent bg-[var(--ui-primary)] text-[var(--ui-on-primary)]"
                : "border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
            }`}
          >
            {age.label}
          </button>
        );
      })}
    </div>
  );
}

/** Age chips with the simple UI; nothing without it (VITE_SIMPLE_UI=false). */
export default function AgeFilter(props) {
  if (!isFeatureEnabled("simpleUi")) return null;
  return <AgeChips {...props} />;
}
