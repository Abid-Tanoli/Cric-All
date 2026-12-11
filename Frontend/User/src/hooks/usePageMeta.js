import { useEffect } from "react";
import { PAGE_META, canonicalUrl, isNoindexPath } from "../seo/pageMeta.js";
import { clearPageMeta, entityPath, hasPageMeta, setSocialMeta } from "../seo/entityMeta.js";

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
 * private routes (NOINDEX_ROUTES), the title, meta description and share tags
 * for routes in PAGE_META, and hides the static crawler fallback once the app
 * mounts. A detail page (match, team, club, tournament, player) gets its own
 * texts from useEntityMeta afterwards; when the server HTML already carries
 * them for this exact page, they are kept as they are. `pathname` defaults to
 * the current URL; RouteMeta in App.jsx passes it on each navigation.
 */
export default function usePageMeta(key, pathname = window.location.pathname) {
  useEffect(() => {
    const fallback = document.getElementById("seo-fallback");
    if (fallback) {
      fallback.hidden = true;
      fallback.setAttribute("aria-hidden", "true");
    }

    const detail = entityPath(pathname);
    if (detail && hasPageMeta(detail)) return;
    // The JSON-LD of the page we came from must not describe this one.
    clearPageMeta();

    const indexable = !isNoindexPath(pathname);
    if (!indexable) {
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
    if (meta) {
      document.title = meta.title;
      setMetaAttribute('meta[name="description"]', "content", null, meta.description);
    }
    // Share tags follow the page in view (the share menu reads og:title).
    setSocialMeta({
      title: document.title,
      description: document.querySelector('meta[name="description"]')?.getAttribute("content") || "",
      url: indexable ? canonicalUrl(pathname) : null,
    });
  }, [key, pathname]);
}
