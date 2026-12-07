import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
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

const select = () => screen.getByRole("combobox", { name: "Level" });
const optionLabels = () => Array.from(select().options).map((o) => o.textContent);
const chosen = () => select().selectedOptions[0].textContent;

beforeEach(() => {
  flags.simpleUi = true;
  api.get.mockReset().mockResolvedValue({ data: [] });
});

// T8.1 / docs/product/10-LOCAL-BROWSE.md §3.2. Brand refresh: one compact select.
describe("Level select", () => {
  it("lists the local levels after All levels, and starts on All levels", () => {
    renderFilter();
    expect(optionLabels()).toEqual(["All levels", ...LEVELS.slice(1).map((l) => l.label)]);
    expect(chosen()).toBe("All levels");
    expect(select()).not.toHaveAttribute("data-active");
  });

  it("a choice sets ?orgType= (the API filter) and All levels clears it", () => {
    renderFilter("/live?tab=results");
    fireEvent.change(select(), { target: { value: "school" } });
    expect(screen.getByTestId("url").textContent).toBe("?tab=results&orgType=school");
    expect(chosen()).toBe("Schools");
    expect(select()).toHaveAttribute("data-active", "true");
    fireEvent.change(select(), { target: { value: "" } });
    expect(screen.getByTestId("url").textContent).toBe("?tab=results");
  });

  it("opens with the level from a shared link", () => {
    renderFilter("/live?orgType=registered_club");
    expect(chosen()).toBe("Registered clubs");
  });

  it("takes a page's own options (Teams lists the types it has)", () => {
    renderFilter("/teams", { ariaLabel: "Level", options: [{ value: "school", label: "School", icon: "school" }] });
    expect(optionLabels()).toEqual(["All levels", "School"]);
  });

  it("VITE_SIMPLE_UI=false keeps the old select", () => {
    flags.simpleUi = false;
    renderFilter();
    expect(screen.getByLabelText("Organization type")).toHaveProperty("tagName", "SELECT");
    expect(screen.queryByRole("combobox", { name: "Level" })).not.toBeInTheDocument();
  });

  it("on /live a choice reloads the matches for that level", async () => {
    render(
      <MemoryRouter initialEntries={["/live"]}>
        <Live />
      </MemoryRouter>
    );
    await waitFor(() => expect(api.get).toHaveBeenCalledWith("/matches", expect.anything()));
    fireEvent.change(screen.getByRole("combobox", { name: "Level" }), { target: { value: "university" } });
    await waitFor(() =>
      expect(api.get).toHaveBeenLastCalledWith("/matches", expect.objectContaining({ params: expect.objectContaining({ orgType: "university" }) }))
    );
  });

  it("Clear filters appears once a filter is on and removes it", async () => {
    render(
      <MemoryRouter initialEntries={["/live?orgType=school"]}>
        <Live />
        <Url />
      </MemoryRouter>
    );
    fireEvent.click(await screen.findByRole("button", { name: "Clear filters" }));
    expect(screen.getByTestId("url").textContent).toBe("");
    expect(screen.queryByRole("button", { name: "Clear filters" })).not.toBeInTheDocument();
  });
});
