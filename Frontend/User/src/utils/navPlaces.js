// The places of the one navigation model (docs/brand/03-PLAN.md step 3):
// BottomNav on phones, NavRail on tablets, the Header links on desktop. Kept
// out of the bar components so they can share them and export only components.

// The live scoring screens use the whole screen; a tab bar there invites a
// wrong tap in the middle of an over.
export const SCORING = /^\/organization\/[^/]+\/matches\/[^/]+\/score(\/|$)/;

/** A field that brings up the phone keyboard (the bar would sit on top of it). */
export function opensKeyboard(el) {
  if (!el || typeof el !== "object") return false;
  if (el.isContentEditable || el.tagName === "TEXTAREA") return true;
  if (el.tagName !== "INPUT") return false;
  return /^(text|search|email|tel|url|number|password|date|time|datetime-local)?$/.test(el.type || "");
}

/** The four places. Signed out, "My club" is "Join". "More" is a fifth button, not a place. */
export function bottomNavTabs(user) {
  return [
    { id: "home", label: "Home", to: "/", icon: "house", active: (path) => path === "/" },
    { id: "matches", label: "Matches", to: "/live", icon: "ball", active: (path) => /^\/(live|match|matches|summary)(\/|$)/.test(path) },
    { id: "tournaments", label: "Tournaments", to: "/tournaments", icon: "trophy", active: (path) => /^\/(tournaments|series)(\/|$)/.test(path) },
    user
      ? { id: "club", label: "My club", to: "/organization", icon: "users", active: (path) => /^\/organization(\/|$)/.test(path) }
      : { id: "club", label: "Join", to: "/register", icon: "userPlus", active: (path) => path === "/register" || path === "/login" },
  ];
}
