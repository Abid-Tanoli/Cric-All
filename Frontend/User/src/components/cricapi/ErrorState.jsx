import React from "react";

export default function ErrorState({ title = "Cricket API unavailable", message, onRetry }) {
  const friendlyMessage =
    message?.includes("provider is not configured") || message?.includes("key missing")
      ? "Live cricket data is not configured on the server yet. Set CRICKET_API_KEY (or RAPIDAPI_KEY) in the backend environment - it is fetched server-side, never from the browser."
      : message || "The free cricket API may be rate limited right now. Cached or local CricAll data will still be used where available.";

  return (
    <div className="rounded-2xl border border-warning/40 bg-warning-soft p-6 text-center">
      <h3 className="text-base font-black text-warning">{title}</h3>
      <p className="mx-auto mt-2 max-w-2xl text-sm font-semibold text-warning">{friendlyMessage}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 min-h-[44px] rounded-xl border border-border bg-card px-5 py-2 text-sm font-bold text-foreground hover:bg-accent"
        >
          Retry
        </button>
      )}
    </div>
  );
}
