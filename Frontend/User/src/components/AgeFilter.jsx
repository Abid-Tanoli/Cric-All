import React from "react";
import { useSearchParams } from "react-router-dom";
import { FilterSelect } from "./FilterBar";
import { isFeatureEnabled } from "../config/features";
import { AGE_GROUPS, ageGroupFromSearchParams } from "../utils/ageGroups";

// T8.3: the age filter beside the level filter (values in utils/ageGroups.js).
// Brand refresh: one compact select in the page's FilterBar.

export function AgeSelect({ ariaLabel = "Age" }) {
  const [searchParams, setSearchParams] = useSearchParams();
  // A comma list from an old link shows as "All ages" until a choice is made.
  const current = ageGroupFromSearchParams(searchParams);
  const value = AGE_GROUPS.some((age) => age.value === current) ? current : "";

  const pick = (next) => {
    const params = new URLSearchParams(searchParams);
    if (next) params.set("ageGroup", next);
    else params.delete("ageGroup");
    setSearchParams(params, { replace: true });
  };

  return <FilterSelect label={ariaLabel} value={value} options={AGE_GROUPS} onChange={pick} />;
}

/** The age select with the simple UI; nothing without it (VITE_SIMPLE_UI=false). */
export default function AgeFilter(props) {
  if (!isFeatureEnabled("simpleUi")) return null;
  return <AgeSelect {...props} />;
}
