import { useEffect, useState } from "react";
import { api } from "../services/api";

// Brand refresh step 3.5: a red dot on the Matches tab while any match is in
// play. One tiny request (`limit=1`) when the app opens, once a minute while
// the tab is visible, and again when the person comes back to the tab.

/** The statuses Live.jsx counts as "in play". */
export const LIVE_STATUS_PARAM = "live,in_progress,innings-break,innings_break,super_over";
const POLL_MS = 60_000;

export function useHasLiveMatch(enabled = true) {
  const [live, setLive] = useState(false);

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;

    const check = async () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      try {
        const res = await api.get("/matches", { params: { status: LIVE_STATUS_PARAM, limit: 1 }, timeout: 8000 });
        const list = Array.isArray(res?.data) ? res.data : Array.isArray(res?.data?.matches) ? res.data.matches : [];
        if (!cancelled) setLive(list.length > 0);
      } catch {
        // Keep the last answer: a failed check must not flash the dot on or off.
      }
    };

    check();
    const timer = window.setInterval(check, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [enabled]);

  return live;
}
