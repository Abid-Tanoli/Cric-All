import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import LevelFilter, { LEVELS } from "../components/LevelFilter";
import Live from "../pages/Live";
import { api } from "../services/api";

const flags = vi.hoisted(() => ({ simpleUi: true }));
vi.mock("../config/features", () => ({
  isFeatureEnabled: (name) => Boolean(flags[name]),
  featureFlags: () => ({ ...flags }),
  default: {},
}));
vi.mock("../services/api", () => ({ api: { get: vi.fn() } }));
vi.mock("../services/socket", () => ({ initSocket: () => ({ on: vi.fn(), off: vi.fn() }) }));
vi.mock("../components/LiveNavbar", () => ({ default: () => null }));
vi.mock("../components/cricapi/LiveMatchesSection", () => ({ default: () => null }));
vi.mock("../components/LocationFilters", () => ({ default: () => null, locationQueryFromSearchParams: () => ({}) }));

function Url() {
  const { search } = useLocation();
  return <output data-testid="url">{search}</output>;
}

const renderFilter = (entry = "/live", props = {}) =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <LevelFilter {...props} />
      <Url />
    </MemoryRouter>
  );

const chips = () => within(screen.getByRole("group", { name: "Level" })).getAllByRole("button");
const pressed = () => chips().filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.textContent);

beforeEach(() => {
  flags.simpleUi = true;
  api.get.mockReset().mockResolvedValue({ data: [] });
});

// T8.1 / docs/product/10-LOCAL-BROWSE.md §3.2.
describe("Level chips", () => {
  it("shows the local levels as one row of chips, All pressed", () => {
    renderFilter();
    expect(chips().map((b) => b.textContent)).toEqual(LEVELS.map((l) => l.label));
    expect(pressed()).toEqual(["All"]);
  });

  it("a chip sets ?orgType= (the API filter) and All clears it", () => {
    renderFilter("/live?tab=results");
    fireEvent.click(screen.getByRole("button", { name: "Schools" }));
    expect(screen.getByTestId("url").textContent).toBe("?tab=results&orgType=school");
    expect(pressed()).toEqual(["Schools"]);
    fireEvent.click(screen.getByRole("button", { name: "All" }));
    expect(screen.getByTestId("url").textContent).toBe("?tab=results");
  });

  it("opens with the level from a shared link", () => {
    renderFilter("/live?orgType=registered_club");
    expect(pressed()).toEqual(["Registered clubs"]);
  });

  it("takes a page's own options (Teams lists the types it has)", () => {
    renderFilter("/teams", { ariaLabel: "Level", options: [{ value: "school", label: "School", icon: "school" }] });
    expect(chips().map((b) => b.textContent)).toEqual(["All", "School"]);
  });

  it("VITE_SIMPLE_UI=false keeps the old select", () => {
    flags.simpleUi = false;
    renderFilter();
    expect(screen.getByLabelText("Organization type")).toHaveProperty("tagName", "SELECT");
    expect(screen.queryByRole("group", { name: "Level" })).not.toBeInTheDocument();
  });

  it("on /live a chip reloads the matches for that level", async () => {
    render(
      <MemoryRouter initialEntries={["/live"]}>
        <Live />
      </MemoryRouter>
    );
    await waitFor(() => expect(api.get).toHaveBeenCalledWith("/matches", expect.anything()));
    fireEvent.click(screen.getByRole("button", { name: "Universities" }));
    await waitFor(() =>
      expect(api.get).toHaveBeenLastCalledWith("/matches", expect.objectContaining({ params: expect.objectContaining({ orgType: "university" }) }))
    );
  });
});
