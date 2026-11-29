import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeProvider } from "../context/ThemeContext";
import Teams from "../pages/Teams";
import SeriesList from "../pages/SeriesList";
import { api } from "../services/api";
import { resetCricketProviderStatusCache } from "../hooks/useCricketProviderStatus";

// T8.3: the age chips on Teams and Tournaments (Matches is LiveByTournament.test.jsx).

const flags = vi.hoisted(() => ({ simpleUi: true }));
vi.mock("../config/features", () => ({
  isFeatureEnabled: (name) => Boolean(flags[name]),
  featureFlags: () => ({ ...flags }),
  default: {},
}));
vi.mock("../services/api", () => ({ api: { get: vi.fn() } }));
vi.mock("../services/cricApi", () => ({ getCricketProviderStatus: vi.fn(async () => ({ configured: false })) }));
vi.mock("../components/LocationFilters", () => ({ default: () => null, locationQueryFromSearchParams: () => ({}) }));

function Url() {
  const { search } = useLocation();
  return <output data-testid="url">{search}</output>;
}

const renderAt = (page, entry) =>
  render(
    <ThemeProvider>
      <MemoryRouter initialEntries={[entry]}>
        {page}
        <Url />
      </MemoryRouter>
    </ThemeProvider>
  );

const lastParams = (url) => {
  const calls = api.get.mock.calls.filter(([called]) => called === url);
  return calls.at(-1)?.[1]?.params;
};

beforeEach(() => {
  flags.simpleUi = true;
  resetCricketProviderStatusCache();
  api.get.mockReset();
  api.get.mockImplementation((url) => {
    if (url === "/international/status") return Promise.resolve({ data: { data: null } });
    return Promise.resolve({ data: [] });
  });
});

describe("Teams age chips", () => {
  it("sit under the level chips and filter the teams by ?ageGroup=", async () => {
    renderAt(<Teams />, "/teams");
    await waitFor(() => expect(lastParams("/teams")).toBeDefined());
    expect(lastParams("/teams")).not.toHaveProperty("ageGroup");

    const ages = screen.getByRole("group", { name: "Age" });
    fireEvent.click(within(ages).getByRole("button", { name: "Under-17" }));
    expect(screen.getByTestId("url").textContent).toBe("?ageGroup=U-17");
    await waitFor(() => expect(lastParams("/teams")).toMatchObject({ ageGroup: "U-17" }));
  });

  it("open with the age from a shared link", async () => {
    renderAt(<Teams />, "/teams?ageGroup=Open");
    await waitFor(() => expect(lastParams("/teams")).toMatchObject({ ageGroup: "Open" }));
    expect(screen.getByRole("button", { name: "Open age" })).toHaveAttribute("aria-pressed", "true");
  });

  it("are not there, and send nothing, with VITE_SIMPLE_UI=false", async () => {
    flags.simpleUi = false;
    renderAt(<Teams />, "/teams?ageGroup=U-15");
    await waitFor(() => expect(lastParams("/teams")).toBeDefined());
    expect(lastParams("/teams")).not.toHaveProperty("ageGroup");
    expect(screen.queryByRole("group", { name: "Age" })).not.toBeInTheDocument();
  });
});

describe("Tournaments age chips", () => {
  it("filter both tournaments and events by ?ageGroup=", async () => {
    renderAt(<SeriesList />, "/tournaments?orgType=school");
    await waitFor(() => expect(lastParams("/tournaments")).toBeDefined());
    expect(lastParams("/tournaments")).not.toHaveProperty("ageGroup");

    fireEvent.click(within(screen.getByRole("group", { name: "Age" })).getByRole("button", { name: "Under-15" }));
    expect(screen.getByTestId("url").textContent).toBe("?orgType=school&ageGroup=U-15");
    await waitFor(() => expect(lastParams("/tournaments")).toEqual({ limit: 100, orgType: "school", ageGroup: "U-15" }));
    expect(lastParams("/events")).toEqual({ limit: 100, ageGroup: "U-15" });
  });

  it("are not there, and send nothing, with VITE_SIMPLE_UI=false", async () => {
    flags.simpleUi = false;
    renderAt(<SeriesList />, "/tournaments?ageGroup=U-15");
    await waitFor(() => expect(lastParams("/tournaments")).toBeDefined());
    expect(lastParams("/tournaments")).toEqual({ limit: 100 });
    expect(lastParams("/events")).toEqual({ limit: 100 });
    expect(screen.queryByRole("group", { name: "Age" })).not.toBeInTheDocument();
  });
});
