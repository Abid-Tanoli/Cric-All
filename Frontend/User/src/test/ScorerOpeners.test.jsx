import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

// Seen 24 Dec 2026: a member who is only a score_handler got an empty "Step 4
// of 4: Openers" at the innings break, with no player list and no way on. The
// same dead end came after "Retired Hurt" in the middle of an innings, and for
// a visiting club's scorer chosen by the host. This drives the real scoring
// page and the real setup step; only the API behind them is a stand-in.

const { api, server } = vi.hoisted(() => {
  const server = { match: null, writes: [] };
  const answer = (data) => Promise.resolve({ data });
  const write = (url, body) => {
    const path = url.replace(/^.*\/matches\/match-1/, "");
    server.writes.push([path, body]);
    const innings = server.match.innings[server.match.currentInnings];
    if (path === "/openers") {
      Object.assign(innings, {
        currentBatsman1: body.batsman1Id,
        currentBatsman2: body.batsman2Id,
        onStrikeBatsman: body.batsman1Id,
      });
    }
    if (path === "/set-bowler") innings.currentBowler = body.bowlerId;
    if (path === "/start-next-innings") {
      innings.status = "live";
      server.match.status = "live";
    }
    server.match = structuredClone(server.match);
    return answer({ match: server.match });
  };
  return {
    server,
    api: {
      get: (url) => answer(url.endsWith("/squads") ? { matchId: "match-1", teams: [] } : server.match),
      put: write,
      post: write,
      patch: write,
      delete: write,
    },
  };
});

vi.mock("../services/api", () => ({ api, default: api }));
vi.mock("../services/organizationApi", () => ({
  addOrgTeamPlayer: vi.fn(),
  getMyOrgAccess: vi.fn(),
  getMatchDetail: vi.fn(),
  listOrgMatches: vi.fn(),
}));
vi.mock("../services/socket", () => ({
  initSocket: () => ({ connected: true, on: () => {}, off: () => {} }),
  joinMatchRoom: vi.fn(),
  leaveMatchRoom: vi.fn(),
}));

import OrgMatchScoring from "../pages/organization/OrgMatchScoring";
import { getMyOrgAccess, getMatchDetail, listOrgMatches } from "../services/organizationApi";

const side = (team, name) =>
  Array.from({ length: 11 }, (_, i) => ({ _id: `${team}-p${i + 1}`, name: `${name} ${i + 1}` }));
const alpha = side("A", "Alpha");
const beta = side("B", "Beta");

const emptyInnings = (team, extra = {}) => ({
  team, runs: 0, wickets: 0, balls: 0, status: "upcoming", batting: [], bowling: [], oversHistory: [], ...extra,
});

const buildMatch = (overrides = {}) => ({
  _id: "match-1",
  title: "Alpha v Beta",
  status: "innings_break",
  matchType: "T20",
  totalOvers: 20,
  organizationRef: "org-1",
  assignedScorers: [],
  teams: [{ _id: "A", name: "Alpha" }, { _id: "B", name: "Beta" }],
  tossWinner: "A",
  tossDecision: "bat",
  playingXI: [{ team: "A", players: alpha }, { team: "B", players: beta }],
  twelfthMan: [],
  superSub: [],
  currentInnings: 1,
  innings: [
    emptyInnings("A", { status: "completed", runs: 47, wickets: 2, balls: 120 }),
    emptyInnings("B", { target: 48 }),
  ],
  ...overrides,
});

const openAs = ({ roles, permissions, match, listItem = {} }) => {
  server.match = match;
  server.writes = [];
  getMyOrgAccess.mockResolvedValue({ roles, permissions, isPlatformAdmin: false });
  listOrgMatches.mockResolvedValue({
    items: [{ _id: "match-1", title: match.title, teams: match.teams, organizationRef: "org-1", status: match.status, ...listItem }],
  });
  getMatchDetail.mockResolvedValue(match);
  render(
    <MemoryRouter initialEntries={["/organization/org-1/matches/match-1/score/live"]}>
      <Routes>
        <Route path="/organization/:orgId/matches/:matchId/score/:tab" element={<OrgMatchScoring />} />
      </Routes>
    </MemoryRouter>
  );
};

const SCORER = { roles: ["score_handler"], permissions: ["score_match", "view_analytics"] };
const choose = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const names = (label) => [...screen.getByLabelText(label).options].slice(1).map((option) => option.textContent);

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.setItem("bq_user", JSON.stringify({ _id: "user-1", name: "Ann" }));
  // The scoring pad asks it for the screen size; jsdom has none.
  window.matchMedia = () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} });
});

