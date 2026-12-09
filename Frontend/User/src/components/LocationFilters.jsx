import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import LocationSelect from "../../../Shared/components/LocationSelect.jsx";
import { Icon } from "@shared/ui/icons";
import { Button, Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, cn } from "@shared/ui/shadcn";

import { LOCATION_FILTER_LEVELS } from "../utils/locationFilterLevels";

export { LOCATION_FILTER_LEVELS };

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

/** True when the URL carries at least one location filter. */
export function hasLocationFilter(searchParams) {
  return LOCATION_FILTER_LEVELS.some((level) => Boolean(searchParams.get(level)));
}

/** The most specific place name among the labels LocationSelect reports. */
function placeName(labels) {
  if (!labels) return "";
  for (const level of [...LOCATION_FILTER_LEVELS].reverse()) if (labels[level]) return labels[level];
  return "";
}

/**
 * The place filter in a page's FilterBar: one compact button that shows the
 * chosen place, opening a dialog (a bottom sheet on phones) with the place
 * picker. Every change applies at once and lives in the URL.
 */
export default function LocationFilters({ label = "Place" }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [open, setOpen] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const [name, setName] = useState("");

  const refs = {};
  for (const level of LOCATION_FILTER_LEVELS) refs[`${level}Id`] = searchParams.get(level);

  const apply = (nextRefs, nextLabels) => {
    const params = new URLSearchParams(searchParams);
    for (const level of LOCATION_FILTER_LEVELS) {
      const id = nextRefs[`${level}Id`];
      if (id) params.set(level, id);
      else params.delete(level);
    }
    setSearchParams(params, { replace: true });
    setName(placeName(nextLabels));
  };

  const clear = () => {
    const params = new URLSearchParams(searchParams);
    for (const level of LOCATION_FILTER_LEVELS) params.delete(level);
    setSearchParams(params, { replace: true });
    setName("");
    // Remount so the control's internal search text is empty too. Filters never
    // force a default country: "all countries" is the unfiltered state.
    setResetKey((key) => key + 1);
  };

  const active = hasLocationFilter(searchParams);
  const shown = active ? name || "Chosen place" : "Anywhere";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={`${label}: ${shown}`}
        className={cn(
          "inline-flex min-h-11 max-w-full items-center gap-2 rounded-lg border py-2 pl-3.5 pr-3 font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          active ? "border-link bg-link/10 text-link" : "border-input bg-card text-foreground hover:bg-accent",
        )}
      >
        <Icon name="pin" className={active ? "" : "text-muted-foreground"} />
        <span className="flex-1 truncate text-left">{active ? shown : label}</span>
        <Icon name="chevronDown" className="text-muted-foreground" />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>Filter by place</DialogTitle>
          </DialogHeader>
          <LocationSelect
            key={resetKey}
            compact
            showLabels={false}
            defaultCountry=""
            value={refs}
            onChange={apply}
            levels={LOCATION_FILTER_LEVELS}
          />
          <DialogFooter className="gap-3">
            {active ? (
              <Button variant="outline" size="lg" onClick={clear}>
                Clear place
              </Button>
            ) : null}
            <Button size="lg" onClick={() => setOpen(false)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
