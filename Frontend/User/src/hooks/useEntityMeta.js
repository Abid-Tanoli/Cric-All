import { useEffect } from "react";
import { api } from "../services/api";
import { applyPageMeta, entityPath, hasPageMeta } from "../seo/entityMeta.js";

/**
 * The title, description, share tags and JSON-LD of a public detail page
 * (match, team, club, tournament, player), from GET /api/seo/meta: the same
 * values the server writes into the HTML of a fresh visit. Runs after
 * usePageMeta, which has already set the route's generic texts, so a slow or
 * failed request leaves those in place. A hidden record has no meta (null), and
 * the generic texts stay too.
 */
export default function useEntityMeta(pathname) {
  useEffect(() => {
    const path = entityPath(pathname);
    // Not a detail page, or the server HTML already describes it.
    if (!path || hasPageMeta(path)) return undefined;

    let current = true;
    api
      .get("/seo/meta", { params: { path } })
      .then(({ data }) => {
        if (current && data?.meta?.path === path) applyPageMeta(data.meta);
      })
      .catch(() => {
        // Optional polish: the page works the same without it.
      });
    return () => {
      current = false;
    };
  }, [pathname]);
}
