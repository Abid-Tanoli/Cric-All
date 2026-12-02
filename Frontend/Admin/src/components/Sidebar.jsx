import React from "react";
import { NavLink } from "react-router-dom";
import { useSelector } from "react-redux";
import { adminFeatureFlags } from "../config/features";
import { getOpenIssueCount } from "../services/issuesApi";
import InstallAdminButton from "./InstallAdminButton";
import BrandMark from "@shared/branding/BrandMark";
import { getAppVersion } from "@shared/pwa/appVersion";

const menuItems = [
  { to: "/admin", label: "Dashboard", icon: "DB" },
  { to: "/admin/live", label: "Live Scores", icon: "LS" },
  { to: "/admin/international", label: "International", icon: "IN", flag: "international" },
  { to: "/admin/score", label: "Live Scoring", icon: "SC" },
  { to: "/admin/manual-scorecard", label: "Manual Scorecard", icon: "MS" },
  { to: "/admin/scorers", label: "Scorer Assignment", icon: "SA" },
  { to: "/admin/events", label: "Manage Events", icon: "EV" },
  { to: "/admin/tournaments", label: "Tournaments", icon: "TR" },
  { to: "/admin/sponsors", label: "Sponsors", icon: "SP" },
  { to: "/admin/teams", label: "Manage Teams", icon: "TM" },
  { to: "/admin/organizations", label: "Organizations", icon: "OR" },
  { to: "/admin/locations", label: "Locations", icon: "LO" },
  { to: "/admin/issues", label: "Issues", icon: "IS" },
  { to: "/admin/players", label: "Manage Players", icon: "PL" },
  { to: "/admin/players/missing-role", label: "Players missing role", icon: "PR" },
  { to: "/admin/handler-requests", label: "Handler Requests", icon: "HR", flag: "handlerRequests" },
  { to: "/admin/bulk-import", label: "Bulk Import", icon: "BI" },
  { to: "/admin/blogs", label: "Manage Blogs", icon: "BL" },
  { to: "/admin/rankings", label: "Rankings", icon: "RK" },
  { to: "/admin/sync", label: "Sync Panel", icon: "SY" },
  { to: "/admin/community", label: "Community", icon: "CM" },
  { to: "/admin/users/verification", label: "Email verification", icon: "EV" },
  { to: "/admin/admins", label: "Manage Admins", icon: "AD", superAdminOnly: true },
];

export default function Sidebar({ open, onClose }) {
  const user = useSelector((state) => state.auth.user);
  const [openIssueCount, setOpenIssueCount] = React.useState(null);
  const [issueCountFailed, setIssueCountFailed] = React.useState(false);
  const isSuperAdmin = user?.role === "superadmin";
  const flags = adminFeatureFlags();
  const visibleItems = menuItems.filter(
    (item) =>
      (!item.superAdminOnly || isSuperAdmin) &&
      (!item.flag || flags[item.flag])
  );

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
        fixed inset-y-0 left-0 z-50 w-64 bg-cric-card border-r border-cric-border
        flex flex-col h-full overflow-hidden transition-transform duration-300 ease-in-out
        lg:translate-x-0
        ${open ? "translate-x-0" : "-translate-x-full"}
      `}
    >
      <div className="p-6 border-b border-cric-border">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BrandMark size={30} chip />
            <div>
              <h1 className="text-xl font-black font-raj text-cric-accent tracking-tight">CricAll</h1>
              <p className="text-xs text-cric-muted mt-1 uppercase tracking-widest font-bold">Admin Panel</p>
            </div>
          </div>
          <button onClick={onClose} className="lg:hidden text-cric-muted hover:text-cric-accent p-1">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>
      <nav className="flex-1 min-h-0 p-3 sm:p-4 overflow-y-auto overscroll-contain [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-cric-border hover:[&::-webkit-scrollbar-thumb]:bg-cric-accent/60">
        <ul className="space-y-0.5 sm:space-y-1">
          {visibleItems.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.to === "/admin"}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 sm:px-4 py-2.5 sm:py-3 rounded-lg text-xs sm:text-sm font-bold transition-all duration-200 min-h-[44px] ${
                    isActive
                      ? "bg-cric-accent text-cric-on-accent shadow-md shadow-cric-accent/20"
                      : "text-cric-muted hover:bg-cric-bg hover:text-cric-text"
                  }`
                }
                title={item.to === "/admin/issues" && issueCountFailed ? "Open issue count unavailable" : undefined}
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-current/10 text-[10px] font-black">
                  {item.icon}
                </span>
                {item.label}
                {item.to === "/admin/issues" && openIssueCount > 0 ? (
                  <span className="ml-auto rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-black text-white">
                    {openIssueCount}
                  </span>
                ) : null}
                {item.to === "/admin/issues" && issueCountFailed ? (
                  <span className="ml-auto rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-black text-white">!</span>
                ) : null}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className="border-t border-cric-border py-2">
        <InstallAdminButton />
        <p className="px-4 pt-1 text-[10px] text-cric-muted">Version {getAppVersion()}</p>
      </div>
    </aside>
  );
}
