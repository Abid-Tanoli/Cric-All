import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route, useLocation } from "react-router-dom";
import TournamentHub from "../pages/tournament/TournamentHub";
import FixturesTab from "../pages/tournament/tabs/FixturesTab";
import PhotosTab from "../pages/tournament/tabs/PhotosTab";
import StatsTab from "../pages/tournament/tabs/StatsTab";
import { api } from "../services/api";

// ---------------------------------------------------------------------------
// Hub routing, deep links and fallbacks.
//
// The hub is mounted under /series/:seriesId (plus /:tab and /articles/:slug).
// These tests drive it through a real MemoryRouter the same way App.jsx does,
// so the deep-link contract is exercised end to end.
// ---------------------------------------------------------------------------

vi.mock("../services/api", () => ({ api: { get: vi.fn() } }));

const { handlers } = vi.hoisted(() => ({ handlers: {} }));
vi.mock("../services/socket", () => ({
  initSocket: () => ({ on: (event, fn) => { handlers[event] = fn; }, off: () => {} }),
  getSocket: () => null,
  joinMatchRoom: () => {},
  leaveMatchRoom: () => {},
  disconnectSocket: () => {},
}));

// What the API client rejects with (services/api.js keeps the response on it).
const apiError = (status) => Object.assign(new Error(`status ${status}`), { response: { status } });

const TOURNAMENT_ID = "a".repeat(24);

const alphas = { _id: "team-a", name: "Alpha CC", shortName: "ALP" };
const betas = { _id: "team-b", name: "Beta CC", shortName: "BET" };

const tournament = {
  _id: TOURNAMENT_ID,
  name: "Premier Cup",
  type: "league",
  status: "live",
  venue: "Oval",
  startDate: "2026-01-01T00:00:00.000Z",
  endDate: "2026-02-01T00:00:00.000Z",
  logo: "",
  teams: [alphas, betas],
  matches: [
    { _id: "m1", status: "live", teams: [alphas, betas], venue: "Oval", group: "Group A", matchNumber: 1 },
    { _id: "m2", status: "completed", teams: [alphas, betas], venue: "Oval", group: "Group A", matchNumber: 2, result: { description: "Alpha won by 5 wickets" } },
  ],
};

const content = {
  tournamentId: TOURNAMENT_ID,
  visibility: {},
  counts: { matches: 2, photos: 1, videos: 1, articles: 1 },
  overview: { shortDescription: "A short description", city: "Mumbai" },
};

const standings = {
  rows: [{ team: alphas, matchesPlayed: 2, won: 1, lost: 1, points: 2, netRunRate: 0.5, form: ["W", "L"] }],
};

const stats = {
  empty: false,
  topRunScorers: [{ playerId: "p1", name: "Runny Raja", team: "Alpha CC", runs: 120 }],
  topWicketTakers: [{ playerId: "p2", name: "Wicky Waqar", team: "Alpha CC", wickets: 7 }],
  topFielders: [],
  boundaryMeter: { sixes: 3, fours: 9, mostSixes: [], mostFours: [] },
  highestScores: [],
  bestBowling: [],
  bestStrikeRates: [],
  bestEconomy: [],
};

const photos = [{ _id: "ph1", url: "https://cdn.example/x.jpg", caption: "Trophy" }];
const videos = [{ _id: "v1", provider: "youtube", videoId: "abc123", caption: "Highlights" }];
const articles = [{ _id: "ar1", slug: "season-preview", title: "Season Preview", excerpt: "Exciting season ahead" }];
const article = { _id: "ar1", slug: "season-preview", title: "Season Preview", body: "Full body text" };

function mockApi(overrides = {}) {
  const opts = {
    tournament,
    content,
    standings,
    stats,
    squad: [],
    fixtures: [],
    photos,
    videos,
    articles,
    article,
    ...overrides,
  };

  api.get.mockImplementation((url) => {
    if (typeof url !== "string") return Promise.reject(new Error(`bad url ${url}`));
    if (url.includes("/articles/")) return Promise.resolve({ data: { article: opts.article } });
    if (url.endsWith("/articles")) return Promise.resolve({ data: { items: opts.articles } });
    if (url.endsWith("/photos")) return Promise.resolve({ data: { items: opts.photos } });
    if (url.endsWith("/videos")) return Promise.resolve({ data: { items: opts.videos } });
    if (url.endsWith("/content")) return Promise.resolve({ data: opts.content });
    if (url.endsWith("/standings")) return Promise.resolve({ data: opts.standings });
    if (url.endsWith("/stats")) return Promise.resolve({ data: opts.stats });
    if (url.endsWith("/squad")) return Promise.resolve({ data: opts.squad });
    if (url.endsWith("/fixtures")) return Promise.resolve({ data: opts.fixtures });
    if (/^\/tournaments\/[a-f0-9]{24}$/i.test(url)) return Promise.resolve({ data: opts.tournament });
    return Promise.reject(new Error(`unexpected url ${url}`));
  });
}

