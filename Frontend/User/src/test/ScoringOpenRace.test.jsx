import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { ScoringAdaptersProvider } from "@shared/scoring/ScoringAdapters";
import useMatchScoring from "@shared/scoring/hooks/useMatchScoring";

// Seen 21 Dec 2026: the same match opened its setup on step 1 (format) on one
// load and on step 3 (toss) on the next. When the live connection came up
// before the match list, its refresh put the match on screen first, so the
// real "open this match" never ran: no setup step check, no squads, no
// allowed-match check. A live match could even open on the setup instead of
// the scoring pad.

const MATCH_ID = "m-race-1";
const squad = (team) => Array.from({ length: 11 }, (_, i) => `${team}-p${i + 1}`);

const buildMatch = (overrides = {}) => ({
  _id: MATCH_ID,
  title: "Race fixture",
  status: "upcoming",
  matchType: "T20",
  totalOvers: 20,
  teams: [{ _id: "A", name: "Alpha" }, { _id: "B", name: "Beta" }],
  currentInnings: 0,
  innings: [{ team: "A", runs: 0, wickets: 0, balls: 0, batting: [], bowling: [], oversHistory: [] }],
  playingXI: [
    { team: "A", players: squad("A") },
    { team: "B", players: squad("B") },
  ],
  twelfthMan: [],
  superSub: [],
  ...overrides,
});

const liveMatch = () =>
  buildMatch({
    status: "live",
    tossWinner: "A",
    tossDecision: "bat",
    innings: [
      {
        team: "A",
        runs: 4,
        wickets: 0,
        balls: 2,
        onStrikeBatsman: "A-p1",
        currentBatsman1: "A-p1",
        currentBatsman2: "A-p2",
        currentBowler: "B-p11",
        batting: [{ player: "A-p1", runs: 4, balls: 2 }, { player: "A-p2", runs: 0, balls: 0 }],
        bowling: [{ player: "B-p11", balls: 2 }],
        oversHistory: [],
      },
    ],
  });

const fakeSocket = () => {
  const handlers = {};
  return {
    connected: false,
    on: (event, fn) => { handlers[event] = fn; },
    off: (event) => { delete handlers[event]; },
    fire: (event, payload) => handlers[event]?.(payload),
  };
};

const { apiGet, fetchMatches } = vi.hoisted(() => ({ apiGet: vi.fn(), fetchMatches: vi.fn() }));

/**
 * Opens the scoring hook with the match list held back, lets the live
 * connection come up first, then lets the list arrive.
 */
const openWithSocketFirst = async (match, { isMatchAllowed } = {}) => {
  let releaseList;
  fetchMatches.mockImplementation(() => new Promise((resolve) => { releaseList = () => resolve([{ _id: MATCH_ID, title: match.title }]); }));
  apiGet.mockImplementation((url) => Promise.resolve({ data: url === `/matches/${MATCH_ID}` ? match : { teams: [] } }));
  const socket = fakeSocket();
  const adapters = {
    api: { defaults: { baseURL: "" }, get: apiGet, patch: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
    apiBaseUrl: "",
    getToken: () => null,
    fetchMatches,
    socket,
    isMatchAllowed,
    buildScorePath: (path) => path,
    showToast: vi.fn(),
    joinMatchRoom: vi.fn(),
    leaveMatchRoom: vi.fn(),
  };
  const hook = renderHook(() => useMatchScoring({ matchId: MATCH_ID, tabId: "user" }), {
    wrapper: ({ children }) => <ScoringAdaptersProvider value={adapters}>{children}</ScoringAdaptersProvider>,
  });
  await act(async () => {
    socket.fire("connect");
    await Promise.resolve();
  });
  await act(async () => {
    releaseList();
  });
  return hook;
};

describe("opening a match when the live connection comes up before the match list", () => {
  beforeEach(() => {
    apiGet.mockReset();
    fetchMatches.mockReset();
  });

  it("still works out the setup step: format and Playing XI saved, so the toss", async () => {
    const { result } = await openWithSocketFirst(buildMatch());
    await waitFor(() => expect(result.current.wizardStep).toBe(3));
    expect(result.current.isPreMatchComplete).toBe(false);
    expect(apiGet).toHaveBeenCalledWith(`/matches/${MATCH_ID}/squads`, expect.anything());
  });

  it("opens a live match on the scoring pad, not on the setup", async () => {
    const { result } = await openWithSocketFirst(liveMatch());
    await waitFor(() => expect(result.current.isPreMatchComplete).toBe(true));
    expect(result.current.wizardStep).toBe(5);
  });

  it("does not show a match this screen may not open", async () => {
    const { result } = await openWithSocketFirst(buildMatch(), { isMatchAllowed: () => false });
    await waitFor(() => expect(fetchMatches).toHaveBeenCalled());
    await act(async () => {});
    expect(result.current.selectedMatch).toBeNull();
  });
});
