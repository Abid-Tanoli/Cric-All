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

/**
 * The age filter a list page should send to the API. Empty while the simple UI
 * is off: the age chips are not shown then, so a stray `?ageGroup=` in an old
 * link must not filter the page invisibly.
 */
export function activeAgeGroup(searchParams) {
  return isFeatureEnabled("simpleUi") ? ageGroupFromSearchParams(searchParams) : "";
}
