import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Live from "../pages/Live";
import { AGE_GROUPS, ageGroupFromSearchParams } from "../components/AgeFilter";
import { groupByTournament, tournamentOf, whenText } from "../pages/live/SimpleMatches";
import { api } from "../services/api";

// T8.7 (matches under their tournament) and T8.3 (age chips) on /live, with
// the simple UI. Live.test.jsx pins the old layout.

const flags = vi.hoisted(() => ({ simpleUi: true }));
vi.mock("../config/features", () => ({
  isFeatureEnabled: (name) => Boolean(flags[name]),
  featureFlags: () => ({ ...flags }),
  default: {},
}));
vi.mock("../services/api", () => ({ api: { get: vi.fn() } }));
vi.mock("../services/socket", () => ({ initSocket: () => ({ on: vi.fn(), off: vi.fn() }) }));
vi.mock("../components/LiveNavbar", () => ({ default: () => <nav aria-label="Live sections" /> }));
vi.mock("../components/cricapi/LiveMatchesSection", () => ({ default: () => null }));
vi.mock("../components/LocationFilters", () => ({ default: () => null, locationQueryFromSearchParams: () => ({}) }));

const at = (days, hour = 12) => {
  const date = new Date();
  date.setHours(hour, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return date.toISOString();
};

const opl = { _id: "t-opl", name: "Orangi Premier League", slug: "orangi-premier-league" };
const schools = { _id: "t-sch", name: "Karachi Schools Cup" };
const baldia = { _id: "bal", name: "Baldia Zalmi", shortName: "BAL" };
const khan = { _id: "kha", name: "Khan Associates", shortName: "KHA" };
const city = { _id: "cit", name: "City School", shortName: "CS" };
const grammar = { _id: "gra", name: "Grammar School", shortName: "GS" };

const liveOpl = {
  _id: "m-live",
  status: "live",
  tournament: opl,
  matchNumber: 3,
  venue: "Orangi Ground",
  startAt: at(0, 9),
  teams: [baldia, khan],
  innings: [{ team: khan, runs: 142, wickets: 6, overs: 18, balls: 110 }],
  result: { description: "Stale draft line" },
};
const resultSchools = {
  _id: "m-done",
  status: "completed",
  source: "manual",
  tournament: schools,
  stageLabel: "Final",
  venue: "KPT Ground",
  startAt: at(-1),
  teams: [city, grammar],
  innings: [
    { team: grammar, runs: 120, wickets: 9, overs: 20, balls: 120 },
    { team: city, runs: 121, wickets: 4, overs: 17, balls: 104 },
  ],
  result: { description: "City School won by 6 wickets" },
};
const nextOpl = {
  _id: "m-next",
  status: "upcoming",
  tournament: opl,
  matchNumber: 4,
  venue: "Orangi Ground",
  startAt: at(1, 15),
  teams: [khan, baldia],
  innings: [],
};
const friendly = { _id: "m-friendly", status: "upcoming", startAt: at(0, 16), teams: [baldia, city], innings: [] };

function Url() {
  const { search } = useLocation();
  return <output data-testid="url">{search}</output>;
}

const renderLive = (matches, entry = "/live") => {
  api.get.mockResolvedValue({ data: matches });
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <Live />
      <Url />
    </MemoryRouter>
  );
};

const group = (name) => screen.getByRole("heading", { level: 2, name }).closest("section");
const tab = (name) => within(screen.getByRole("group", { name: "Show matches" })).getByRole("button", { name });
const ageChips = () => within(screen.getByRole("group", { name: "Age" })).getAllByRole("button");

beforeEach(() => {
  flags.simpleUi = true;
  api.get.mockReset();
});

