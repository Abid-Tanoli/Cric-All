import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ScoringAdaptersProvider } from "@shared/scoring/ScoringAdapters";
import ManageScore from "@shared/scoring/ManageScore";

// 21 Dec 2026: an edit cannot change the result of a finished match; the scorer
// is told to undo the last ball instead. "Match Completed" had no Undo, so that
// advice could not be followed. This renders the real screen and scoring hook.

const MATCH_ID = "m-over-1";
const finished = (balls) => ({
  _id: MATCH_ID,
  title: "Finished fixture",
  status: "completed",
  matchType: "Custom",
  totalOvers: 2,
  teams: [{ _id: "A", name: "Alpha" }, { _id: "B", name: "Beta" }],
  currentInnings: 1,
  innings: [
    { _id: "i1", team: "A", status: "completed", runs: 4, wickets: 0, balls: 12, runRate: 2, batting: [], bowling: [], oversHistory: [] },
    { _id: "i2", team: "B", status: "completed", runs: 8, wickets: 0, balls: 2, runRate: 24, target: 5, batting: [], bowling: [], oversHistory: balls.length ? [{ overNumber: 0, balls }] : [] },
  ],
  result: { winner: "B", description: "Beta won by 10 wickets (10 balls remaining)" },
  playingXI: [], twelfthMan: [], superSub: [],
});

const open = async (match) => {
  const post = vi.fn().mockResolvedValue({ data: { match: { ...match, status: "live", result: null } } });
  const adapters = {
    api: {
      defaults: { baseURL: "" },
      get: vi.fn((url) => Promise.resolve({ data: url === `/matches/${MATCH_ID}` ? match : [] })),
      patch: vi.fn(), post, put: vi.fn(), delete: vi.fn(),
    },
    apiBaseUrl: "",
    getToken: () => null,
    fetchMatches: vi.fn().mockResolvedValue([match]),
    socket: null,
    navigate: vi.fn(),
    LinkComponent: ({ to, children }) => <a href={to}>{children}</a>,
    ConfirmModal: ({ open: shown, message, confirmLabel, onConfirm }) => (shown
      ? <div role="dialog"><p>{message}</p><button type="button" onClick={onConfirm}>{confirmLabel}</button></div>
      : null),
    buildScorePath: (id) => `/score/${id}`,
    buildScoreListPath: () => "/score",
    showToast: vi.fn(),
    joinMatchRoom: vi.fn(),
    leaveMatchRoom: vi.fn(),
  };
  render(
    <ScoringAdaptersProvider value={adapters}>
      <ManageScore matchId={MATCH_ID} tabId="live" />
    </ScoringAdaptersProvider>,
  );
  await screen.findByText("Match Completed");
  return post;
};

describe("Match Completed", () => {
  beforeEach(() => localStorage.clear());

  it("undoes the last ball after saying that the result goes back", async () => {
    const post = await open(finished([{ ballNumber: 1, runs: 4 }, { ballNumber: 2, runs: 4 }]));
    fireEvent.click(screen.getByRole("button", { name: "Undo last ball" }));
    expect(post).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toHaveTextContent(/This match is over.*takes the result back/);

    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Undo" })); });
    await waitFor(() => expect(post).toHaveBeenCalledWith(
      `/matches/${MATCH_ID}/revert-ball`, expect.objectContaining({ inningsIndex: 1 }), expect.anything(),
    ));
  });

  it("offers no undo on a match entered as a finished scorecard", async () => {
    await open(finished([]));
    expect(screen.queryByRole("button", { name: "Undo last ball" })).toBeNull();
  });
});
