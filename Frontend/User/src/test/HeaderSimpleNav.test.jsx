import React, { useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeProvider } from "../context/ThemeContext";
import Header from "../components/Header";
import BottomNav from "../components/BottomNav";
import NavRail from "../components/NavRail";
import MoreSheet from "../components/MoreSheet";
import CommunityConfigContext from "../community/CommunityConfigContext";
import { resetCricketProviderStatusCache } from "../hooks/useCricketProviderStatus";

vi.mock("../services/cricApi", () => ({
  getCricketProviderStatus: vi.fn(async () => ({ configured: false })),
}));
vi.mock("../services/communityApi", () => ({
  getCommunityConfig: vi.fn(),
  getFeed: vi.fn(),
}));

const HANDLER = { _id: "u1", name: "Abid", accountType: "organization_admin", emailVerified: true };

/** The navigation as App.jsx mounts it: header, phone bar, tablet rail, one More sheet. */
function Nav({ user, onLogout, liveNow = false }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Header user={user} hasOrg onLogout={onLogout} liveNow={liveNow} />
      <BottomNav user={user} onOpenMore={() => setOpen(true)} moreOpen={open} liveNow={liveNow} />
      <NavRail user={user} onOpenMore={() => setOpen(true)} moreOpen={open} liveNow={liveNow} />
      <MoreSheet open={open} onOpenChange={setOpen} user={user} onLogout={onLogout} />
    </>
  );
}

const renderNav = (user = null, onLogout = () => {}, liveNow = false) =>
  render(
    <ThemeProvider>
      <MemoryRouter>
        <Nav user={user} onLogout={onLogout} liveNow={liveNow} />
      </MemoryRouter>
    </ThemeProvider>
  );

const header = () => screen.getByRole("banner");
// The phone bar's More opens a dialog; the desktop header's More opens a menu.
const moreButtons = () => screen.getAllByRole("button", { name: "More" }).filter((b) => b.getAttribute("aria-haspopup") === "dialog");
const openMore = () => {
  fireEvent.click(moreButtons()[0]);
  return screen.getByRole("dialog", { name: "More" });
};

beforeEach(() => resetCricketProviderStatusCache());
afterEach(() => {
  vi.unstubAllEnvs();
  document.documentElement.classList.remove("has-bottom-nav");
});

