import React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Icon } from "@shared/ui/icons";
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle } from "@shared/ui/shadcn";
import InstallAppButton from "./InstallAppButton";
import { useBrowseSections } from "./siteSections";
import { useTheme } from "../context/ThemeContext";

// "More" on phones and tablets (bottom bar / rail): the sections that are not
// one of the five places, the theme, the account, and installing the app.
// A bottom sheet on phones, a centred dialog from 640px (kit Dialog).

function Row({ to, onClick, current, icon, children }) {
  return (
    <Link
      to={to}
      onClick={onClick}
      aria-current={current ? "page" : undefined}
      className="flex min-h-14 items-center gap-3 rounded-ui px-2 text-lg font-semibold text-foreground outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
    >
      {icon ? <Icon name={icon} className="text-muted-foreground" /> : null}
      <span className="flex-1">{children}</span>
      <Icon name="chevron" className="text-muted-foreground" />
    </Link>
  );
}

const SECTION_ICONS = {
  "/teams": "users",
  "/players": "user",
  "/community": "message",
  "/highlights": "video",
  "/cricket-news": "news",
  "/videos": "play",
  "/rankings": "medal",
  "/international": "globe",
};

export default function MoreSheet({ open, onOpenChange, user, onLogout }) {
  const location = useLocation();
  const navigate = useNavigate();
  const browse = useBrowseSections();
  const { theme, toggleTheme } = useTheme();
  const close = () => onOpenChange(false);
  const dark = theme === "dark";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* The Close button below replaces the corner X: one Close, not two. */}
      <DialogContent showClose={false} aria-describedby={undefined}>
        <DialogHeader className="pr-0">
          <DialogTitle>More</DialogTitle>
        </DialogHeader>

        <nav aria-label="More sections">
          <ul className="divide-y divide-border">
            {browse.map((item) => (
              <li key={item.name}>
                <Row to={item.path} onClick={close} current={location.pathname === item.path} icon={SECTION_ICONS[item.path]}>
                  {item.name}
                </Row>
              </li>
            ))}
          </ul>
        </nav>

        {/* Theme lives here, not in the top bar (03-UI-UX §4: one button, in settings). */}
        <button
          type="button"
          role="switch"
          aria-checked={dark}
          onClick={toggleTheme}
          className="flex min-h-14 w-full items-center gap-3 rounded-ui border border-border px-3 text-left text-lg font-semibold text-foreground outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Icon name={dark ? "moon" : "sun"} className="text-muted-foreground" />
          <span className="flex-1">Dark theme</span>
          <span
            aria-hidden="true"
            className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${dark ? "bg-primary" : "bg-input"}`}
          >
            <span className={`absolute top-1 size-5 rounded-full bg-card border border-border transition-transform ${dark ? "translate-x-6" : "translate-x-1"}`} />
          </span>
        </button>

        <div className="grid gap-3">
          {user ? (
            <>
              <p className="text-base text-muted-foreground">
                Signed in as <strong className="text-foreground">{user.name}</strong>
              </p>
              <Button asChild variant="outline" size="lg" className="w-full">
                <Link to="/my-players" onClick={close}>My players</Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="w-full">
                <Link to="/account" onClick={close}>Account</Link>
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="w-full"
                onClick={() => {
                  close();
                  onLogout?.();
                }}
              >
                <Icon name="logout" />
                Log out
              </Button>
            </>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <Button
                variant="outline"
                size="lg"
                onClick={() => {
                  close();
                  navigate("/login");
                }}
              >
                Log in
              </Button>
              <Button
                size="lg"
                onClick={() => {
                  close();
                  navigate("/register");
                }}
              >
                Join
              </Button>
            </div>
          )}
          <InstallAppButton variant="menu" />
          <Button variant="secondary" size="lg" className="w-full" onClick={close}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
