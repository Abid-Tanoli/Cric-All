import React, { useEffect, useState } from "react";

/**
 * Visible loading state with a safety message after 8 seconds, so a slow
 * public page never shows an endless spinner to a visitor or crawler.
 */
export default function LoadingWithTimeout({ label = "Loading...", className = "" }) {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), 8000);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div role="status" className={`flex flex-col items-center justify-center py-20 ${className}`}>
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-link border-t-transparent" aria-hidden="true" />
      <p className="mt-4 font-semibold text-muted-foreground">{label}</p>
      {slow && (
        <p className="mt-2 max-w-sm text-center text-muted-foreground">
          This is taking longer than expected. Please try again soon.
        </p>
      )}
    </div>
  );
}
