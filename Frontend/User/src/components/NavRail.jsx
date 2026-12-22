import React from "react";
import { Link, useLocation } from "react-router-dom";
import { Icon } from "@shared/ui/icons";
import BrandMark from "@shared/branding/BrandMark";
import { SCORING, bottomNavTabs } from "../utils/navPlaces";
import LiveDot, { LiveNowText } from "./LiveDot";

// Tablets (640-1023px): the same five places as the phone's bottom bar, as a
// rail on the left (Material's medium window class), so a tablet no longer
// shows a stretched phone layout. The emblem sits at the top of the rail; the
// header beside it carries the wordmark.

// 100px: room for "Tournaments" at 14px (about 82px) with a small inset.
export const RAIL_WIDTH_CLASS = "w-[100px]";

export default function NavRail({ user, onOpenMore, moreOpen = false, liveNow = false }) {
  const { pathname } = useLocation();
  if (SCORING.test(pathname)) return null;

  const item = (current) =>
    `flex w-full flex-col items-center gap-1 rounded-ui px-0 py-2 !text-sm leading-tight outline-none focus-visible:ring-2 focus-visible:ring-ring ${
      current ? "font-bold text-foreground" : "font-semibold text-muted-foreground hover:text-foreground"
    }`;
  const pill = (current) =>
    `relative flex h-8 w-14 items-center justify-center rounded-full text-[1.375rem] ${
      current ? "bg-primary text-primary-foreground" : "group-hover:bg-accent"
    }`;

  return (
    <nav
      aria-label="Main"
      className={`pwa-safe-top fixed inset-y-0 left-0 z-50 hidden ${RAIL_WIDTH_CLASS} flex-col items-center border-r border-border bg-card sm:flex lg:hidden`}
    >
      <Link
        to="/"
        aria-label="CricAll home"
        className="flex h-16 w-full shrink-0 items-center justify-center outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <BrandMark size={34} chip />
      </Link>
      <ul className="flex w-full flex-col gap-2 px-1.5 pt-2">
        {bottomNavTabs(user).map(({ id, label, to, icon, active }) => {
          const current = active(pathname);
          const live = liveNow && id === "matches";
          return (
            <li key={id}>
              <Link to={to} aria-current={current ? "page" : undefined} className={`group ${item(current)}`}>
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
        <li>
          <button type="button" onClick={onOpenMore} aria-haspopup="dialog" aria-expanded={moreOpen} className={`group ${item(moreOpen)}`}>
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
