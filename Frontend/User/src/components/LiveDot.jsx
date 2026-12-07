import React from "react";

// Brand refresh step 3.5: the red dot on the Matches place while a match is
// in play. It does not blink: motion only answers a tap (design skill). The
// words ", live now" go to screen readers; the dot itself is decorative.

/** The dot. Place it inside a `relative` parent; `className` positions it. */
export default function LiveDot({ className = "" }) {
  return (
    <span
      aria-hidden="true"
      data-testid="live-dot"
      className={`pointer-events-none absolute size-2.5 rounded-full bg-live ring-2 ring-card ${className}`}
    />
  );
}

/** Screen-reader words that go with the dot, inside the link's label. */
export function LiveNowText() {
  return <span className="sr-only">, live now</span>;
}
