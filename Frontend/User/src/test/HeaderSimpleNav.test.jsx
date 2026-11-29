import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeProvider } from "../context/ThemeContext";
import Header from "../components/Header";
import { resetCricketProviderStatusCache } from "../hooks/useCricketProviderStatus";

vi.mock("../services/cricApi", () => ({
  getCricketProviderStatus: vi.fn(async () => ({ configured: false })),
}));
vi.mock("../services/communityApi", () => ({
  getCommunityConfig: vi.fn(),
  getFeed: vi.fn(),
}));

const HANDLER = { _id: "u1", name: "Abid", accountType: "organization_admin", emailVerified: true };

const renderHeader = (user = null, onLogout = () => {}) =>
  render(
    <ThemeProvider>
      <MemoryRouter>
        <Header user={user} hasOrg onLogout={onLogout} />
      </MemoryRouter>
    </ThemeProvider>
  );

const openMore = () => {
  fireEvent.click(screen.getByRole("button", { name: "More" }));
  return screen.getByRole("dialog", { name: "More" });
};

beforeEach(() => resetCricketProviderStatusCache());
afterEach(() => vi.unstubAllEnvs());

// T2.3 (03-UI-UX.md §5) and T6.3 (F8).
describe("Header with the simple UI", () => {
  it("a phone gets one More sheet with the other sections, and Log in / Join", () => {
    renderHeader();
    expect(screen.queryByRole("button", { name: "Toggle menu" })).not.toBeInTheDocument();
    const sheet = openMore();
    const sections = within(within(sheet).getByRole("navigation", { name: "More sections" })).getAllByRole("link");
    expect(sections.map((a) => a.textContent.replace("›", "").trim())).toEqual(["Teams", "Players", "Videos", "Rankings"]);
    expect(within(sheet).getByRole("button", { name: "Log in" })).toBeInTheDocument();
    expect(within(sheet).getByRole("button", { name: "Join" })).toBeInTheDocument();

    fireEvent.click(within(sheet).getByRole("link", { name: /Teams/ }));
    expect(screen.queryByRole("dialog", { name: "More" })).not.toBeInTheDocument();
  });

  it("the desktop header starts with Home, Matches and Tournaments", () => {
    renderHeader();
    for (const [name, href] of [["Home", "/"], ["Matches", "/live"], ["Tournaments", "/tournaments"]]) {
      expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);
    }
    expect(screen.queryByRole("link", { name: "Series" })).not.toBeInTheDocument();
  });

  it("a club owner sees My club, never the old My Dashboard", () => {
    const onLogout = vi.fn();
    renderHeader(HANDLER, onLogout);
    expect(screen.queryByRole("link", { name: "My Dashboard" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "My club" })).toHaveAttribute("href", "/organization");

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
    renderHeader(HANDLER);
    expect(screen.getByRole("button", { name: "Toggle menu" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "More" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "My Dashboard" })).toHaveAttribute("href", "/dashboard");
    expect(screen.getByRole("link", { name: "Series" })).toHaveAttribute("href", "/series");
  });
});