describe("a scorer who may only score", () => {
  it("picks the openers at the innings break and gets the scoring pad", async () => {
    openAs({ ...SCORER, match: buildMatch() });
    fireEvent.click(await screen.findByRole("button", { name: /start next innings/i }));

    expect(names("Striker")).toEqual(beta.map((player) => player.name));
    expect(names("Opening bowler")).toEqual(alpha.map((player) => player.name));
    choose("Striker", "B-p1");
    choose("Non-striker", "B-p2");
    choose("Opening bowler", "A-p11");
    fireEvent.click(screen.getByRole("button", { name: "Start Live Scoring" }));

    expect(await screen.findByRole("button", { name: "Submit ball" })).toBeInTheDocument();
    expect(server.writes).toEqual([
      ["/openers", { inningsIndex: 1, batsman1Id: "B-p1", batsman2Id: "B-p2" }],
      ["/set-bowler", { inningsIndex: 1, bowlerId: "A-p11" }],
      ["/start-next-innings", { previousInningsIndex: 1 }],
    ]);
  });

  it("must choose the next innings' players: the last innings' are never sent in their place", async () => {
    // Opened while innings 1 was on, so the step still holds its batters and bowler.
    openAs({
      ...SCORER,
      match: buildMatch({
        status: "live",
        currentInnings: 0,
        innings: [
          emptyInnings("A", { status: "live", balls: 5, currentBatsman1: "A-p1", onStrikeBatsman: "A-p1", currentBatsman2: "A-p2", currentBowler: "B-p11" }),
          emptyInnings("B"),
        ],
      }),
    });
    const submit = await screen.findByRole("button", { name: "Submit ball" });
    // The answer to this ball is the innings break.
    server.match = buildMatch();
    fireEvent.click(submit);
    fireEvent.click(await screen.findByRole("button", { name: /start next innings/i }));
    server.writes = [];

    const start = screen.getByRole("button", { name: "Start Live Scoring" });
    fireEvent.click(start);
    expect(await screen.findByText("Please select Striker, Non-Striker, and Bowler.")).toBeInTheDocument();
    choose("Striker", "B-p1");
    choose("Non-striker", "B-p2");
    fireEvent.click(start);
    expect(server.writes).toEqual([]);

    choose("Opening bowler", "A-p11");
    fireEvent.click(start);
    await waitFor(() => expect(server.writes.map(([path]) => path)).toEqual(["/openers", "/set-bowler", "/start-next-innings"]));
  });

  it("can choose the batter who comes in for a retired one", async () => {
    openAs({
      ...SCORER,
      match: buildMatch({
        status: "live",
        currentInnings: 0,
        innings: [
          emptyInnings("A", {
            status: "live", balls: 4, currentBatsman1: null, onStrikeBatsman: null, currentBatsman2: "A-p2", currentBowler: "B-p11",
          }),
          emptyInnings("B"),
        ],
      }),
    });

    expect(await screen.findByLabelText("Striker")).toBeInTheDocument();
    expect(names("Striker")).toContain("Alpha 3");
  });

  it("picks the openers of an away match too, when the host chose this scorer", async () => {
    openAs({
      ...SCORER,
      match: buildMatch({ organizationRef: "host-org", assignedScorers: ["user-1"] }),
      listItem: { organizationRef: "host-org", isAway: true, assignedToMe: true, host: { _id: "host-org", name: "Host Club" } },
    });
    fireEvent.click(await screen.findByRole("button", { name: /start next innings/i }));

    expect(names("Striker")).toEqual(beta.map((player) => player.name));
  });

  it("is told who sets up the match when the toss is done but the first openers are not", async () => {
    openAs({
      ...SCORER,
      match: buildMatch({ status: "toss_done", currentInnings: 0, innings: [emptyInnings("A"), emptyInnings("B")] }),
    });

    expect(await screen.findByText("Match setup needed")).toBeInTheDocument();
    expect(screen.queryByText("Match Setup Wizard")).toBeNull();
  });
});

describe("a club owner after the toss", () => {
  it("still picks the first openers", async () => {
    openAs({
      roles: ["owner"],
      permissions: ["create_match", "score_match"],
      match: buildMatch({ status: "toss_done", currentInnings: 0, innings: [emptyInnings("A"), emptyInnings("B")] }),
    });

    await waitFor(() => expect(names("Striker")).toEqual(alpha.map((player) => player.name)));
  });
});
