import { useEffect } from "react";
import { PAGE_META, canonicalUrl, isNoindexPath } from "../seo/pageMeta.js";

// The metadata lives in src/seo/pageMeta.js so the build can write the same
// titles into static HTML; these re-exports keep the old import path working.
export { PAGE_META, SITE_URL, canonicalUrl, isNoindexPath, metaKeyForPath } from "../seo/pageMeta.js";

export function setMetaAttribute(selector, attribute, selectorCreate, content) {
  let element = document.querySelector(selector);
  if (!element && selectorCreate) {
    element = document.createElement(selectorCreate.tag);
    element.setAttribute(selectorCreate.attribute, selectorCreate.value);
    document.head.appendChild(element);
  }
  if (element) element.setAttribute(attribute, content);
}

/**
 * Sets the canonical link for every public route (each page names itself, so
 * no page points at the home page) and `robots: noindex` with no canonical for
 * private routes (NOINDEX_ROUTES), the title and meta description for routes
 * in PAGE_META, and hides the static crawler fallback once the app mounts.
 * Pages that load their own data (club profiles) may set a more specific
 * canonical afterwards. `pathname` defaults to the current URL, read on every
 * render; RouteMeta in App.jsx re-renders on each navigation.
 */
export default function usePageMeta(key, pathname = window.location.pathname) {
  useEffect(() => {
    const fallback = document.getElementById("seo-fallback");
    if (fallback) {
      fallback.hidden = true;
      fallback.setAttribute("aria-hidden", "true");
    }

    if (isNoindexPath(pathname)) {
      setMetaAttribute('meta[name="robots"]', "content", { tag: "meta", attribute: "name", value: "robots" }, "noindex");
      document.querySelector('link[rel="canonical"]')?.remove();
    } else {
      document.querySelector('meta[name="robots"]')?.remove();
      setMetaAttribute(
        'link[rel="canonical"]',
        "href",
        { tag: "link", attribute: "rel", value: "canonical" },
        canonicalUrl(pathname),
      );
    }

    const meta = PAGE_META[key];
    if (!meta) return;

    document.title = meta.title;
    setMetaAttribute('meta[name="description"]', "content", null, meta.description);
  }, [key, pathname]);
}
