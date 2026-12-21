import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import ThemeToggle from "./ThemeToggle";
import InstallAppButton from "./InstallAppButton";
import { resendVerification } from "../pages/auth/auth";
import { featureFlags } from "../config/features";
import { useBrowseSections } from "./siteSections";
import { bottomNavTabs } from "./BottomNav";
import LiveDot, { LiveNowText } from "./LiveDot";
import BrandMark from "@shared/branding/BrandMark";
import { Icon } from "@shared/ui/icons";
import { useCloseOnBack } from "@shared/navigation/backNavigation";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  cn,
} from "@shared/ui/shadcn";

/** "Verify your email" strip, shared by both headers. */
function VerifyBanner({ user }) {
  const navigate = useNavigate();
  const [resendState, setResendState] = useState("");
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
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 border-b border-warning bg-warning-soft px-4 py-2 text-center">
      <p className="text-sm font-semibold text-warning-soft-foreground">Verify your email to continue</p>
      <Button size="sm" onClick={() => navigate(`/verify-email${user?.email ? `?email=${encodeURIComponent(user.email)}` : ""}`)}>
        Verify email
      </Button>
      <Button size="sm" variant="outline" onClick={handleResend}>
        Resend code
      </Button>
      {resendState && <span role="status" className="text-sm text-muted-foreground">{resendState}</span>}
    </div>
  );
}

// Email-only gate: phone/SMS verification is deferred, so a phone number can
// never satisfy the account (see isIdentityVerified on the backend). `!== true`
// (not `=== false`) so cached profiles predating the field still see the banner.
// When REQUIRE_VERIFIED_ACCOUNT is off platform-wide the banner is hidden too.
const needsVerification = (flags, user) => Boolean(flags.requireVerifiedAccount && user && user.emailVerified !== true);

function Wordmark({ withEmblemOnTablet = false }) {
  return (
    <>
      {/* On tablets the rail shows the emblem, so the header keeps only the word. */}
      <span className={withEmblemOnTablet ? "" : "sm:max-lg:hidden"}>
        <BrandMark size={30} chip />
      </span>
      <span className="font-display text-2xl font-extrabold leading-none tracking-tight text-foreground">CricAll</span>
    </>
  );
}

/**
 * Publishes the header's height as --app-header-h on <html>, so bars that
 * stick below it (the match page tabs and mini scoreboard) sit under the
 * header instead of behind it. Follows changes (verify banner, safe area).
 */
function useHeaderHeightVar() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const root = document.documentElement;
    const publish = () => root.style.setProperty("--app-header-h", `${Math.round(el.getBoundingClientRect().height)}px`);
    publish();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(publish);
    observer?.observe(el);
    return () => {
      observer?.disconnect();
      root.style.removeProperty("--app-header-h");
    };
  }, []);
  return ref;
}

/** A desktop link: quiet text, the current page underlined in Boundary Blue. */
function TopLink({ to, active, className, children, ...props }) {
  return (
    <Link
      to={to}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative inline-flex h-16 items-center whitespace-nowrap px-2.5 !text-[0.9375rem] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
        active
          ? "text-foreground after:absolute after:inset-x-2.5 after:bottom-0 after:h-[3px] after:rounded-full after:bg-link"
          : "text-muted-foreground hover:text-foreground",
        className,
      )}
      {...props}
    >
      {children}
    </Link>
  );
}

const initialOf = (name) => (String(name || "").trim()[0] || "?").toUpperCase();

/** Signed-in account menu on desktop: the person, then their pages and Log out. */
function AccountMenu({ user, onLogout }) {
  const navigate = useNavigate();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="gap-2 px-2" aria-label={`Account menu for ${user.name}`}>
          <span
            aria-hidden="true"
            data-initial={initialOf(user.name)}
            className="flex size-8 items-center justify-center rounded-full bg-secondary font-bold text-secondary-foreground before:content-[attr(data-initial)]"
          />
          {/* The name from 1280px; at 1024 the links leave room for the initial only. */}
          <span className="hidden max-w-[9rem] truncate font-semibold text-foreground xl:block">{user.name}</span>
          <Icon name="chevronDown" className="text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel>
          <span className="block truncate text-foreground">{user.name}</span>
          <span className="block font-normal capitalize">{user.role || "user"}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => navigate("/organization")}>
          <Icon name="users" /> My club
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => navigate("/my-players")}>
          <Icon name="user" /> My players
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => navigate("/account")}>
          <Icon name="shield" /> Account
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => onLogout?.()}>
          <Icon name="logout" /> Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Brand refresh, plan step 3: the top bar of the one navigation model.
 * - Phone and tablet: the wordmark and the account; the places are in the
 *   bottom bar (phone) or the rail (tablet), everything else under More.
 * - Desktop (1024px+): the places and the main browse sections as links, the
 *   rest in a More menu, then theme, My club and the account menu.
 */
