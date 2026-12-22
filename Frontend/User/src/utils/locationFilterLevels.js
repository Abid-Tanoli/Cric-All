// The URL keys of the place filter (components/LocationFilters.jsx), from the
// widest level to the narrowest, and the reader that turns them into an API
// query. Kept apart so pages can read them even where tests replace
// LocationFilters with a stub.
export const LOCATION_FILTER_LEVELS = ["country", "province", "district", "city", "town"];

/**
 * Reads the shareable location filters from the URL. Empty values are omitted,
 * so an unfiltered page sends exactly the same request it used to.
 */
export function locationQueryFromSearchParams(searchParams) {
  const query = {};
  for (const level of LOCATION_FILTER_LEVELS) {
    const value = searchParams.get(level);
    if (value) query[level] = value;
  }
  return query;
}
