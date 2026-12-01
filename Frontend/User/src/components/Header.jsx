import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import ThemeToggle from "./ThemeToggle";
import InstallAppButton from "./InstallAppButton";
import { resendVerification } from "../pages/auth/auth";
import { featureFlags } from "../config/features";
import { useBrowseSections } from "./siteSections";
import BrandMark from "@shared/branding/BrandMark";
import Sheet from "@shared/ui/Sheet.jsx";
import { useCloseOnBack } from "@shared/navigation/backNavigation";

function MoreIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
    </svg>
  );
}

export default function Header({ user, hasOrg, onShowLogin, onShowRegister, onLogout }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [resendState, setResendState] = useState("");
  const flags = featureFlags();
  // T2.3 (03-UI-UX.md §5): with the simple UI a phone gets the bottom bar
  // (BottomNav) plus one "More" sheet here instead of the hamburger drawer.
  const simple = flags.simpleUi;
  const browse = useBrowseSections();
  const navItems = simple
    ? [{ name: "Home", path: "/" }, { name: "Matches", path: "/live" }, { name: "Tournaments", path: "/tournaments" }, ...browse]
    : [{ name: "Matches", path: "/" }, { name: "Series", path: "/series" }, ...browse];

  const closeMobile = () => setMobileMenuOpen(false);
  // Phone/browser Back closes the mobile menu instead of leaving the page.
  useCloseOnBack(mobileMenuOpen, closeMobile);
  const closeMore = () => setMoreOpen(false);
  const openLogin = () => {
    if (onShowLogin) onShowLogin();
    else navigate("/login");
  };
  const openRegister = () => {
    if (onShowRegister) onShowRegister();
    else navigate("/register");
  };

  // T6.3 (F8): the simple UI drops the old handler "My Dashboard" link; "My
  // club" is the one place to run a club, and /dashboard sends members there.
  const isHandler = !simple && Boolean(user && (user.accountType === "handler" || user.accountType === "organization_admin"));
  // Membership, not account type, decides organization access. A user who was
  // invited as a coach or player owns no admin flag but still has an
  // organization to manage, so membership is resolved by the caller rather than
  // inferred from the account type here.
  const isDashboardActive = location.pathname === "/dashboard";
  const isOrgActive = location.pathname.startsWith("/organization");
  const isMyPlayersActive = location.pathname === "/my-players";
  const isAccountActive = location.pathname === "/account";
  // Email-only gate: phone/SMS verification is deferred, so a phone number can
  // never satisfy the account (see isIdentityVerified on the backend). `!== true`
  // (not `=== false`) so cached profiles predating the field still see the banner.
  // When REQUIRE_VERIFIED_ACCOUNT is off platform-wide the backend no longer blocks,
  // so the banner is hidden too.
  const needsVerification = Boolean(
    flags.requireVerifiedAccount && user && user.emailVerified !== true
  );
  // "My Organizations" only means something once the account belongs to one. An
  // account with no organization still needs a way to create its first one, so it
  // gets a labelled entry point instead of an empty dashboard link.
  // The simple UI always says "My club": /organization itself offers "Create
  // my club" to an account that has none, so the link is right before the
  // membership check has answered too.
  const orgLink = simple
    ? { to: "/organization", label: "My club" }
    : hasOrg
      ? { to: "/organization", label: "My Organizations" }
      : { to: "/organization/new", label: "Create Organization" };
  // Below 1024px the simple UI keeps account links in the More sheet.
  const accountArea = simple ? "hidden lg:flex" : "hidden sm:flex";

  const handleResend = async () => {
    setResendState("Sending...");
    try {
      await resendVerification(user?.email);
      setResendState("If that address has an unverified account, a new code has been sent.");
    } catch (error) {
      setResendState(error?.message || "Could not send right now. Please wait a minute and retry.");
    }
  };

  return (
    <header className="pwa-safe-top bg-cric-card border-b border-cric-border sticky top-0 z-50 shadow-xl">
      {needsVerification && (
        <div className="bg-cric-accent/15 border-b border-cric-accent/40 px-4 py-2 flex flex-wrap items-center justify-center gap-3 text-center">
          <p className="text-[10px] font-black uppercase tracking-widest text-cric-text">
            Verify your email to continue
          </p>
          <button
            type="button"
            onClick={() => navigate(`/verify-email${user?.email ? `?email=${encodeURIComponent(user.email)}` : ''}`)}
            className="rounded-lg bg-cric-accent px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-white hover:bg-orange-600 transition-colors"
          >
            Verify email
          </button>
          <button
            type="button"
            onClick={handleResend}
            className="rounded-lg bg-cric-bg px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-cric-muted hover:text-cric-text transition-colors"
          >
            Resend code
          </button>
          {resendState && <span className="text-[10px] font-bold text-cric-muted">{resendState}</span>}
        </div>
      )}
      <div className="max-w-7xl mx-auto px-4 py-4 flex flex-wrap justify-between items-center gap-3">
        <div className="flex items-center gap-5 min-w-0">
          <Link to="/" className="inline-flex items-center gap-2 text-2xl font-black font-raj italic text-cric-text tracking-tighter" onClick={closeMobile}>
            <BrandMark size={30} chip />
            <span>CricAll<span className="text-cric-accent">.</span></span>
          </Link>
        </div>

        {/* Desktop nav links */}
        <nav className="hidden lg:flex items-center gap-1 overflow-x-auto no-scrollbar">
          {navItems.map(item => (
            <Link
              key={item.name}
              to={item.path}
              className={`shrink-0 text-[10px] font-black uppercase tracking-widest transition-all ${
                location.pathname === item.path
                  ? "text-white bg-cric-accent shadow-md"
                  : "text-cric-muted hover:text-cric-text hover:bg-black/5 dark:hover:bg-white/5"
              } px-4 py-2 rounded-lg min-h-[44px] flex items-center`}
            >
              {item.name}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2 sm:gap-4">
          {/* Install entry point: hidden unless the browser can install the app. */}
          <InstallAppButton variant="nav" className="hidden lg:inline-flex" />
          <ThemeToggle />
          {user ? (
            <div className={`${accountArea} items-center gap-4`}>
              {isHandler && (
                <Link
                  to="/dashboard"
                  className={`shrink-0 text-[10px] font-black uppercase tracking-widest transition-all px-4 py-2 rounded-lg min-h-[44px] flex items-center ${
                    isDashboardActive
                      ? "text-white bg-cric-accent shadow-md"
                      : "text-cric-muted hover:text-cric-text hover:bg-black/5 dark:hover:bg-white/5"
                  }`}
                >
                  My Dashboard
                </Link>
              )}
              <Link
                to="/my-players"
                className={`shrink-0 text-[10px] font-black uppercase tracking-widest transition-all px-4 py-2 rounded-lg min-h-[44px] flex items-center ${
                  isMyPlayersActive
                    ? "text-white bg-cric-accent shadow-md"
                    : "text-cric-muted hover:text-cric-text hover:bg-black/5 dark:hover:bg-white/5"
                }`}
              >
                My Players
              </Link>
              <Link
                to={orgLink.to}
                className={`shrink-0 text-[10px] font-black uppercase tracking-widest transition-all px-4 py-2 rounded-lg min-h-[44px] flex items-center ${
                  isOrgActive
                    ? "text-white bg-cric-accent shadow-md"
                    : "text-cric-muted hover:text-cric-text hover:bg-black/5 dark:hover:bg-white/5"
                }`}
              >
                {orgLink.label}
              </Link>
              <div className="text-right">
                <div className="text-xs font-black text-cric-text uppercase tracking-tight">{user.name}</div>
                <div className="text-[9px] text-cric-muted font-bold uppercase tracking-widest">{user.role || 'user'}</div>
              </div>
              <Link
                to="/account"
                onClick={closeMobile}
                className={`shrink-0 text-[10px] font-black uppercase tracking-widest transition-all px-4 py-2 rounded-lg min-h-[44px] flex items-center ${
                  isAccountActive
                    ? "text-white bg-cric-accent shadow-md"
                    : "text-cric-muted hover:text-cric-text hover:bg-black/5 dark:hover:bg-white/5"
                }`}
              >
                Account
              </Link>
              <button
                onClick={onLogout}
                className="px-4 py-2 bg-cric-accent hover:bg-orange-600 text-white text-[10px] font-black uppercase tracking-widest rounded-lg transition-all shadow-lg min-h-[44px]"
              >Logout</button>
            </div>
          ) : (
            <div className={`${accountArea} items-center gap-3`}>
              <button
                onClick={openLogin}
                className="text-cric-muted hover:text-cric-text text-[10px] font-black uppercase tracking-widest px-4 py-2 transition-colors min-h-[44px]"
              >Login</button>
              <button
                onClick={openRegister}
                className="px-6 py-2.5 bg-cric-accent hover:bg-orange-600 text-white text-[10px] font-black uppercase tracking-widest rounded-xl shadow-lg transition-all active:scale-95 min-h-[44px]"
              >Join Now</button>
            </div>
          )}

          {simple ? (
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={moreOpen}
              className="lg:hidden inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[var(--ui-border)] px-3 text-base font-semibold text-[var(--ui-text)]"
            >
              <MoreIcon />
              More
            </button>
          ) : (
          /* Mobile hamburger */
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden text-cric-muted hover:text-cric-accent p-2 min-h-[44px] min-w-[44px] flex items-center justify-center"
            aria-label="Toggle menu"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {mobileMenuOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
          )}
        </div>
      </div>

      {simple ? (
        <Sheet open={moreOpen} onClose={closeMore} title="More">
          <nav aria-label="More sections">
            <ul className="divide-y divide-[var(--ui-divider)]">
              {browse.map((item) => (
                <li key={item.name}>
                  <Link
                    to={item.path}
                    onClick={closeMore}
                    aria-current={location.pathname === item.path ? "page" : undefined}
                    className="flex min-h-[56px] items-center justify-between gap-3 text-lg font-semibold text-[var(--ui-text)]"
                  >
                    {item.name}
                    <span aria-hidden="true" className="text-xl text-[var(--ui-text-muted)]">›</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="mt-4 grid gap-3">
            {user ? (
              <>
                <p className="text-base text-[var(--ui-text-muted)]">
                  Signed in as <strong className="text-[var(--ui-text)]">{user.name}</strong>
                </p>
                <Link to="/my-players" onClick={closeMore} className="ui-button ui-button--secondary ui-button--block">
                  <span className="ui-button__label">My players</span>
                </Link>
                <Link to="/account" onClick={closeMore} className="ui-button ui-button--secondary ui-button--block">
                  <span className="ui-button__label">Account</span>
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    closeMore();
                    onLogout?.();
                  }}
                  className="ui-button ui-button--secondary ui-button--block"
                >
                  <span className="ui-button__label">Log out</span>
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    closeMore();
                    openLogin();
                  }}
                  className="ui-button ui-button--secondary"
                >
                  <span className="ui-button__label">Log in</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    closeMore();
                    openRegister();
                  }}
                  className="ui-button ui-button--primary"
                >
                  <span className="ui-button__label">Join</span>
                </button>
              </div>
            )}
            <InstallAppButton variant="menu" />
            <button type="button" onClick={closeMore} className="ui-button ui-button--secondary ui-button--block">
              <span className="ui-button__label">Close</span>
            </button>
          </div>
        </Sheet>
      ) : null}

      {/* Mobile drawer */}
      {!simple && mobileMenuOpen && (
        <>
          <div className="fixed inset-0 bg-black/30 z-40 lg:hidden" onClick={closeMobile} />
          <div className="pwa-drawer lg:hidden fixed left-0 right-0 z-50 bg-cric-card border-b border-cric-border shadow-xl overflow-y-auto">
            <nav className="flex flex-col p-4 gap-1">
              {navItems.map(item => (
                <Link
                  key={item.name}
                  to={item.path}
                  onClick={closeMobile}
                  className={`text-sm font-black uppercase tracking-widest transition-all px-4 py-3 rounded-lg min-h-[44px] flex items-center ${
                    location.pathname === item.path
                      ? "text-white bg-cric-accent shadow-md"
                      : "text-cric-muted hover:text-cric-text hover:bg-black/5 dark:hover:bg-white/5"
                  }`}
                >
                  {item.name}
                </Link>
              ))}
            </nav>
            <div className="border-t border-cric-border p-4">
              <InstallAppButton variant="menu" />
              {user ? (
                <div className="space-y-3">
                  <div className="text-center">
                    <div className="text-sm font-black text-cric-text">{user.name}</div>
                    <div className="text-[10px] text-cric-muted font-bold uppercase tracking-widest">{user.role || 'user'}</div>
                  </div>
                  {isHandler && (
                    <Link
                      to="/dashboard"
                      onClick={closeMobile}
                      className={`w-full block text-center px-4 py-3 text-xs font-black uppercase tracking-widest rounded-xl transition-all min-h-[44px] ${
                        isDashboardActive
                          ? "bg-cric-accent text-white"
                          : "border border-cric-border text-cric-muted hover:text-cric-text"
                      }`}
                    >
                      My Dashboard
                    </Link>
                  )}
                  <Link
                    to="/my-players"
                    onClick={closeMobile}
                    className={`w-full block text-center px-4 py-3 text-xs font-black uppercase tracking-widest rounded-xl transition-all min-h-[44px] ${
                      isMyPlayersActive
                        ? "bg-cric-accent text-white"
                        : "border border-cric-border text-cric-muted hover:text-cric-text"
                    }`}
                  >
                    My Players
                  </Link>
                  <Link
                    to="/account"
                    onClick={closeMobile}
                    className={`w-full block text-center px-4 py-3 text-xs font-black uppercase tracking-widest rounded-xl transition-all min-h-[44px] ${
                      isAccountActive
                        ? "bg-cric-accent text-white"
                        : "border border-cric-border text-cric-muted hover:text-cric-text"
                    }`}
                  >
                    Account
                  </Link>
                  <Link
                    to={orgLink.to}
                    onClick={closeMobile}
                    className={`w-full block text-center px-4 py-3 text-xs font-black uppercase tracking-widest rounded-xl transition-all min-h-[44px] ${
                      isOrgActive
                        ? "bg-cric-accent text-white"
                        : "border border-cric-border text-cric-muted hover:text-cric-text"
                    }`}
                  >
                    {orgLink.label}
                  </Link>
                  <button
                    onClick={() => { onLogout(); closeMobile(); }}
                    className="w-full px-4 py-3 bg-cric-accent hover:bg-orange-600 text-white text-xs font-black uppercase tracking-widest rounded-xl transition-all min-h-[44px]"
                  >Logout</button>
                </div>
              ) : (
                <div className="flex gap-3">
                  <button
                    onClick={() => { openLogin(); closeMobile(); }}
                    className="flex-1 px-4 py-3 border border-cric-border text-cric-muted hover:text-cric-text text-xs font-black uppercase tracking-widest rounded-xl transition-all min-h-[44px]"
                  >Login</button>
                  <button
                    onClick={() => { openRegister(); closeMobile(); }}
                    className="flex-1 px-4 py-3 bg-cric-accent hover:bg-orange-600 text-white text-xs font-black uppercase tracking-widest rounded-xl transition-all min-h-[44px]"
                  >Join Now</button>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </header>
  );
}
