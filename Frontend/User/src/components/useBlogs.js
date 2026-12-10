import { useEffect, useState } from "react";
import { api } from "../services/api";

/**
 * Stories for one category (and optionally one match or series), at most 8.
 * `failed` is true when the request failed; `slow` turns true after 8 seconds
 * of waiting. Home uses this to leave its Stories section out when there is
 * nothing to show (D3: a failed or empty optional section is hidden).
 */
export default function useBlogs(category, relatedId) {
  const [state, setState] = useState({ key: "", blogs: [], failed: false });
  const [slowKey, setSlowKey] = useState("");
  const key = `${category}|${relatedId || ""}`;

  useEffect(() => {
    const timer = window.setTimeout(() => setSlowKey(key), 8000);
    return () => window.clearTimeout(timer);
  }, [key]);

  useEffect(() => {
    let active = true;
    const params = { category, limit: 8 };
    if (relatedId) params.relatedId = relatedId;
    api
      .get("/blogs", { params, timeout: 6000 })
      .then((res) => {
        const data = Array.isArray(res.data) ? res.data : res.data?.blogs || [];
        if (active) setState({ key, blogs: Array.isArray(data) ? data : [], failed: false });
      })
      .catch(() => {
        if (active) setState({ key, blogs: [], failed: true });
      });
    return () => {
      active = false;
    };
  }, [key, category, relatedId]);

  const loaded = state.key === key;
  return {
    blogs: loaded ? state.blogs : [],
    loading: !loaded,
    failed: loaded && state.failed,
    slow: slowKey === key,
  };
}
