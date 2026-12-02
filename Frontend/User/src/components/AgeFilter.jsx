import React from "react";
import { useSearchParams } from "react-router-dom";
import { isFeatureEnabled } from "../config/features";
import { AGE_GROUPS, ageGroupFromSearchParams } from "../utils/ageGroups";

// T8.3: the age row under the level filter on Matches (values in utils/ageGroups.js).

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
    <div role="group" aria-label={ariaLabel} className="col-span-full -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0">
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
