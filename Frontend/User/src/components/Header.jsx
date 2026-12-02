import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import ThemeToggle from "./ThemeToggle";
import InstallAppButton from "./InstallAppButton";
import { resendVerification } from "../pages/auth/auth";
import { featureFlags } from "../config/features";
import { useBrowseSections } from "./siteSections";
import BrandMark from "@shared/branding/BrandMark";
import { useCloseOnBack } from "@shared/navigation/backNavigation";
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle, cn } from "@shared/ui/shadcn";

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

/** One header link on the kit: filled when it is the current page, quiet otherwise. */
function NavLink({ to, active, className, children, ...props }) {
  return (
    <Button
      asChild
      size="sm"
      variant={active ? "default" : "ghost"}
      className={cn(!active && "text-ui-muted hover:text-ui-text", className)}
    >
      <Link to={to} aria-current={active ? "page" : undefined} {...props}>
        {children}
      </Link>
    </Button>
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

  // Full-width links in the legacy drawer (VITE_SIMPLE_UI=false).
  const drawerLink = (active) => (active ? "default" : "outline");

  return (
    <header className="pwa-safe-top bg-ui-surface border-b border-ui-divider sticky top-0 z-50 shadow-sm">
      {needsVerification && (
        <div className="bg-ui-primary/10 border-b border-ui-primary/30 px-4 py-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-center">
          <p className="text-sm font-semibold text-ui-text">
            Verify your email to continue
          </p>
          <Button
            size="sm"
            onClick={() => navigate(`/verify-email${user?.email ? `?email=${encodeURIComponent(user.email)}` : ''}`)}
          >
            Verify email
          </Button>
          <Button size="sm" variant="outline" onClick={handleResend}>
            Resend code
          </Button>
          {resendState && <span role="status" className="text-sm text-ui-muted">{resendState}</span>}
        </div>
      )}
      <div className="page-container py-2 lg:py-3 flex flex-wrap justify-between items-center gap-x-3 gap-y-2">
        <div className="flex items-center gap-5 min-w-0">
          <Link
            to="/"
            className="inline-flex min-h-11 items-center gap-2 rounded-ui text-2xl font-black font-raj italic text-ui-text tracking-tighter outline-none focus-visible:ring-2 focus-visible:ring-ui-focus focus-visible:ring-offset-2 focus-visible:ring-offset-ui-bg"
            onClick={closeMobile}
          >
            <BrandMark size={30} chip />
            <span>CricAll<span className="text-cric-accent">.</span></span>
          </Link>
        </div>

        {/* Desktop nav links */}
        {/* Wraps onto a second row (account links on the right) rather than hiding
            links in a sideways scroll when a signed-in header is too wide. */}
        <nav aria-label="Main" className="hidden lg:flex flex-wrap items-center gap-1">
          {navItems.map(item => (
            <NavLink key={item.name} to={item.path} active={location.pathname === item.path} className="px-2.5">
              {item.name}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {/* Install entry point: hidden unless the browser can install the app. */}
          <InstallAppButton variant="nav" className="hidden lg:inline-flex" />
          <ThemeToggle />
          {user ? (
            <div className={`${accountArea} items-center gap-1`}>
              {isHandler && (
                <NavLink to="/dashboard" active={isDashboardActive}>
                  My Dashboard
                </NavLink>
              )}
              <NavLink to="/my-players" active={isMyPlayersActive}>
                My Players
              </NavLink>
              <NavLink to={orgLink.to} active={isOrgActive}>
                {orgLink.label}
              </NavLink>
              <div className="max-w-[10rem] px-2 text-right">
                <div className="truncate text-sm font-semibold text-ui-text">{user.name}</div>
                <div className="text-xs text-ui-muted capitalize">{user.role || 'user'}</div>
              </div>
              <NavLink to="/account" active={isAccountActive} onClick={closeMobile}>
                Account
              </NavLink>
              <Button size="sm" onClick={onLogout}>Logout</Button>
            </div>
          ) : (
            <div className={`${accountArea} items-center gap-2`}>
              <Button size="sm" variant="ghost" onClick={openLogin}>Login</Button>
              <Button size="sm" onClick={openRegister}>Join Now</Button>
            </div>
          )}

          {simple ? (
            <Button
              variant="outline"
              onClick={() => setMoreOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={moreOpen}
              className="lg:hidden min-h-12 px-3 [&_svg]:size-6"
            >
              <MoreIcon />
              More
            </Button>
          ) : (
          /* Mobile hamburger */
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden text-ui-muted hover:text-ui-text [&_svg]:size-6"
            aria-label="Toggle menu"
            aria-expanded={mobileMenuOpen}
          >
            <svg aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {mobileMenuOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </Button>
          )}
        </div>
      </div>

      {simple ? (
        <Dialog open={moreOpen} onOpenChange={setMoreOpen}>
          {/* Bottom sheet on phones, centred from 640px; the Close button below
              replaces the corner X so there is one Close, not two. */}
          <DialogContent showClose={false} aria-describedby={undefined}>
            <DialogHeader className="pr-0">
              <DialogTitle>More</DialogTitle>
            </DialogHeader>
            <nav aria-label="More sections">
              <ul className="divide-y divide-ui-divider">
                {browse.map((item) => (
                  <li key={item.name}>
                    <Link
                      to={item.path}
                      onClick={closeMore}
                      aria-current={location.pathname === item.path ? "page" : undefined}
                      className="flex min-h-14 items-center justify-between gap-3 rounded-md px-1 text-lg font-semibold text-ui-text outline-none hover:bg-ui-divider/40 focus-visible:ring-2 focus-visible:ring-ui-focus"
                    >
                      {item.name}
                      <span aria-hidden="true" className="text-xl text-ui-muted">›</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
            <div className="grid gap-3">
              {user ? (
                <>
                  <p className="text-base text-ui-muted">
                    Signed in as <strong className="text-ui-text">{user.name}</strong>
                  </p>
                  <Button asChild variant="outline" size="lg" className="w-full">
                    <Link to="/my-players" onClick={closeMore}>My players</Link>
                  </Button>
                  <Button asChild variant="outline" size="lg" className="w-full">
                    <Link to="/account" onClick={closeMore}>Account</Link>
                  </Button>
                  <Button
                    variant="outline"
                    size="lg"
                    className="w-full"
                    onClick={() => {
                      closeMore();
                      onLogout?.();
                    }}
                  >
                    Log out
                  </Button>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={() => {
                      closeMore();
                      openLogin();
                    }}
                  >
                    Log in
                  </Button>
                  <Button
                    size="lg"
                    onClick={() => {
                      closeMore();
                      openRegister();
                    }}
                  >
                    Join
                  </Button>
                </div>
              )}
              <InstallAppButton variant="menu" />
              <Button variant="secondary" size="lg" className="w-full" onClick={closeMore}>
                Close
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      ) : null}

      {/* Mobile drawer */}
      {!simple && mobileMenuOpen && (
        <>
          <div className="fixed inset-0 bg-ui-overlay z-40 lg:hidden" onClick={closeMobile} />
          <div className="pwa-drawer lg:hidden fixed left-0 right-0 z-50 bg-ui-surface border-b border-ui-divider shadow-xl overflow-y-auto">
            <nav className="flex flex-col p-4 gap-1">
              {navItems.map(item => (
                <NavLink
                  key={item.name}
                  to={item.path}
                  active={location.pathname === item.path}
                  onClick={closeMobile}
                  className="justify-start"
                >
                  {item.name}
                </NavLink>
              ))}
            </nav>
            <div className="border-t border-ui-divider p-4">
              <InstallAppButton variant="menu" />
              {user ? (
                <div className="space-y-3">
                  <div className="text-center">
                    <div className="text-sm font-semibold text-ui-text">{user.name}</div>
                    <div className="text-xs text-ui-muted capitalize">{user.role || 'user'}</div>
                  </div>
                  {isHandler && (
                    <Button asChild variant={drawerLink(isDashboardActive)} className="w-full">
                      <Link to="/dashboard" onClick={closeMobile}>My Dashboard</Link>
                    </Button>
                  )}
                  <Button asChild variant={drawerLink(isMyPlayersActive)} className="w-full">
                    <Link to="/my-players" onClick={closeMobile}>My Players</Link>
                  </Button>
                  <Button asChild variant={drawerLink(isAccountActive)} className="w-full">
                    <Link to="/account" onClick={closeMobile}>Account</Link>
                  </Button>
                  <Button asChild variant={drawerLink(isOrgActive)} className="w-full">
                    <Link to={orgLink.to} onClick={closeMobile}>{orgLink.label}</Link>
                  </Button>
                  <Button className="w-full" onClick={() => { onLogout(); closeMobile(); }}>
                    Logout
                  </Button>
                </div>
              ) : (
                <div className="flex gap-3">
                  <Button variant="outline" className="flex-1" onClick={() => { openLogin(); closeMobile(); }}>
                    Login
                  </Button>
                  <Button className="flex-1" onClick={() => { openRegister(); closeMobile(); }}>
                    Join Now
                  </Button>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </header>
  );
}
