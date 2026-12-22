import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Icon } from "@shared/ui/icons";
import LiveDot, { LiveNowText } from "./LiveDot";
import { SCORING, bottomNavTabs, opensKeyboard } from "../utils/navPlaces";

// Brand refresh, plan step 3 (docs/brand/03-PLAN.md): one navigation model on
// every screen size, the same five places everywhere. Phones (< 640px) get
// this bottom bar; tablets get NavRail; desktops get the links in Header.

// "Tournaments" is the longest label (about 82px at 14px); the columns give it
// room and keep "More" narrow, so every label stays 14px at 360px wide.
const COLUMNS = "grid-cols-[1fr_1fr_1.35fr_1fr_0.8fr]";

export default function BottomNav({ user, onOpenMore, moreOpen = false, liveNow = false }) {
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

  const item = (current) =>
    `flex min-h-[64px] w-full flex-col items-center justify-center gap-1 px-0.5 !text-sm leading-tight outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${
      current ? "font-bold text-foreground" : "font-semibold text-muted-foreground"
    }`;
  // The active place: a Tape Yellow pill behind the icon (a fill, never text).
  const pill = (current) =>
    `relative flex h-8 w-14 items-center justify-center rounded-full text-[1.375rem] ${current ? "bg-primary text-primary-foreground" : ""}`;

  return (
    <nav aria-label="Main" className="bottom-nav fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card sm:hidden">
      <ul className={`mx-auto grid max-w-xl ${COLUMNS}`}>
        {bottomNavTabs(user).map(({ id, label, to, icon, active }) => {
          const current = active(pathname);
          const live = liveNow && id === "matches";
          return (
            <li key={id} className="min-w-0">
              <Link to={to} aria-current={current ? "page" : undefined} className={item(current)}>
                <span aria-hidden="true" className={pill(current)}>
                  <Icon name={icon} />
                  {live && <LiveDot className="right-3 top-0.5" />}
                </span>
                <span className="max-w-full truncate">
                  {label}
                  {live && <LiveNowText />}
                </span>
              </Link>
            </li>
          );
        })}
        <li className="min-w-0">
          <button
            type="button"
            onClick={onOpenMore}
            aria-haspopup="dialog"
            aria-expanded={moreOpen}
            className={item(moreOpen)}
          >
            <span aria-hidden="true" className={pill(moreOpen)}>
              <Icon name="grid" />
            </span>
            <span className="max-w-full truncate">More</span>
          </button>
        </li>
      </ul>
    </nav>
  );
}
