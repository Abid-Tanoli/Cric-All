import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";

// T2.3 / 03-UI-UX.md §5: four big buttons stuck to the bottom of a phone
// screen. Everything else is under "More" in the header. Hidden from 1024px up,
// where the header lists every section.

const icon = (children) =>
  function NavIcon() {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {children}
      </svg>
    );
  };

const HomeIcon = icon(<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />);
const MatchesIcon = icon(
  <>
    <path d="M4 20.5 3.5 17 14 6.5l3.5 3.5L7 20.5z" />
    <path d="m16 5 3-3 3 3-3 3" />
    <circle cx="18" cy="18" r="2.5" />
  </>
);
const TrophyIcon = icon(
  <>
    <path d="M8 3h8v6a4 4 0 0 1-8 0z" />
    <path d="M8 5H5a3 3 0 0 0 3 5M16 5h3a3 3 0 0 1-3 5M12 13v4M8 21h8M9.5 17h5" />
  </>
);
const ClubIcon = icon(
  <>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20.5a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18.5 14.5a6.5 6.5 0 0 1 3 6" />
  </>
);

// The live scoring screens use the whole screen; a tab bar there invites a
// wrong tap in the middle of an over.
const SCORING = /^\/organization\/[^/]+\/matches\/[^/]+\/score(\/|$)/;

/** A field that brings up the phone keyboard (the bar would sit on top of it). */
export function opensKeyboard(el) {
  if (!el || typeof el !== "object") return false;
  if (el.isContentEditable || el.tagName === "TEXTAREA") return true;
  if (el.tagName !== "INPUT") return false;
  return /^(text|search|email|tel|url|number|password|date|time|datetime-local)?$/.test(el.type || "");
}

/** The four tabs. Signed out, "My club" is "Join". */
export function bottomNavTabs(user) {
  return [
    { id: "home", label: "Home", to: "/", Icon: HomeIcon, active: (path) => path === "/" },
    { id: "matches", label: "Matches", to: "/live", Icon: MatchesIcon, active: (path) => /^\/(live|match|matches|summary)(\/|$)/.test(path) },
    { id: "tournaments", label: "Tournaments", to: "/tournaments", Icon: TrophyIcon, active: (path) => /^\/(tournaments|series)(\/|$)/.test(path) },
    user
      ? { id: "club", label: "My club", to: "/organization", Icon: ClubIcon, active: (path) => /^\/organization(\/|$)/.test(path) }
      : { id: "club", label: "Join", to: "/register", Icon: ClubIcon, active: (path) => path === "/register" || path === "/login" },
  ];
}

export default function BottomNav({ user }) {
  const { pathname } = useLocation();
  const [typing, setTyping] = useState(false);
  const shown = !SCORING.test(pathname);

  // Pages, the install banner and the update toast keep clear of the bar
  // through --cric-bottom-nav (index.css), which this class switches on.
  useEffect(() => {
    if (!shown) return undefined;
    const root = document.documentElement;
    root.classList.add("has-bottom-nav");
    return () => root.classList.remove("has-bottom-nav");
  }, [shown]);

  useEffect(() => {
    const onFocusIn = (event) => setTyping(opensKeyboard(event.target));
    const onFocusOut = (event) => setTyping(opensKeyboard(event.relatedTarget));
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  // While the keyboard is up the bar steps aside; the page keeps its padding,
  // so nothing jumps under the user's finger.
  if (!shown || typing) return null;

  return (
    <nav aria-label="Main" className="bottom-nav fixed inset-x-0 bottom-0 z-40 border-t border-[var(--ui-divider)] bg-[var(--ui-surface)] lg:hidden">
      <ul className="mx-auto grid max-w-xl grid-cols-4">
        {bottomNavTabs(user).map(({ id, label, to, Icon, active }) => {
          const current = active(pathname);
          return (
            <li key={id}>
              <Link
                to={to}
                aria-current={current ? "page" : undefined}
                className={`flex min-h-[64px] flex-col items-center justify-center gap-0.5 px-0.5 text-[13px] tracking-tight ${
                  current ? "font-bold text-[var(--ui-primary)]" : "font-semibold text-[var(--ui-text-muted)]"
                }`}
              >
                <span aria-hidden="true" className={`mb-0.5 h-1 w-8 rounded-full ${current ? "bg-[var(--ui-primary)]" : "bg-transparent"}`} />
                <Icon />
                <span className="max-w-full truncate leading-tight">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