function LocationProbe() {
  const location = useLocation();
  return <span data-testid="location">{location.pathname}</span>;
}

function renderHub(initialPath) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <LocationProbe />
      <Routes>
        <Route path="/series/:seriesId" element={<TournamentHub />} />
        <Route path="/series/:seriesId/articles/:slug" element={<TournamentHub />} />
        <Route path="/series/:seriesId/:tab" element={<TournamentHub />} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  api.get.mockReset();
  mockApi();
});

describe("TournamentHub routing and deep links", () => {
  it("renders the hub root (Home) with the right sidebar", async () => {
    renderHub(`/series/${TOURNAMENT_ID}`);
    expect(await screen.findByLabelText("Tournament at a glance")).toBeInTheDocument();
    expect(screen.getByTestId("tournament-sidebar")).toBeInTheDocument();
    expect(screen.getByText("Runny Raja")).toBeInTheDocument();
    expect(screen.getByText("Wicky Waqar")).toBeInTheDocument();
  });

  it("renders the Fixtures tab from its deep link", async () => {
    renderHub(`/series/${TOURNAMENT_ID}/fixtures`);
    expect(await screen.findByLabelText("Search fixtures")).toBeInTheDocument();
    expect(screen.getByTestId("match-group-Results")).toBeInTheDocument();
  });

  it("shows the derived ongoing status and the final date in the header", async () => {
    mockApi({
      content: {
        ...content,
        overview: {
          ...content.overview,
          status: "ongoing",
          startDate: "2026-10-11T12:00:00.000Z",
          endDate: "2026-11-01T12:00:00.000Z",
        },
      },
    });
    renderHub(`/series/${TOURNAMENT_ID}`);

    // "ongoing" reads "In progress", the same words as the tournaments list.
    expect(await screen.findByText("In progress")).toBeInTheDocument();
    expect(
      screen.getByText(/October 11, 2026 - November 1, 2026/),
    ).toBeInTheDocument();
  });

  it("renders the Table deep link", async () => {
    renderHub(`/series/${TOURNAMENT_ID}/table`);
    expect(await screen.findByText("NRR")).toBeInTheDocument();
  });

  it("renders the Stats deep link", async () => {
    renderHub(`/series/${TOURNAMENT_ID}/stats`);
    expect(await screen.findByText("Most Runs")).toBeInTheDocument();
  });

  it("renders the Teams deep link", async () => {
    renderHub(`/series/${TOURNAMENT_ID}/teams`);
    expect(await screen.findByText("Team Squads")).toBeInTheDocument();
  });

  it("renders the Photos tab (full width, no sidebar)", async () => {
    renderHub(`/series/${TOURNAMENT_ID}/photos`);
    expect(await screen.findByAltText("Trophy")).toBeInTheDocument();
    expect(screen.queryByTestId("tournament-sidebar")).not.toBeInTheDocument();
  });

  it("renders the Videos tab", async () => {
    renderHub(`/series/${TOURNAMENT_ID}/videos`);
    expect(await screen.findByTitle("Highlights")).toBeInTheDocument();
  });

  it("renders the Articles list and an article deep link", async () => {
    const { unmount } = renderHub(`/series/${TOURNAMENT_ID}/articles`);
    expect(await screen.findByText("Season Preview")).toBeInTheDocument();
    unmount();

    renderHub(`/series/${TOURNAMENT_ID}/articles/season-preview`);
    expect(await screen.findByText("Full body text")).toBeInTheDocument();
  });

  it("shows every registry tab when the tournament has content", async () => {
    renderHub(`/series/${TOURNAMENT_ID}`);
    await screen.findByLabelText("Tournament at a glance");
    expect(screen.getByText(/Fixtures & Results/)).toBeInTheDocument();
    expect(screen.getByText("Table")).toBeInTheDocument();
    expect(screen.getByText("Stats")).toBeInTheDocument();
    expect(screen.getByText("Teams")).toBeInTheDocument();
    expect(screen.getByText("Photos")).toBeInTheDocument();
    expect(screen.getByText("Videos")).toBeInTheDocument();
    expect(screen.getByText("Articles")).toBeInTheDocument();
  });

  it("hides the empty media tabs and redirects their deep links to Home", async () => {
    mockApi({ content: { ...content, counts: { matches: 2, photos: 0, videos: 0, articles: 0 } } });
    renderHub(`/series/${TOURNAMENT_ID}/photos`);

    await waitFor(() =>
      expect(screen.getByTestId("location").textContent).toBe(`/series/${TOURNAMENT_ID}`)
    );
    expect(await screen.findByLabelText("Tournament at a glance")).toBeInTheDocument();
    expect(screen.queryByText("Photos")).not.toBeInTheDocument();
    expect(screen.queryByText("Videos")).not.toBeInTheDocument();
    expect(screen.queryByText("Articles")).not.toBeInTheDocument();
  });

  it("falls back to the fixtures endpoint when the document carries no matches", async () => {
    mockApi({
      tournament: { ...tournament, matches: [] },
      fixtures: [{ _id: "m9", status: "completed", teams: [alphas, betas], result: { description: "Alpha won" } }],
    });
    renderHub(`/series/${TOURNAMENT_ID}/fixtures`);

    expect(await screen.findByTestId("match-group-Results")).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith(`/tournaments/${TOURNAMENT_ID}/fixtures`, expect.anything());
  });

  it("does not hit the fixtures endpoint when the document already has matches", async () => {
    renderHub(`/series/${TOURNAMENT_ID}/fixtures`);
    await screen.findByLabelText("Search fixtures");
    expect(api.get).not.toHaveBeenCalledWith(`/tournaments/${TOURNAMENT_ID}/fixtures`, expect.anything());
  });
});

