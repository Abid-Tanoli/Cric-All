import React, { useEffect, useState } from "react";

export default function Loader({ label = "Loading cricket data..." }) {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), 8000);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div role="status" className="flex flex-col items-center justify-center rounded-xl border border-border bg-card p-10 text-center">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-link border-t-transparent" />
      <p className="mt-4 font-semibold text-muted-foreground">{label}</p>
      {slow && (
        <p className="mt-2 max-w-sm text-muted-foreground">
          This is taking longer than expected. Please try again soon.
        </p>
      )}
    </div>
  );
}
