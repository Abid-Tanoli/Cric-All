// Navigation feature flags (Task 3).
//
// Several nav entries are backed by third-party integrations that are not being
// worked on right now (the RapidAPI/Cricbuzz international feed, the YouTube
// Data API highlights feed and the RSS cricket-news feed). They are removed from
// the visible nav by default but the routes stay in place, so bringing one back
// is a one-line environment change rather than a code change:
//
//   VITE_SHOW_INTERNATIONAL=true
//   VITE_SHOW_HIGHLIGHTS=true
//   VITE_SHOW_CRICKET_NEWS=true
//
// Anything absent or any value other than the literal string "true" reads as
// disabled, so the default (no env set) hides every external-only section while
// the platform-owned pages (Videos, News) stay visible.

// Platform-owned sections default to VISIBLE (fallback true) so nothing changes
// unless the owner explicitly hides a section for a tournament, e.g.
//
//   VITE_SHOW_VIDEOS=false
//   VITE_SHOW_RANKINGS=false
//   VITE_SHOW_COMPARISON=false
//   VITE_SHOW_BLOGS=false
function readFlag(value, fallback = false) {
  if (value === undefined || value === null || value === "") return fallback;
  return String(value).trim().toLowerCase() === "true";
}

export function featureFlags() {
  return {
    international: readFlag(import.meta.env.VITE_SHOW_INTERNATIONAL),
    highlights: readFlag(import.meta.env.VITE_SHOW_HIGHLIGHTS),
    cricketNews: readFlag(import.meta.env.VITE_SHOW_CRICKET_NEWS),
    // Terminal A (Task 8): hide-able platform sections. Fallback true keeps the
    // current (visible) behaviour; set the env var to "false" to hide.
    videos: readFlag(import.meta.env.VITE_SHOW_VIDEOS, true),
    rankings: readFlag(import.meta.env.VITE_SHOW_RANKINGS, true),
    comparison: readFlag(import.meta.env.VITE_SHOW_COMPARISON, true),
    blogs: readFlag(import.meta.env.VITE_SHOW_BLOGS, true),
    // "Verify your email/phone" requirement. Mirrors the backend
    // REQUIRE_VERIFIED_ACCOUNT flag: ON by default, set the literal "false"
    // (before building the bundle) to hide the verification banner/warning
    // while the platform has no real SMTP/SMS delivery configured.
    requireVerifiedAccount: readFlag(import.meta.env.VITE_REQUIRE_VERIFIED_ACCOUNT, true),
    // T2.3/T2.4 (03-UI-UX.md §5): the simple, phone-first navigation. ON by
    // default; VITE_SIMPLE_UI=false brings back the previous menu, Matches page
    // and club dashboard. Home has had only the new layout since Dec 2026.
    simpleUi: readFlag(import.meta.env.VITE_SIMPLE_UI, true),
    // Brief 4 (T3.3): the one-tap scoring screen. OFF by default; set
    // VITE_SIMPLE_SCORER=true before the build to show it. With it off, the
    // scoring screen is exactly the previous pad.
    simpleScorer: readFlag(import.meta.env.VITE_SIMPLE_SCORER),
  };
}

export function isFeatureEnabled(name) {
  return Boolean(featureFlags()[name]);
}

export default { featureFlags, isFeatureEnabled };