// Brand refresh step 3 (docs/brand/03-PLAN.md), after T2.3 and T6.3 (F8).
describe("Navigation with the simple UI", () => {
  it("a phone gets More as the fifth button: the other sections, the theme, Log in / Join", () => {
    renderNav();
    expect(screen.queryByRole("button", { name: "Toggle menu" })).not.toBeInTheDocument();
    // Bottom bar and tablet rail each have their own More button; neither lives in the header.
    expect(moreButtons()).toHaveLength(2);
    expect(within(header()).queryAllByRole("button", { name: "More" }).filter((b) => b.getAttribute("aria-haspopup") === "dialog")).toEqual([]);

    const sheet = openMore();
    const sections = within(within(sheet).getByRole("navigation", { name: "More sections" })).getAllByRole("link");
    expect(sections.map((a) => a.textContent.trim())).toEqual(["Teams", "Players", "Videos", "Rankings"]);
    expect(within(sheet).getByRole("switch", { name: "Dark theme" })).toHaveAttribute("aria-checked", "false");
    expect(within(sheet).getByRole("button", { name: "Log in" })).toBeInTheDocument();
    expect(within(sheet).getByRole("button", { name: "Join" })).toBeInTheDocument();

    fireEvent.click(within(sheet).getByRole("link", { name: /Teams/ }));
    expect(screen.queryByRole("dialog", { name: "More" })).not.toBeInTheDocument();
  });

  it("the theme switch in More turns dark mode on", () => {
    renderNav();
    const sheet = openMore();
    fireEvent.click(within(sheet).getByRole("switch", { name: "Dark theme" }));
    expect(document.documentElement).toHaveClass("dark");
    expect(within(sheet).getByRole("switch", { name: "Dark theme" })).toHaveAttribute("aria-checked", "true");
    fireEvent.click(within(sheet).getByRole("switch", { name: "Dark theme" }));
    expect(document.documentElement).not.toHaveClass("dark");
  });

  it("the desktop header starts with Home, Matches and Tournaments, then Teams and Players", () => {
    renderNav();
    const links = within(within(header()).getByRole("navigation", { name: "Main" })).getAllByRole("link");
    expect(links.map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["Home", "/"],
      ["Matches", "/live"],
      ["Tournaments", "/tournaments"],
      ["Teams", "/teams"],
      ["Players", "/players"],
    ]);
    expect(within(header()).getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    expect(screen.queryByRole("link", { name: "Series" })).not.toBeInTheDocument();
  });

  it("with the community switched on, Community is a header link and the first row of More", () => {
    render(
      <CommunityConfigContext.Provider value={{ status: "ready", enabled: true, postMode: "auto", refresh: () => {} }}>
        <ThemeProvider>
          <MemoryRouter>
            <Nav user={null} onLogout={() => {}} />
          </MemoryRouter>
        </ThemeProvider>
      </CommunityConfigContext.Provider>
    );
    const links = within(within(header()).getByRole("navigation", { name: "Main" })).getAllByRole("link");
    expect(links.map((a) => a.textContent)).toEqual(["Home", "Matches", "Tournaments", "Community", "Teams", "Players"]);
    expect(within(header()).getByRole("link", { name: "Community" })).toHaveAttribute("href", "/community");

    const sheet = openMore();
    const sections = within(within(sheet).getByRole("navigation", { name: "More sections" })).getAllByRole("link");
    expect(sections.map((a) => a.textContent.trim())).toEqual(["Community", "Teams", "Players", "Videos", "Rankings"]);
  });

  it("signed out, the header offers Log in and Join free", () => {
    renderNav();
    expect(within(header()).getByRole("button", { name: "Log in" })).toBeInTheDocument();
    expect(within(header()).getByRole("button", { name: "Join free" })).toBeInTheDocument();
  });

  it("a club owner sees My club, never the old My Dashboard, and the account in More", () => {
    const onLogout = vi.fn();
    renderNav(HANDLER, onLogout);
    expect(screen.queryByRole("link", { name: "My Dashboard" })).not.toBeInTheDocument();
    expect(within(header()).getByRole("link", { name: "My club" })).toHaveAttribute("href", "/organization");
    expect(within(header()).getByRole("link", { name: "Account, Abid" })).toHaveAttribute("href", "/account");

    const sheet = openMore();
    expect(within(sheet).getByText("Abid")).toBeInTheDocument();
    expect(within(sheet).getByRole("link", { name: "My players" })).toHaveAttribute("href", "/my-players");
    expect(within(sheet).getByRole("link", { name: "Account" })).toHaveAttribute("href", "/account");
    fireEvent.click(within(sheet).getByRole("button", { name: "Log out" }));
    expect(onLogout).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog", { name: "More" })).not.toBeInTheDocument();
  });

  it("VITE_SIMPLE_UI=false keeps the old menu and the My Dashboard link", () => {
    vi.stubEnv("VITE_SIMPLE_UI", "false");
    render(
      <ThemeProvider>
        <MemoryRouter>
          <Header user={HANDLER} hasOrg onLogout={() => {}} />
        </MemoryRouter>
      </ThemeProvider>
    );
    expect(screen.getByRole("button", { name: "Toggle menu" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "More" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "My Dashboard" })).toHaveAttribute("href", "/dashboard");
    expect(screen.getByRole("link", { name: "Series" })).toHaveAttribute("href", "/series");
  });
});

// Brand refresh step 3.5.
describe("Live dot on Matches", () => {
  it("is off when nothing is live", () => {
    renderNav();
    expect(screen.queryAllByTestId("live-dot")).toEqual([]);
  });

  it("marks Matches in the header, the phone bar and the tablet rail, and says so to screen readers", () => {
    renderNav(null, () => {}, true);
    const matchLinks = screen.getAllByRole("link", { name: /^Matches\s*, live now$/ });
    expect(matchLinks).toHaveLength(3);
    matchLinks.forEach((link) => expect(within(link).getByTestId("live-dot")).toBeInTheDocument());
    // Only Matches carries it.
    expect(screen.getAllByTestId("live-dot")).toHaveLength(3);
  });
});

// Brand refresh step 3.6: the match tabs stick under the header, not behind it.
describe("Header height for sticky bars", () => {
  it("publishes its height as --app-header-h and removes it when it goes", () => {
    const { unmount } = renderNav();
    expect(document.documentElement.style.getPropertyValue("--app-header-h")).toMatch(/^\d+px$/);
    unmount();
    expect(document.documentElement.style.getPropertyValue("--app-header-h")).toBe("");
  });
});
