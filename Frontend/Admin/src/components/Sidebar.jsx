import React from "react";
import { NavLink } from "react-router-dom";
import { useSelector } from "react-redux";
import { adminFeatureFlags } from "../config/features";
import { getOpenIssueCount } from "../services/issuesApi";
import InstallAdminButton from "./InstallAdminButton";
import BrandMark from "@shared/branding/BrandMark";
import { Icon } from "@shared/ui/icons";
import { getAppVersion } from "@shared/pwa/appVersion";

// Brand refresh step 3.8 (docs/brand/03-PLAN.md): the Admin sidebar on the
// route B tokens. Lucide icons from the shared set instead of two-letter
// codes, sections so 20+ tools are easy to scan, 14px text at the smallest,
// and the current page marked with a Tape Yellow icon chip (a fill, never text).
const SECTIONS = [
  {
    title: "Overview",
    items: [{ to: "/admin", label: "Dashboard", icon: "dashboard" }],
  },
  {
    title: "Matches",
    items: [
      { to: "/admin/live", label: "Live Scores", icon: "radio" },
      { to: "/admin/international", label: "International", icon: "globe", flag: "international" },
      { to: "/admin/score", label: "Live Scoring", icon: "ball" },
      { to: "/admin/manual-scorecard", label: "Manual Scorecard", icon: "pen" },
      { to: "/admin/scorers", label: "Scorer Assignment", icon: "userCheck" },
      { to: "/admin/events", label: "Manage Events", icon: "calendar" },
    ],
  },
  {
    title: "Competitions",
    items: [
      { to: "/admin/tournaments", label: "Tournaments", icon: "trophy" },
      { to: "/admin/rankings", label: "Rankings", icon: "medal" },
      { to: "/admin/sponsors", label: "Sponsors", icon: "handshake" },
    ],
  },
  {
    title: "Teams and players",
    items: [
      { to: "/admin/teams", label: "Manage Teams", icon: "users" },
      { to: "/admin/players", label: "Manage Players", icon: "user" },
      { to: "/admin/players/missing-role", label: "Players missing role", icon: "userSearch" },
      { to: "/admin/bulk-import", label: "Bulk Import", icon: "upload" },
    ],
  },
  {
    title: "Clubs and places",
    items: [
      { to: "/admin/organizations", label: "Organizations", icon: "building" },
      { to: "/admin/handler-requests", label: "Handler Requests", icon: "list", flag: "handlerRequests" },
      { to: "/admin/locations", label: "Locations", icon: "pin" },
    ],
  },
  {
    title: "Content",
    items: [
      { to: "/admin/blogs", label: "Manage Blogs", icon: "news" },
      { to: "/admin/community", label: "Community", icon: "message" },
    ],
  },
  {
    title: "System",
    items: [
      { to: "/admin/issues", label: "Issues", icon: "bug" },
      { to: "/admin/sync", label: "Sync Panel", icon: "refresh" },
      { to: "/admin/users/verification", label: "Email verification", icon: "mailCheck" },
      { to: "/admin/admins", label: "Manage Admins", icon: "shield", superAdminOnly: true },
    ],
  },
];

const ISSUES = "/admin/issues";

const linkClass = ({ isActive }) =>
  `group flex min-h-11 items-center gap-3 rounded-lg px-2.5 py-1.5 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring ${
    isActive
      ? "bg-sidebar-accent font-bold text-sidebar-accent-foreground"
      : "font-semibold text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
  }`;

const chipClass = (isActive) =>
  `flex size-8 shrink-0 items-center justify-center rounded-md text-lg ${
    isActive ? "bg-sidebar-primary text-sidebar-primary-foreground" : ""
  }`;