describe("TournamentHub slug resolution", () => {
  it("resolves a slug through the content endpoint and echoes the real id", async () => {
    renderHub("/series/premier-cup");
    // The name renders in both the breadcrumb and the title heading.
    expect((await screen.findAllByText("Premier Cup")).length).toBeGreaterThan(0);
    expect(api.get).toHaveBeenCalledWith("/tournaments/premier-cup/content", expect.anything());
  });
});

// An Event is what an organization, a handler or an admin makes; its public link
// is /series/<id or slug> too. Older Series records use the same API.
describe("Events and Series on the same page", () => {
  const EVENT_ID = "b".repeat(24);
  const event = {
    _id: EVENT_ID,
    slug: "baldia-cup",
    name: "Baldia Cup",
    eventType: "tri-series",
    format: "T20",
    status: "upcoming",
    venue: "KMC Ground",
    startDate: "2026-12-01T00:00:00.000Z",
    teams: [alphas, betas],
    matches: [],
    pointsTable: [
      { team: betas, matchesPlayed: 1, lost: 1, points: 0, netRunRate: -0.5, seriesForm: ["L"] },
      { team: alphas, matchesPlayed: 1, won: 1, points: 2, netRunRate: 0.5, seriesForm: ["W"] },
    ],
  };
  const played = {
    _id: "em1",
    status: "completed",
    teams: [alphas, betas],
    // The side listed second batted first.
    innings: [
      { team: betas, runs: 120, wickets: 8, balls: 120 },
      { team: alphas, runs: 121, wickets: 5, balls: 110 },
    ],
    result: { description: "Alpha won by 5 wickets" },
  };
  const replies = {
    [EVENT_ID]: event,
    [`${EVENT_ID}/matches`]: { live: [], completed: [played], upcoming: [] },
    [`${EVENT_ID}/stats`]: {
      topRunScorers: [{ playerId: "p1", name: "Runny Raja", team: "Alpha CC", runs: 60 }],
      topWicketTakers: [{ playerId: "p2", name: "Wicky Waqar", team: "Alpha CC", wickets: 3, overs: "4.0", best: "3/18" }],
      topFielders: [{ playerId: "p3", name: "Safe Hands", team: "Alpha CC", catches: 2, stumpings: 0, runOuts: 1 }],
      boundaryMeter: { sixes: 4, fours: 11, mostSixes: [], mostFours: [] },
    },
    [`${EVENT_ID}/squads`]: { teams: [{ team: alphas, name: "Alpha CC", players: [{ _id: "p1", name: "Runny Raja" }] }, { team: betas, name: "Beta CC", players: [] }] },
  };
  // Tournament calls answer 404, /series answers for the event.
  const mockEvent = (overrides = {}) => {
    const all = { ...replies, ...overrides };
    api.get.mockImplementation((url) => {
      const key = url.startsWith("/series/") ? url.slice("/series/".length).replace("baldia-cup", EVENT_ID) : null;
      if (key && all[key] instanceof Error) return Promise.reject(all[key]);
      return key && all[key] ? Promise.resolve({ data: all[key] }) : Promise.reject(apiError(404));
    });
  };

  it("shows an Event with its own type, venue and totals", async () => {
    mockEvent();
    renderHub(`/series/${EVENT_ID}`);
    expect(await screen.findByRole("heading", { level: 1, name: "Baldia Cup" })).toBeInTheDocument();
    expect(screen.getByText(/Tri series/)).toBeInTheDocument();
    expect(screen.getByText("1 match")).toBeInTheDocument();
    expect(screen.getByText(/December 1, 2026 · KMC Ground/)).toBeInTheDocument();
    const tiles = screen.getByLabelText("Tournament at a glance");
    expect(tiles).toHaveTextContent("241");
    expect(tiles).toHaveTextContent("13");
    // Leaders in the side column, as for a tournament.
    expect(screen.getByTestId("tournament-sidebar")).toHaveTextContent("Runny Raja");
  });

  it("opens by slug, the way the lists link to it", async () => {
    mockEvent();
    renderHub("/series/baldia-cup");
    expect(await screen.findByRole("heading", { level: 1, name: "Baldia Cup" })).toBeInTheDocument();
  });

  it("its results name the side that batted", async () => {
    mockEvent();
    renderHub(`/series/${EVENT_ID}/fixtures`);
    const results = await screen.findByTestId("match-group-Results");
    expect(results.textContent).toMatch(/BET120\/8.*ALP121\/5/);
  });

  it("its table is sorted by points and shows the form", async () => {
    mockEvent();
    renderHub(`/series/${EVENT_ID}/table`);
    const rows = (await screen.findByText("NRR")).closest("table").querySelectorAll("tbody tr");
    expect(rows[0]).toHaveTextContent("Alpha CC");
    expect(rows[0]).toHaveTextContent("W");
    expect(rows[1]).toHaveTextContent("Beta CC");
  });

  it("its stats fill the shared tables and leave out lists an Event does not have", async () => {
    mockEvent();
    renderHub(`/series/${EVENT_ID}/stats`);
    const cells = (name) => screen.getAllByText(name).map((el) => el.closest("tr")).find(Boolean);
    expect(await screen.findByText("Most Wickets")).toBeInTheDocument();
    expect(cells("Wicky Waqar")).toHaveTextContent("4.0");
    expect(cells("Wicky Waqar")).toHaveTextContent("3/18");
    expect(cells("Safe Hands").lastElementChild).toHaveTextContent("3");
    expect(screen.queryByText("Highest Scores")).not.toBeInTheDocument();
    expect(screen.queryByText(/Player of the Tournament/)).not.toBeInTheDocument();
  });

  it("a team with no squad is listed as a team, not as an empty squad", async () => {
    mockEvent();
    renderHub(`/series/${EVENT_ID}/teams`);
    expect(await screen.findByText("Team Squads")).toBeInTheDocument();
    expect(screen.queryByText("Squad not announced yet.")).not.toBeInTheDocument();
    const tiles = screen.getByRole("heading", { level: 2, name: "Teams" }).parentElement;
    expect([...tiles.querySelectorAll("a")].map((a) => a.getAttribute("href"))).toEqual(["/teams/team-b"]);
  });

  it("keeps the page when matches, stats or squads fail", async () => {
    mockEvent({
      [EVENT_ID]: { ...event, matches: [played] },
      [`${EVENT_ID}/matches`]: apiError(500),
      [`${EVENT_ID}/stats`]: apiError(500),
      [`${EVENT_ID}/squads`]: apiError(500),
    });
    renderHub(`/series/${EVENT_ID}`);
    expect(await screen.findByLabelText("Tournament at a glance")).toHaveTextContent("1 completed");
    expect(screen.queryByText("Stats")).not.toBeInTheDocument();
  });

  it("a live refresh asks only for the event, and a failed one keeps the page", async () => {
    mockEvent();
    renderHub(`/series/${EVENT_ID}`);
    await screen.findByRole("heading", { level: 1, name: "Baldia Cup" });

    api.get.mockClear();
    api.get.mockImplementation(() => Promise.reject(apiError(503)));
    await act(async () => handlers["match:ballUpdate"]());
    expect(api.get.mock.calls.map(([url]) => url)).toEqual([`/series/${EVENT_ID}`]);
    expect(screen.getByRole("heading", { level: 1, name: "Baldia Cup" })).toBeInTheDocument();
  });
});

