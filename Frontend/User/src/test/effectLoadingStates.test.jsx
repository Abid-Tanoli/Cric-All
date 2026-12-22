import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import ToastNotifications from "../components/ToastNotifications";
import WagonZone from "../components/WagonZone";
import PartnershipsTab from "../components/PartnershipsTab";
import OrgHome from "../pages/organization/OrgHome";
import ArticleDetail from "../pages/tournament/tabs/ArticleDetail";
import PhotosTab from "../pages/tournament/tabs/PhotosTab";
import LeagueDetails from "../pages/LeagueDetails";
import InternationalMatchDetail from "../pages/InternationalMatchDetail";
import InternationalSeriesDetail from "../pages/InternationalSeriesDetail";
import { api } from "../services/api";
import { listOrgMatches } from "../services/organizationApi";

// Lint PR C (react-hooks/set-state-in-effect and exhaustive-deps) rewrote how
// these screens load: "loading" now follows from which request the data
// belongs to instead of being set at the start of an effect. These tests pin
// what a visitor sees, before and after that change.

vi.mock("../services/api", () => ({ api: { get: vi.fn() } }));
vi.mock("../services/organizationApi", () => ({ listOrgMatches: vi.fn() }));

const socket = { emit: vi.fn(), on: vi.fn(), off: vi.fn() };
vi.mock("../services/socket", () => ({ getSocket: () => socket, initSocket: () => socket }));

const ok = (data) => Promise.resolve({ data });

/** Resolves only when the test says so, to put two answers in a chosen order. */
function deferred() {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function GoTo({ to }) {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => navigate(to)}>
      Go to {to}
    </button>
  );
}