function SimpleHeader({ user, onShowLogin, onShowRegister, onLogout, liveNow = false }) {
  const location = useLocation();
  const navigate = useNavigate();
  const flags = featureFlags();
  const browse = useBrowseSections();
  const { pathname } = location;

  const places = bottomNavTabs(null).slice(0, 3);
  const inline = browse.filter((item) => item.desktop);
  const overflow = browse.filter((item) => !item.desktop);
  const browseActive = (path) => pathname === path || pathname.startsWith(`${path}/`);
  const openLogin = () => (onShowLogin ? onShowLogin() : navigate("/login"));
  const openRegister = () => (onShowRegister ? onShowRegister() : navigate("/register"));
  const orgActive = /^\/organization(\/|$)/.test(pathname);
  const headerRef = useHeaderHeightVar();

  return (
    <header ref={headerRef} className="pwa-safe-top sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/90">
      {needsVerification(flags, user) && <VerifyBanner user={user} />}
      <div className="page-container flex h-14 items-center gap-2 sm:h-16 lg:gap-6">
        <Link
          to="/"
          aria-label="CricAll home"
          className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-ui outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <Wordmark />
        </Link>

        <nav aria-label="Main" className="hidden items-center lg:flex">
          {places.map((place) => (
            <TopLink key={place.id} to={place.to} active={place.active(pathname)}>
              {place.label}
              {liveNow && place.id === "matches" && (
                <>
                  <LiveDot className="right-0.5 top-4" />
                  <LiveNowText />
                </>
              )}
            </TopLink>
          ))}
          {inline.map((item) => (
            <TopLink key={item.name} to={item.path} active={browseActive(item.path)}>
              {item.name}
            </TopLink>
          ))}
          {overflow.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className={cn(
                    "inline-flex h-16 items-center gap-1 px-2.5 !text-[0.9375rem] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                    overflow.some((item) => browseActive(item.path)) ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  More <Icon name="chevronDown" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-56">
                {overflow.map((item) => (
                  <DropdownMenuItem key={item.name} onSelect={() => navigate(item.path)}>
                    {item.name}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {/* From 1280px only: at 1024 the six links leave no room for it (it shows
              on iPad landscape too). Below that the footer and the install banner
              offer it. The wrapper hides it: a `hidden` class on the button itself
              loses to the button's own `inline-flex`. */}
          <span className="hidden xl:inline-flex">
            <InstallAppButton variant="nav" />
          </span>
          <span className="hidden lg:inline-flex">
            <ThemeToggle />
          </span>
          {user ? (
            <>
              <TopLink to="/organization" active={orgActive} className="hidden lg:inline-flex">
                My club
              </TopLink>
              <span className="hidden lg:inline-flex">
                <AccountMenu user={user} onLogout={onLogout} />
              </span>
              {/* Phone and tablet: the account page; My club is a place in the bar. */}
              <Link
                to="/account"
                aria-label={`Account, ${user.name}`}
                className="flex size-11 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
              >
                <span aria-hidden="true" className="flex size-9 items-center justify-center rounded-full bg-secondary font-bold text-secondary-foreground">
                  {initialOf(user.name)}
                </span>
              </Link>
            </>
          ) : (
            <>
              <Button size="sm" variant="ghost" onClick={openLogin}>
                <Icon name="login" />
                Log in
              </Button>
              <Button size="sm" className="hidden lg:inline-flex" onClick={openRegister}>
                Join free
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

/** One link in the old header (VITE_SIMPLE_UI=false). */
function LegacyNavLink({ to, active, className, children, ...props }) {
  return (
    <Button asChild size="sm" variant={active ? "default" : "ghost"} className={cn(!active && "text-muted-foreground hover:text-foreground", className)}>
      <Link to={to} aria-current={active ? "page" : undefined} {...props}>
        {children}
      </Link>
    </Button>
  );
}

/** The header before the simple UI (VITE_SIMPLE_UI=false): links plus a hamburger drawer. */
function LegacyHeader({ user, hasOrg, onShowLogin, onShowRegister, onLogout }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const flags = featureFlags();
  const browse = useBrowseSections();
  const navItems = [{ name: "Matches", path: "/" }, { name: "Series", path: "/series" }, ...browse];
  const closeMobile = () => setMobileMenuOpen(false);
  useCloseOnBack(mobileMenuOpen, closeMobile);
  const openLogin = () => (onShowLogin ? onShowLogin() : navigate("/login"));
  const openRegister = () => (onShowRegister ? onShowRegister() : navigate("/register"));

  // Membership, not account type, decides organization access; the caller
  // resolves `hasOrg`.
  const isHandler = Boolean(user && (user.accountType === "handler" || user.accountType === "organization_admin"));
  const isDashboardActive = location.pathname === "/dashboard";
  const isOrgActive = location.pathname.startsWith("/organization");
  const isMyPlayersActive = location.pathname === "/my-players";
  const isAccountActive = location.pathname === "/account";
  const orgLink = hasOrg ? { to: "/organization", label: "My Organizations" } : { to: "/organization/new", label: "Create Organization" };
  const drawerLink = (active) => (active ? "default" : "outline");
  const headerRef = useHeaderHeightVar();

  return (
    <header ref={headerRef} className="pwa-safe-top bg-card border-b border-border sticky top-0 z-50 shadow-sm">
      {needsVerification(flags, user) && <VerifyBanner user={user} />}
      <div className="page-container py-2 lg:py-3 flex flex-wrap justify-between items-center gap-x-3 gap-y-2">
        <Link
          to="/"
          className="inline-flex min-h-11 items-center gap-2 rounded-ui outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          onClick={closeMobile}
        >
          <Wordmark withEmblemOnTablet />
        </Link>

        <nav aria-label="Main" className="hidden lg:flex flex-wrap items-center gap-1">
          {navItems.map((item) => (
            <LegacyNavLink key={item.name} to={item.path} active={location.pathname === item.path} className="px-2.5">
              {item.name}
            </LegacyNavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {/* Wrapper, not a class on the button: its own inline-flex beats `hidden`. */}
          <span className="hidden lg:inline-flex">
            <InstallAppButton variant="nav" />
          </span>
          <ThemeToggle />
          {user ? (
            <div className="hidden sm:flex items-center gap-1">
              {isHandler && (
                <LegacyNavLink to="/dashboard" active={isDashboardActive}>
                  My Dashboard
                </LegacyNavLink>
              )}
              <LegacyNavLink to="/my-players" active={isMyPlayersActive}>
                My Players
              </LegacyNavLink>
              <LegacyNavLink to={orgLink.to} active={isOrgActive}>
                {orgLink.label}
              </LegacyNavLink>
              <div className="max-w-[10rem] px-2 text-right">
                <div className="truncate text-sm font-semibold text-foreground">{user.name}</div>
                <div className="text-sm text-muted-foreground capitalize">{user.role || "user"}</div>
              </div>
              <LegacyNavLink to="/account" active={isAccountActive} onClick={closeMobile}>
                Account
              </LegacyNavLink>
              <Button size="sm" onClick={onLogout}>Logout</Button>
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-2">
              <Button size="sm" variant="ghost" onClick={openLogin}>Login</Button>
              <Button size="sm" onClick={openRegister}>Join Now</Button>
            </div>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden text-muted-foreground hover:text-foreground [&_svg]:size-6"
            aria-label="Toggle menu"
            aria-expanded={mobileMenuOpen}
          >
            <Icon name={mobileMenuOpen ? "close" : "grid"} />
          </Button>
        </div>
      </div>

      {mobileMenuOpen && (
        <>
          <div className="fixed inset-0 bg-overlay z-40 lg:hidden" onClick={closeMobile} />
          <div className="pwa-drawer lg:hidden fixed left-0 right-0 z-50 bg-card border-b border-border shadow-xl overflow-y-auto">
            <nav className="flex flex-col p-4 gap-1">
              {navItems.map((item) => (
                <LegacyNavLink key={item.name} to={item.path} active={location.pathname === item.path} onClick={closeMobile} className="justify-start">
                  {item.name}
                </LegacyNavLink>
              ))}
            </nav>
            <div className="border-t border-border p-4">
              <InstallAppButton variant="menu" />
              {user ? (
                <div className="space-y-3">
                  <div className="text-center">
                    <div className="text-sm font-semibold text-foreground">{user.name}</div>
                    <div className="text-sm text-muted-foreground capitalize">{user.role || "user"}</div>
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

export default function Header(props) {
  return featureFlags().simpleUi ? <SimpleHeader {...props} /> : <LegacyHeader {...props} />;
}