describe("Matches grouped by tournament (T8.7)", () => {
  it("puts each match under its tournament, with a link to the tournament", async () => {
    renderLive([nextOpl, resultSchools, liveOpl]);

    expect(await screen.findByRole("heading", { level: 1, name: "Matches" })).toBeInTheDocument();
    // The tournament with a live match comes first.
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Orangi Premier League",
      "Karachi Schools Cup",
    ]);
    expect(within(group("Orangi Premier League")).getByRole("link", { name: "View tournament: Orangi Premier League" })).toHaveAttribute(
      "href",
      "/series/orangi-premier-league"
    );
    expect(within(group("Karachi Schools Cup")).getByRole("link", { name: /View tournament/ })).toHaveAttribute("href", "/series/t-sch");

    const oplRows = within(group("Orangi Premier League")).getAllByRole("link", { name: /Baldia Zalmi/ });
    expect(oplRows.map((row) => row.getAttribute("href"))).toEqual(["/match/m-live", "/match/m-next"]);
  });

  it("shows the status, match number, ground, date, teams, scores and result", async () => {
    renderLive([liveOpl, resultSchools]);
    await screen.findByRole("heading", { level: 2, name: "Orangi Premier League" });

    const live = within(group("Orangi Premier League")).getByRole("link", { name: /Baldia Zalmi/ });
    expect(within(live).getByText("Live")).toBeInTheDocument();
    expect(within(live).getByText("Match 3 · Orangi Ground · Today")).toBeInTheDocument();
    // The innings belongs to Khan Associates although they are teams[1].
    const khanLine = within(live).getByText("Khan Associates").closest("li");
    expect(within(khanLine).getByText("142/6")).toBeInTheDocument();
    expect(within(khanLine).getByText("(18.2 ov)")).toBeInTheDocument();
    expect(within(within(live).getByText("Baldia Zalmi").closest("li")).getByText("Yet to bat")).toBeInTheDocument();
    // A live match shows no result line, even a stale one.
    expect(within(live).queryByText("Stale draft line")).not.toBeInTheDocument();

    const done = within(group("Karachi Schools Cup")).getByRole("link", { name: /City School/ });
    expect(within(done).getByText("Result")).toBeInTheDocument();
    expect(within(done).getByText("Final · KPT Ground · Yesterday")).toBeInTheDocument();
    expect(within(within(done).getByText("City School").closest("li")).getByText("121/4")).toBeInTheDocument();
    expect(within(done).getByText("City School won by 6 wickets")).toBeInTheDocument();
  });

  it('labels a paper scorecard "Scorecard only" and nothing else', async () => {
    renderLive([liveOpl, resultSchools]);
    await screen.findByRole("heading", { level: 2, name: "Karachi Schools Cup" });
    expect(within(group("Karachi Schools Cup")).getByText("Scorecard only")).toBeInTheDocument();
    expect(within(group("Orangi Premier League")).queryByText("Scorecard only")).not.toBeInTheDocument();
  });

  it("keeps the Live, Upcoming and Results tabs", async () => {
    renderLive([liveOpl, resultSchools, nextOpl]);
    await screen.findByRole("heading", { level: 2, name: "Orangi Premier League" });
    expect(tab("All")).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(tab("Live"));
    expect(tab("Live")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByRole("link", { name: /Baldia Zalmi/ }).map((row) => row.getAttribute("href"))).toEqual(["/match/m-live"]);
    expect(screen.queryByRole("heading", { level: 2, name: "Karachi Schools Cup" })).not.toBeInTheDocument();

    fireEvent.click(tab("Upcoming"));
    const next = screen.getByRole("link", { name: /Khan Associates/ });
    expect(next).toHaveAttribute("href", "/match/m-next");
    expect(within(next).getByText("Upcoming")).toBeInTheDocument();
    expect(within(next).getByText(/^Match 4 · Orangi Ground · Tomorrow, 3:00\sPM$/)).toBeInTheDocument();

    fireEvent.click(tab("Results"));
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["Karachi Schools Cup"]);
  });

  it("collects matches without a tournament under Other matches, without a link", async () => {
    renderLive([friendly]);
    const other = (await screen.findByRole("heading", { level: 2, name: "Other matches" })).closest("section");
    expect(within(other).queryByRole("link", { name: /View tournament/ })).not.toBeInTheDocument();
    expect(within(other).getByRole("link", { name: /Baldia Zalmi/ })).toHaveAttribute("href", "/match/m-friendly");
  });

  it("explains an empty tab instead of leaving it blank", async () => {
    renderLive([resultSchools]);
    await screen.findByRole("heading", { level: 2, name: "Karachi Schools Cup" });
    fireEvent.click(tab("Live"));
    expect(screen.getByText("No match is being played right now.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse tournaments" })).toHaveAttribute("href", "/tournaments");
  });

  it("treats a match whose toss is done as live", async () => {
    renderLive([{ ...nextOpl, status: "toss_done", startAt: at(0) }]);
    await screen.findByRole("heading", { level: 2, name: "Orangi Premier League" });
    fireEvent.click(tab("Live"));
    expect(screen.getByText("Toss done")).toBeInTheDocument();
  });

  it("leaves out the old section bar", async () => {
    renderLive([liveOpl]);
    await screen.findByRole("heading", { level: 1, name: "Matches" });
    expect(screen.queryByRole("navigation", { name: "Live sections" })).not.toBeInTheDocument();
  });
});