beforeEach(() => {
  api.get.mockReset();
  listOrgMatches.mockReset();
  socket.emit.mockReset();
  socket.on.mockReset();
  socket.off.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("match toasts", () => {
  const event = (n) => ({ type: "four", message: `Event ${n}` });

  it("shows each new event for four seconds, and at most the newest four", () => {
    vi.useFakeTimers();
    const { container, rerender } = render(<ToastNotifications events={[]} />);
    expect(container).toBeEmptyDOMElement();

    let events = [event(1)];
    rerender(<ToastNotifications events={events} />);
    expect(screen.getByText("Event 1")).toBeInTheDocument();

    act(() => vi.advanceTimersByTime(1000));
    events = [...events, event(2)];
    rerender(<ToastNotifications events={events} />);
    expect(screen.getByText("Event 1")).toBeInTheDocument();
    expect(screen.getByText("Event 2")).toBeInTheDocument();

    act(() => vi.advanceTimersByTime(3000));
    expect(screen.queryByText("Event 1")).not.toBeInTheDocument();
    expect(screen.getByText("Event 2")).toBeInTheDocument();

    act(() => vi.advanceTimersByTime(1000));
    expect(container).toBeEmptyDOMElement();

    for (const n of [3, 4, 5, 6, 7]) {
      events = [...events, event(n)];
      rerender(<ToastNotifications events={events} />);
    }
    expect(screen.queryByText("Event 3")).not.toBeInTheDocument();
    for (const n of [4, 5, 6, 7]) expect(screen.getByText(`Event ${n}`)).toBeInTheDocument();

    act(() => vi.advanceTimersByTime(4000));
    expect(container).toBeEmptyDOMElement();
  });

  it("shows only the latest event that was already there when it opened", () => {
    render(<ToastNotifications events={[event(1), event(2)]} />);
    expect(screen.queryByText("Event 1")).not.toBeInTheDocument();
    expect(screen.getByText("Event 2")).toBeInTheDocument();
  });
});

describe("shot zones", () => {
  const runsIn = (label) => screen.getByText(label).nextSibling.textContent;

  it("loads each innings, showing the loading line while it waits", async () => {
    api.get.mockImplementation((url) => ok([{ direction: 0, runs: url.endsWith("/1") ? 4 : 6 }]));
    const { rerender } = render(<WagonZone matchId="m1" innings={0} />);
    expect(screen.getByText("Loading zone data...")).toBeInTheDocument();
    await screen.findByText("Straight");
    expect(runsIn("Straight")).toBe("4");

    rerender(<WagonZone matchId="m1" innings={1} />);
    expect(screen.getByText("Loading zone data...")).toBeInTheDocument();
    await screen.findByText("Straight");
    expect(runsIn("Straight")).toBe("6");
    expect(api.get).toHaveBeenLastCalledWith("/matches/m1/wagon-wheel/2");
  });

  it("shows empty zones when the load fails", async () => {
    api.get.mockRejectedValue(new Error("offline"));
    render(<WagonZone matchId="m1" />);
    await screen.findByText("Straight");
    expect(runsIn("Straight")).toBe("0");
  });

  it("keeps the innings on screen when an older answer arrives late", async () => {
    const first = deferred();
    api.get.mockImplementation((url) => (url.endsWith("/1") ? first.promise : ok([{ direction: 0, runs: 6 }])));
    const { rerender } = render(<WagonZone matchId="m1" innings={0} />);
    rerender(<WagonZone matchId="m1" innings={1} />);
    await screen.findByText("Straight");
    await act(async () => first.resolve({ data: [{ direction: 0, runs: 4 }] }));
    expect(runsIn("Straight")).toBe("6");
  });
});

describe("club home matches", () => {
  const access = { permissions: ["create_match", "score_match", "manage_teams"] };
  const match = (id, a, b) => ({ _id: id, status: "upcoming", teams: [{ name: a }, { name: b }] });
  const show = (org) => (
    <MemoryRouter>
      <OrgHome org={org} access={access} onStartMatch={() => {}} onOpen={() => {}} />
    </MemoryRouter>
  );

  it("loads the club's matches and loads again for another club", async () => {
    listOrgMatches.mockImplementation((orgId) =>
      Promise.resolve({ items: [orgId === "o1" ? match("m1", "Lions", "Tigers") : match("m2", "Hawks", "Owls")] }),
    );
    const { rerender } = render(show({ _id: "o1" }));
    expect(screen.getByText("Loading your matches…")).toBeInTheDocument();
    expect(await screen.findByText("Lions v Tigers")).toBeInTheDocument();

    rerender(show({ _id: "o2" }));
    expect(screen.getByText("Loading your matches…")).toBeInTheDocument();
    expect(await screen.findByText("Hawks v Owls")).toBeInTheDocument();
    expect(screen.queryByText("Lions v Tigers")).not.toBeInTheDocument();
  });

  it("says when there is nothing to score, and shows a failed load", async () => {
    listOrgMatches.mockResolvedValueOnce({ items: [] });
    const { rerender } = render(show({ _id: "o1" }));
    expect(await screen.findByText(/No live or upcoming matches\./)).toBeInTheDocument();

    listOrgMatches.mockRejectedValueOnce(new Error("Server down"));
    rerender(show({ _id: "o2" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Server down");
  });
});

describe("tournament article", () => {
  const show = (slug) => (
    <MemoryRouter>
      <ArticleDetail tournamentId="t1" slug={slug} basePath="/tournaments/t1" />
    </MemoryRouter>
  );

  it("loads the article, loads again for another one, and says when one is missing", async () => {
    api.get.mockImplementation((url) => {
      if (url.endsWith("/a1")) return ok({ article: { title: "Opening day" } });
      if (url.endsWith("/a2")) return ok({ article: { title: "Final report" } });
      return Promise.reject(new Error("Not found"));
    });
    const { rerender } = render(show("a1"));
    expect(screen.getByText("Loading article…")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Opening day" })).toBeInTheDocument();

    rerender(show("a2"));
    expect(screen.getByText("Loading article…")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Final report" })).toBeInTheDocument();

    rerender(show("gone"));
    expect(await screen.findByText("Article not found")).toBeInTheDocument();
  });
});

describe("tournament photos", () => {
  it("loads the photos, loads again for another tournament, and shows a failed load", async () => {
    api.get.mockImplementation((url) => {
      if (url.includes("/t1/")) return ok({ items: [{ _id: "p1", url: "/uploads/1.webp", caption: "Toss" }] });
      if (url.includes("/t2/")) return ok({ items: [{ _id: "p2", url: "/uploads/2.webp", caption: "Trophy" }] });
      return Promise.reject(new Error("Server down"));
    });
    const { rerender } = render(<PhotosTab tournamentId="t1" />);
    expect(screen.getByText("Loading photos…")).toBeInTheDocument();
    expect(await screen.findByAltText("Toss")).toBeInTheDocument();

    rerender(<PhotosTab tournamentId="t2" />);
    expect(screen.getByText("Loading photos…")).toBeInTheDocument();
    expect(await screen.findByAltText("Trophy")).toBeInTheDocument();

    rerender(<PhotosTab tournamentId="t3" />);
    expect(await screen.findByText("Could not load photos")).toBeInTheDocument();
    expect(screen.getByText("Server down")).toBeInTheDocument();
  });
});

describe("league page", () => {
  it("offers a retry after a failed load, and shows the league when it works", async () => {
    api.get
      .mockRejectedValueOnce(new Error("Server down"))
      .mockResolvedValueOnce({ data: { name: "Karachi League", teams: [] } });
    render(
      <MemoryRouter initialEntries={["/teams/leagues/l1"]}>
        <Routes>
          <Route path="/teams/leagues/:leagueId" element={<LeagueDetails />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByText("This league did not load")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /try again|retry/i }));
    expect(await screen.findByRole("heading", { level: 1, name: "Karachi League" })).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledTimes(2);
    expect(api.get).toHaveBeenLastCalledWith("/categories/leagues/l1");
  });
});

describe("international match centre", () => {
  const centre = (name) => ok({ data: { match: { name, status: "Live" } } });

  it("loads per match, joins its live room, refreshes on request and leaves on close", async () => {
    api.get.mockImplementation((url) => {
      if (url === "/international/status") return ok({ data: { configured: true } });
      return centre(url.includes("/x1/") ? "Pakistan v India" : "England v Australia");
    });
    const { unmount } = render(
      <MemoryRouter initialEntries={["/international/match/x1"]}>
        <GoTo to="/international/match/x2" />
        <Routes>
          <Route path="/international/match/:matchId" element={<InternationalMatchDetail />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText("Loading original match centre...")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { level: 1, name: "Pakistan v India" })).toBeInTheDocument();
    expect(socket.emit).toHaveBeenCalledWith("join-match", "x1");

    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
    expect(screen.getByText("Loading original match centre...")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { level: 1, name: "Pakistan v India" })).toBeInTheDocument();
    const centreCalls = () => api.get.mock.calls.filter(([url]) => url.endsWith("/center")).length;
    expect(centreCalls()).toBe(2);

    const onUpdate = socket.on.mock.calls.find(([name]) => name === "INTERNATIONAL_MATCH_UPDATE")[1];
    act(() => onUpdate({ matchId: "x1", score: [], status: "Pakistan won by 5 wickets" }));
    expect(screen.getAllByText("Pakistan won by 5 wickets").length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: "Go to /international/match/x2" }));
    expect(socket.emit).toHaveBeenCalledWith("leave-match", "x1");
    expect(await screen.findByRole("heading", { level: 1, name: "England v Australia" })).toBeInTheDocument();
    expect(socket.emit).toHaveBeenCalledWith("join-match", "x2");

    unmount();
    expect(socket.emit).toHaveBeenLastCalledWith("leave-match", "x2");
    expect(socket.off).toHaveBeenCalledWith("INTERNATIONAL_MATCH_UPDATE", expect.any(Function));
  });
});

describe("international series page", () => {
  it("loads the four parts of a series, and loads again for another series", async () => {
    api.get.mockImplementation(() => ok({ data: null }));
    render(
      <MemoryRouter initialEntries={["/international/series/s1"]}>
        <GoTo to="/international/series/s2" />
        <Routes>
          <Route path="/international/series/:seriesId" element={<InternationalSeriesDetail />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText("Loading series...")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("Loading series...")).not.toBeInTheDocument());
    const urls = api.get.mock.calls.map(([url]) => url);
    expect(urls).toEqual(
      expect.arrayContaining([
        "/international/series/s1",
        "/international/series/s1/points",
        "/international/series/s1/squad",
        "/international/highlights?seriesId=s1",
      ]),
    );

    fireEvent.click(screen.getByRole("button", { name: "Go to /international/series/s2" }));
    expect(screen.getByText("Loading series...")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("Loading series...")).not.toBeInTheDocument());
    expect(api.get).toHaveBeenCalledWith("/international/series/s2/points");
  });
});

describe("partnerships tab", () => {
  it("loads once per match, and again when a new innings starts", async () => {
    api.get.mockResolvedValue({ data: { innings: [{ partnerships: [] }] } });
    const { rerender } = render(<PartnershipsTab match={{ _id: "m1", innings: [{ runs: 7 }] }} />);
    expect(await screen.findByText(/No partnerships recorded/)).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledTimes(1);

    // A live update brings a new match object with the same innings.
    rerender(<PartnershipsTab match={{ _id: "m1", innings: [{ runs: 9 }] }} />);
    expect(api.get).toHaveBeenCalledTimes(1);

    rerender(<PartnershipsTab match={{ _id: "m1", innings: [{ runs: 150 }, { runs: 0 }] }} />);
    await waitFor(() => expect(api.get).toHaveBeenCalledTimes(2));
  });
});
