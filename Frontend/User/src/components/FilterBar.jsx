import React from "react";
import { useSearchParams } from "react-router-dom";
import { Icon } from "@shared/ui/icons";
import { cn } from "@shared/ui/shadcn";

// Brand refresh: list pages filter through one slim row of controls instead of
// stacks of pill chips. Each control is a native <select> (the phone opens its
// own familiar picker), shows its current value, and turns Boundary Blue when
// it is filtering, so "what is on" is visible at a glance. D1: controls are
// rounded-lg like every other control (pills are for badges only), and on a
// phone the row moves into the "Filters" sheet (ResponsiveFilters).

const CHEVRON =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2364708a' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")";

/**
 * @param {{ label: string, value: string, options: {value: string, label: string}[], onChange: (v: string) => void, className?: string }} props
 * The first option is the "everything" value ("" = not filtering).
 */
export function FilterSelect({ label, value, options, onChange, className }) {
  const active = Boolean(value);
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      data-slot="native-select"
      data-active={active || undefined}
      className={cn(
        "min-h-11 cursor-pointer appearance-none rounded-lg border bg-no-repeat py-2 pl-3.5 pr-10 font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        active ? "border-link bg-link/10 text-link" : "border-input bg-card text-foreground hover:bg-accent",
        className,
      )}
      style={{ backgroundImage: CHEVRON, backgroundPosition: "right 0.75rem center", backgroundSize: "1.1rem" }}
    >
      {options.map((option) => (
        <option key={option.value || "all"} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

/**
 * "Clear filters": shown while one of `keys` is in the URL, or while the page
 * says one of its own filters is on (`active`); `onClear` resets those.
 */
export function ClearFilters({ keys, active = false, onClear }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlActive = keys.some((key) => searchParams.get(key));
  if (!urlActive && !active) return null;
  const clear = () => {
    if (urlActive) {
      const params = new URLSearchParams(searchParams);
      for (const key of keys) params.delete(key);
      setSearchParams(params, { replace: true });
    }
    onClear?.();
  };
  return (
    <button
      type="button"
      onClick={clear}
      className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-3 font-semibold text-link underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Icon name="close" />
      Clear filters
    </button>
  );
}

/** The row itself: wraps on small screens, never scrolls sideways. */
export default function FilterBar({ label = "Filters", className, children }) {
  return (
    <div role="group" aria-label={label} className={cn("flex flex-wrap items-center gap-2", className)}>
      {children}
    </div>
  );
}