describe("Age chips on Matches (T8.3)", () => {
  it("shows one row of age chips, All ages pressed", async () => {
    renderLive([]);
    await screen.findByRole("heading", { level: 1, name: "Matches" });
    expect(ageChips().map((chip) => chip.textContent)).toEqual(AGE_GROUPS.map((age) => age.label));
    expect(ageChips().filter((chip) => chip.getAttribute("aria-pressed") === "true").map((chip) => chip.textContent)).toEqual(["All ages"]);
  });

  it("a chip sets ?ageGroup= and reloads the matches with that filter; All ages clears it", async () => {
    renderLive([], "/live?orgType=school");
    await screen.findByRole("heading", { level: 1, name: "Matches" });
    expect(api.get).toHaveBeenLastCalledWith("/matches", expect.objectContaining({ params: { orgType: "school" } }));

    fireEvent.click(screen.getByRole("button", { name: "Under-15" }));
    expect(screen.getByTestId("url").textContent).toBe("?orgType=school&ageGroup=U-15");
    await waitFor(() =>
      expect(api.get).toHaveBeenLastCalledWith("/matches", expect.objectContaining({ params: { orgType: "school", ageGroup: "U-15" } }))
    );

    fireEvent.click(screen.getByRole("button", { name: "All ages" }));
    expect(screen.getByTestId("url").textContent).toBe("?orgType=school");
    await waitFor(() => expect(api.get).toHaveBeenLastCalledWith("/matches", expect.objectContaining({ params: { orgType: "school" } })));
  });

  it("opens with the age from a shared link", async () => {
    renderLive([], "/live?ageGroup=U-19");
    await screen.findByRole("heading", { level: 1, name: "Matches" });
    expect(screen.getByRole("button", { name: "Under-19" })).toHaveAttribute("aria-pressed", "true");
    expect(api.get).toHaveBeenCalledWith("/matches", expect.objectContaining({ params: { ageGroup: "U-19" } }));
    // Nothing found for a filter is not "no matches yet".
    expect(screen.getByText("No matches for these filters.")).toBeInTheDocument();
  });

  it("says there are no matches yet when nothing is filtered", async () => {
    renderLive([]);
    expect(await screen.findByText("No matches yet. Check back soon.")).toBeInTheDocument();
  });

  it("reads only known age groups from the URL", () => {
    const read = (search) => ageGroupFromSearchParams(new URLSearchParams(search));
    expect(read("ageGroup=U-15")).toBe("U-15");
    expect(read("ageGroup=all")).toBe("");
    expect(read("ageGroup=U-21")).toBe("");
    expect(read("ageGroup=U-15,Open,U-15,bad")).toBe("U-15,Open");
  });
});

describe("VITE_SIMPLE_UI=false", () => {
  it("keeps the old page: no groups, no age chips, no age filter sent", async () => {
    flags.simpleUi = false;
    renderLive([liveOpl], "/live?ageGroup=U-15");
    expect(await screen.findByRole("heading", { name: "Live Now" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Live sections" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Age" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 2, name: "Orangi Premier League" })).not.toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith("/matches", expect.objectContaining({ params: {} }));
  });
});

describe("grouping helpers", () => {
  it("names a group by its tournament, then its series, then Other matches", () => {
    expect(tournamentOf({ tournament: opl })).toEqual({ key: "t-opl", name: "Orangi Premier League", to: "/series/orangi-premier-league" });
    expect(tournamentOf({ tournament: "t-raw", series: "Raw Cup" })).toEqual({ key: "t-raw", name: "Raw Cup", to: "/series/t-raw" });
    expect(tournamentOf({ series: "Old Series" })).toEqual({ key: "series:Old Series", name: "Old Series", to: null });
    expect(tournamentOf({})).toEqual({ key: "", name: "Other matches", to: null });
  });

  it("keeps groups in the order their first match appears", () => {
    const groups = groupByTournament([liveOpl, resultSchools, nextOpl, friendly]);
    expect(groups.map((g) => [g.name, g.matches.map((m) => m._id)])).toEqual([
      ["Orangi Premier League", ["m-live", "m-next"]],
      ["Karachi Schools Cup", ["m-done"]],
      ["Other matches", ["m-friendly"]],
    ]);
  });

  it("gives a date to any match and a time to one still to start", () => {
    const now = new Date(2026, 10, 29, 10, 0);
    expect(whenText({ status: "completed", startAt: new Date(2026, 10, 22, 14, 0).toISOString() }, now)).toBe("Sun 22 Nov");
    expect(whenText({ status: "upcoming", startAt: new Date(2026, 10, 29, 14, 30).toISOString() }, now)).toMatch(/^Today, 2:30\sPM$/);
    expect(whenText({ status: "live" }, now)).toBe("");
  });
});