describe("a link that is not a tournament", () => {
  it("sends an old link that holds a match id to the match", async () => {
    api.get.mockImplementation((url) =>
      url === `/matches/${TOURNAMENT_ID}` ? Promise.resolve({ data: { _id: TOURNAMENT_ID } }) : Promise.reject(apiError(404)),
    );
    renderHub(`/series/${TOURNAMENT_ID}`);
    await waitFor(() => expect(screen.getByTestId("location").textContent).toBe(`/match/${TOURNAMENT_ID}`));
  });

  it("says so when nothing has that id or slug, with a way back to the list", async () => {
    api.get.mockImplementation(() => Promise.reject(apiError(404)));
    const { unmount } = renderHub(`/series/${TOURNAMENT_ID}`);
    expect(await screen.findByText("Tournament not found")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See all tournaments" })).toHaveAttribute("href", "/tournaments");
    unmount();

    renderHub("/series/no-such-cup");
    expect(await screen.findByText("Tournament not found")).toBeInTheDocument();
  });

  it("offers a retry when the server cannot be reached", async () => {
    api.get.mockImplementation(() => Promise.reject(new Error("Network Error")));
    renderHub(`/series/${TOURNAMENT_ID}`);
    const retry = await screen.findByRole("button", { name: "Try again" });
    expect(screen.queryByText("Tournament not found")).not.toBeInTheDocument();

    mockApi();
    fireEvent.click(retry);
    expect(await screen.findByLabelText("Tournament at a glance")).toBeInTheDocument();
  });
});

describe("tab empty and error states", () => {
  it("Fixtures shows an empty state and a no-match state", async () => {
    const { unmount } = render(
      <MemoryRouter>
        <FixturesTab matches={[]} />
      </MemoryRouter>
    );
    expect(screen.getByText("No fixtures have been scheduled yet.")).toBeInTheDocument();
    unmount();

    render(
      <MemoryRouter>
        <FixturesTab matches={tournament.matches} />
      </MemoryRouter>
    );
    fireEvent.change(screen.getByLabelText("Search fixtures"), { target: { value: "zzzzz" } });
    expect(await screen.findByText("No matches match your filters.")).toBeInTheDocument();
  });

  it("Photos surfaces a load error", async () => {
    api.get.mockImplementation(() => Promise.reject(new Error("network down")));
    render(
      <MemoryRouter>
        <PhotosTab tournamentId={TOURNAMENT_ID} />
      </MemoryRouter>
    );
    expect(await screen.findByText("Could not load photos")).toBeInTheDocument();
  });

  it("Stats shows the empty state before any match is played", () => {
    render(
      <MemoryRouter>
        <StatsTab stats={{ empty: true }} />
      </MemoryRouter>
    );
    expect(screen.getByText("Stats will be available after matches are played.")).toBeInTheDocument();
    expect(screen.getByText("No batting stats available yet")).toBeInTheDocument();
    // A completed match with no ball-by-ball data must not render a 0/0 boundary
    // meter that reads like real figures.
    expect(screen.queryByText("Boundary Meter")).not.toBeInTheDocument();
  });

  it("Stats shows the boundary meter once figures exist", () => {
    render(
      <MemoryRouter>
        <StatsTab stats={{ empty: false, boundaryMeter: { sixes: 3, fours: 9, mostSixes: [], mostFours: [] } }} />
      </MemoryRouter>
    );
    expect(screen.getByText("Boundary Meter")).toBeInTheDocument();
    expect(screen.queryByText("Stats will be available after matches are played.")).not.toBeInTheDocument();
  });
});

describe("article rendering is inert", () => {
  it("renders a malicious title and body as escaped text, never as HTML", async () => {
    mockApi({
      article: {
        _id: "ar9",
        slug: "xss",
        title: "<img src=x onerror=alert(1)>Pwn",
        body: "<script>globalThis.__xss=1</script>body text",
        publishedAt: "2026-01-01T00:00:00.000Z",
      },
    });
    renderHub(`/series/${TOURNAMENT_ID}/articles/xss`);

    expect(
      await screen.findByText("<script>globalThis.__xss=1</script>body text")
    ).toBeInTheDocument();
    // No element was created from the markup, and the script never ran.
    expect(document.querySelector("article script")).toBeNull();
    expect(document.querySelector('img[src="x"]')).toBeNull();
    expect(globalThis.__xss).toBeUndefined();
  });
});