export default function Sidebar({ open, onClose }) {
  const user = useSelector((state) => state.auth.user);
  const [openIssueCount, setOpenIssueCount] = React.useState(null);
  const [issueCountFailed, setIssueCountFailed] = React.useState(false);
  const isSuperAdmin = user?.role === "superadmin";
  const flags = adminFeatureFlags();
  const sections = SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter(
      (item) => (!item.superAdminOnly || isSuperAdmin) && (!item.flag || flags[item.flag])
    ),
  })).filter((section) => section.items.length > 0);

  React.useEffect(() => {
    let active = true;
    const loadCount = () => {
      getOpenIssueCount()
        .then((response) => {
          if (!active) return;
          setOpenIssueCount(Number(response?.count) || 0);
          setIssueCountFailed(false);
        })
        .catch((error) => {
          if (!active) return;
          console.error("Could not load the open issue count", error);
          setIssueCountFailed(true);
        });
    };
    loadCount();
    const timer = window.setInterval(loadCount, 30_000);
    window.addEventListener("bq-issues-changed", loadCount);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("bq-issues-changed", loadCount);
    };
  }, []);

  return (
    <aside
      className={`
        fixed inset-y-0 left-0 z-50 flex h-full w-64 flex-col overflow-hidden border-r border-sidebar-border
        bg-sidebar text-sidebar-foreground transition-transform duration-200 ease-out
        lg:translate-x-0
        ${open ? "translate-x-0" : "-translate-x-full"}
      `}
    >
      <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-sidebar-border px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <BrandMark size={30} chip />
          {/* Spans, not <p>: the app's 360px rule still shrinks every <p> (plan step 4 removes it). */}
          <div className="min-w-0 leading-none">
            <span className="block font-display text-2xl font-extrabold tracking-tight text-sidebar-foreground">CricAll</span>
            <span className="mt-0.5 block text-sm font-semibold text-muted-foreground">Admin</span>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close menu"
          className="flex size-11 items-center justify-center rounded-lg text-xl text-muted-foreground outline-none hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
        >
          <Icon name="close" />
        </button>
      </div>
      <nav
        aria-label="Admin"
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 py-3 [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-sidebar-border"
      >
        {sections.map((section, index) => {
          const headingId = `admin-nav-${index}`;
          return (
            <div key={section.title} className={index > 0 ? "mt-4" : undefined}>
              {/* "Overview" holds only Dashboard; a heading would add nothing there. */}
              {index > 0 && (
                <h2 id={headingId} className="px-2.5 pb-1 text-sm font-semibold text-muted-foreground">
                  {section.title}
                </h2>
              )}
              <ul className="space-y-0.5" aria-labelledby={index > 0 ? headingId : undefined}>
                {section.items.map((item) => {
                  const isIssues = item.to === ISSUES;
                  return (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        end={item.to === "/admin"}
                        onClick={onClose}
                        className={linkClass}
                        title={isIssues && issueCountFailed ? "Open issue count unavailable" : undefined}
                      >
                        {({ isActive }) => (
                          <>
                            <span aria-hidden="true" className={chipClass(isActive)}>
                              <Icon name={item.icon} />
                            </span>
                            <span className="min-w-0 flex-1 truncate">{item.label}</span>
                            {isIssues && openIssueCount > 0 ? (
                              <span className="min-w-6 rounded-full bg-destructive px-2 text-center text-sm font-bold tabular-nums text-destructive-foreground">
                                {openIssueCount}
                                <span className="sr-only"> open</span>
                              </span>
                            ) : null}
                            {isIssues && issueCountFailed ? (
                              <span className="rounded-full bg-warning px-2 text-sm font-bold text-warning-foreground">
                                <span aria-hidden="true">!</span>
                                <span className="sr-only">count unavailable</span>
                              </span>
                            ) : null}
                          </>
                        )}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>
      <div className="shrink-0 border-t border-sidebar-border py-2">
        <InstallAdminButton />
        <span className="block px-4 pt-1 text-sm text-muted-foreground">Version {getAppVersion()}</span>
      </div>
    </aside>
  );
}
