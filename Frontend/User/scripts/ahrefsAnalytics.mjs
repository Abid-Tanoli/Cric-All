// Ahrefs Web Analytics for the public site: one async script tag in the <head>
// of production builds only. It sets no cookies and collects no personal data
// (https://help.ahrefs.com/en/articles/10247870-about-ahrefs-web-analytics).
// Dev servers and test runs never load it.
//
// VITE_AHREFS_ANALYTICS_KEY overrides the site key; "off" (or an empty value)
// leaves the script out. The key is public: it is in every page that loads it.

export const AHREFS_SCRIPT_SRC = "https://analytics.ahrefs.com/analytics.js";
export const AHREFS_DEFAULT_KEY = "EJv+f0UjfPg4oTLBT8A0Jg";

/** The key to use, or "" when analytics is switched off. */
export function ahrefsAnalyticsKey(value) {
  if (value === undefined) return AHREFS_DEFAULT_KEY;
  const key = String(value).trim();
  return key && key.toLowerCase() !== "off" ? key : "";
}

export function ahrefsAnalytics(value) {
  const key = ahrefsAnalyticsKey(value);
  return {
    name: "ahrefs-analytics",
    apply: "build",
    transformIndexHtml() {
      if (!key) return [];
      return [
        {
          tag: "script",
          attrs: { src: AHREFS_SCRIPT_SRC, "data-key": key, async: true },
          injectTo: "head",
        },
      ];
    },
  };
}
