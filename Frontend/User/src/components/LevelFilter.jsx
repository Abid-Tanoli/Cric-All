import React from "react";
import { useSearchParams } from "react-router-dom";
import OrgTypeFilter, { orgTypeFromSearchParams } from "./OrgTypeFilter";
import { FilterSelect } from "./FilterBar";
import { isFeatureEnabled } from "../config/features";

// T8.1 / docs/product/10-LOCAL-BROWSE.md §3.2: CricAll's local levels. Same
// `?orgType=` URL value and API filter as OrgTypeFilter, so a shared link keeps
// working. Brand refresh: one compact select in the page's FilterBar instead of
// a block of pill chips.
export const LEVELS = [
  { value: "", label: "All" },
  { value: "local_club", label: "Local clubs" },
  { value: "registered_club", label: "Registered clubs" },
  { value: "school", label: "Schools" },
  { value: "college", label: "Colleges" },
  { value: "university", label: "Universities" },
  { value: "company", label: "Companies" },
];

/** The level select: "All levels" first, then the page's own options or LEVELS. */
export function LevelSelect({ ariaLabel = "Level", options }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const current = orgTypeFromSearchParams(searchParams);
  const choices = [
    { value: "", label: "All levels" },
    ...(options ? options.map(({ value, label }) => ({ value, label })) : LEVELS.slice(1)),
  ];

  const pick = (value) => {
    const params = new URLSearchParams(searchParams);
    if (value) params.set("orgType", value);
    else params.delete("orgType");
    setSearchParams(params, { replace: true });
  };

  return <FilterSelect label={ariaLabel} value={current} options={choices} onChange={pick} />;
}

/**
 * The level filter for list pages: the compact select with the simple UI, the
 * old "Organization type" select without it (VITE_SIMPLE_UI=false).
 */
export default function LevelFilter({ ariaLabel, options }) {
  if (isFeatureEnabled("simpleUi")) return <LevelSelect ariaLabel={ariaLabel || "Level"} options={options} />;
  return <OrgTypeFilter {...(ariaLabel ? { ariaLabel } : {})} {...(options ? { options } : {})} />;
}
