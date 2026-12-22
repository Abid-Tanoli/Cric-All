import { useEffect, useState } from "react";
import { api } from "../../../services/api";

/**
 * Small helper shared by the three media tabs: load-on-mount + three states.
 * `loading` holds while the last answer is for another address; the last list
 * stays in `items` meanwhile.
 */
export function useMediaList(url, key) {
  const [loaded, setLoaded] = useState({ request: null, error: null, items: [] });
  useEffect(() => {
    let cancelled = false;
    const request = `${url}#${key}`;
    api
      .get(url, { timeout: 10000 })
      .then((res) => {
        if (!cancelled) setLoaded({ request, error: null, items: res.data?.[key] || [] });
      })
      .catch((error) => {
        if (!cancelled) setLoaded({ request, error: error?.message || "Failed to load", items: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [url, key]);
  const loading = loaded.request !== `${url}#${key}`;
  return { loading, error: loading ? null : loaded.error, items: loaded.items };
}
