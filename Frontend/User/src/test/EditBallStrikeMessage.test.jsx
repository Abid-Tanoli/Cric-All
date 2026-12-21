import React from "react";
import { describe, it, expect, vi } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import { ScoringAdaptersProvider } from "@shared/scoring/ScoringAdapters";
import useMatchScoring from "@shared/scoring/hooks/useMatchScoring";

// An edit that adds or takes away an odd run puts the other batter on strike,
// and one that takes a chase to its target ends the match (21 Dec 2026). The
// scorer is told, because the next ball goes to another batter or to nobody.

const MATCH_ID = "m-edit-1";
const match = {
  _id: MATCH_ID,
  title: "Edit fixture",
  status: "live",
  matchType: "T20",
  totalOvers: 20,
  teams: [{ _id: "A", name: "Alpha" }, { _id: "B", name: "Beta" }],
  currentInnings: 0,
  innings: [{
    team: "A", status: "live", runs: 0, wickets: 0, balls: 0,
    onStrikeBatsman: "p1", currentBatsman1: "p1", currentBatsman2: "p2", currentBowler: "b1",
    batting: [], bowling: [], oversHistory: [],
  }],
  playingXI: [], twelfthMan: [], superSub: [],
};

const editWith = async (answer) => {
  const put = vi.fn().mockResolvedValue({ data: { match, ...answer } });
  const showToast = vi.fn();
  const adapters = {
    api: {
      defaults: { baseURL: "" },
      get: vi.fn((url) => Promise.resolve({ data: url === `/matches/${MATCH_ID}` ? match : [] })),
      patch: vi.fn(), post: vi.fn(), put, delete: vi.fn(),
    },
    apiBaseUrl: "",
    getToken: () => null,
    fetchMatches: vi.fn().mockResolvedValue([{ _id: MATCH_ID, title: match.title }]),
    socket: null,
    buildScorePath: (path) => path,
    showToast,
    joinMatchRoom: vi.fn(),
    leaveMatchRoom: vi.fn(),
  };
  const { result } = renderHook(() => useMatchScoring({ matchId: MATCH_ID, tabId: "user" }), {
    wrapper: ({ children }) => <ScoringAdaptersProvider value={adapters}>{children}</ScoringAdaptersProvider>,
  });
  await waitFor(() => expect(result.current.selectedMatch?._id).toBe(MATCH_ID));
  await act(async () => {
    await result.current.handleEditBall({ overNumber: 0, ballNumber: 1, runs: 1 });
  });
  expect(put).toHaveBeenCalledWith(`/matches/${MATCH_ID}/edit-ball`, expect.objectContaining({ inningsIndex: 0, runs: 1 }), expect.anything());
  return showToast;
};

describe("after a ball is edited", () => {
  it("tells the scorer when the strike has changed", async () => {
    const message = "Ball updated. The strike has changed: check who is facing.";
    expect(await editWith({ strikeChanged: true, message })).toHaveBeenCalledWith(message, "info");
  });

  it("tells the scorer when the edit has ended the match", async () => {
    const message = "Ball updated. The match is over: Beta won by 9 wickets (4 balls remaining).";
    expect(await editWith({ strikeChanged: false, inningsEnded: true, message })).toHaveBeenCalledWith(message, "info");
  });

  it("says nothing more when neither has happened", async () => {
    expect(await editWith({ strikeChanged: false, inningsEnded: false, message: "Ball updated successfully" })).not.toHaveBeenCalled();
  });
});
