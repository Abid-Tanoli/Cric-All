import { useEffect, useState } from "react";
import { api } from "../../../services/api";

/** Small helper shared by the three media tabs: load-on-mount + three states. */
export function useMediaList(url, key) {
  const [state, setState] = useState({ loading: true, error: null, items: [] });
  useEffect(() => {
    let cancelled = false;
    setState((prev) => ({ ...prev, loading: true, error: null }));
    api
      .get(url, { timeout: 10000 })
      .then((res) => {
        if (!cancelled) setState({ loading: false, error: null, items: res.data?.[key] || [] });
      })
      .catch((error) => {
        if (!cancelled) setState({ loading: false, error: error?.message || "Failed to load", items: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [url, key]);
  return state;
}
