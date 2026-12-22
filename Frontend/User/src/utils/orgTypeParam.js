import { ORG_TYPE_VALUES } from "../../../Shared/orgTypes.js";

// The `?orgType=` filter that OrgTypeFilter and LevelFilter write and the list
// pages send to the API. "all" or nothing means no filter.
const ALL = "all";

/** Read a validated orgType (single value or comma list) from the URL. */
export function orgTypeFromSearchParams(searchParams) {
  const raw = String(searchParams?.get?.("orgType") || "").trim();
  if (!raw || raw.toLowerCase() === ALL) return "";
  const values = raw.split(",").map((value) => value.trim()).filter((value) => ORG_TYPE_VALUES.includes(value));
  return [...new Set(values)].join(",");
}
