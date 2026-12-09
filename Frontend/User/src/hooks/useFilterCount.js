import { useSearchParams } from "react-router-dom";
import { LOCATION_FILTER_LEVELS } from "../utils/locationFilterLevels";

/**
 * How many filters are on: each URL key counts once, and the place levels
 * (country, province, district, city, town) count as one "Place" filter.
 * `extra` adds filters the page keeps in its own state.
 */
export default function useFilterCount(keys, extra = 0) {
  const [searchParams] = useSearchParams();
  let count = 0;
  let place = false;
  for (const key of keys) {
    if (!searchParams.get(key)) continue;
    if (LOCATION_FILTER_LEVELS.includes(key)) place = true;
    else count += 1;
  }
  return count + (place ? 1 : 0) + extra;
}

