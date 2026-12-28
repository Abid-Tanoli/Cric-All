import React from "react";
import { describe, it, expect, vi } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { ScoringAdaptersProvider } from "@shared/scoring/ScoringAdapters";
import useMatchScoring from "@shared/scoring/hooks/useMatchScoring";

const ID = "m-record-1";
const buildMatch = () => ({
  _id: ID, status: "live", matchType: "T20", totalOvers: 20, currentInnings: 0,
  teams: [{ _id: "A", name: "Alpha" }, { _id: "B", name: "Beta" }],
  innings: [{
    team: "A", status: "live", runs: 0, wickets: 0, balls: 0,
    onStrikeBatsman: "p1", currentBatsman1: "p1", currentBatsman2: "p2", currentBowler: "b1",
    batting: [{ player: "p1" }, { player: "p2" }], bowling: [{ player: "b1", balls: 0 }], oversHistory: [],
  }],
  playingXI: [], twelfthMan: [], superSub: [],
});

async function openScorer(match = buildMatch()) {
  const post = vi.fn().mockResolvedValue({ data: { match } });
  const get = vi.fn((url) => Promise.resolve({ data: url === `/matches/${ID}` ? match : [] }));
  const adapters = {
    api: { defaults: { baseURL: "" }, get, post, put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
    apiBaseUrl: "", getToken: () => null, socket: null, buildScorePath: (path) => path,
    fetchMatches: vi.fn().mockResolvedValue([{ _id: ID }]),
    showToast: vi.fn(), joinMatchRoom: vi.fn(), leaveMatchRoom: vi.fn(),
  };
  const { result } = renderHook(() => useMatchScoring({ matchId: ID, tabId: "admin" }), {
    wrapper: ({ children }) => <ScoringAdaptersProvider value={adapters}>{children}</ScoringAdaptersProvider>,
  });
  await waitFor(() => expect(result.current.selectedMatch?._id).toBe(ID));
  return { result, post };
}

describe("recordBall", () => {
  it("records the ball it is given, not the one selected on the pad", async () => {
    const { result, post } = await openScorer();
    act(() => { result.current.setSelectedRuns(6); });

    let answer;
    await act(async () => { answer = await result.current.recordBall({ runs: 4, extra: "BYE" }); });

    expect(answer).toMatchObject({ ok: true, duplicate: false });
    const [url, body] = post.mock.calls[0];
    expect(url).toBe(`/matches/${ID}/score`);
    expect(body).toMatchObject({
      runs: 4, isBye: true, isWide: false, isNoBall: false, isLegBye: false, isWicket: false,
      batsmanOnStrikeId: "p1", batsmanNonStrikeId: "p2", bowlerId: "b1",
    });
    expect(result.current.selectedRuns).toBe(6);
  });

  it("sends a run-out of the non-striker with the completed runs", async () => {
    const { result, post } = await openScorer();
    await act(async () => {
      await result.current.recordBall({
        wicket: { type: "run out", dismissed: "nonStriker", runs: 1, didCross: true, newBatterId: "p3" },
        fielderId: "b2",
      });
    });
    expect(post.mock.calls[0][1]).toMatchObject({
      runs: 1, isWicket: true, wicketType: "run out", dismissedPlayerId: "p2",
      didCross: true, nextBatsmanId: "p3", fielderId: "b2",
    });
  });

  it("answers ok: false and sends nothing when a next bowler is needed", async () => {
    const match = buildMatch();
    match.innings[0].balls = 6;
    match.innings[0].oversHistory = [{ overNumber: 0, bowler: "b1", balls: Array.from({ length: 6 }, () => ({ runs: 0 })) }];
    const { result, post } = await openScorer(match);
    let answer;
    await act(async () => { answer = await result.current.recordBall({ runs: 1 }); });
    expect(answer.ok).toBe(false);
    expect(post).not.toHaveBeenCalled();
  });

  it("answers ok: false when the send fails, and a retry of the same ball keeps its id", async () => {
    const { result, post } = await openScorer();
    post.mockRejectedValueOnce(new Error("Network Error"));
    let answer;
    await act(async () => { answer = await result.current.recordBall({ runs: 2 }); });
    expect(answer.ok).toBe(false);
    await act(async () => { await result.current.recordBall({ runs: 2 }); });
    const [first, retry] = post.mock.calls.map(([, body]) => body.clientBallId);
    expect(retry).toBe(first);
  });
});
