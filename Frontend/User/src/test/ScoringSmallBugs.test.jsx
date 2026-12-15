import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, renderHook, waitFor, act } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ScoringAdaptersProvider } from "@shared/scoring/ScoringAdapters";
import useMatchScoring from "@shared/scoring/hooks/useMatchScoring";
import ScorecardTab from "../components/ScorecardTab";
import { TeamMatchRow } from "../components/TeamOverviewCards";
import { dismissalParts } from "../utils/matchHelpers";

// QA 8 Dec 2026, small scoring bugs seen on screen:
// - the How Out column showed only "caught", with no fielder or bowler;
// - a team card showed 1.4 overs as "(1)";
// - a run tapped while the last ball was still saving was wiped, so the next
//   Submit sent a Dot.

const players = [
  { _id: "bat-1", name: "Hamza Khan" },
  { _id: "bat-2", name: "Shan Ali" },
  { _id: "bowl-1", name: "Adil Raza" },
  { _id: "field-1", name: "Saad Butt" },
];

describe("How Out names the fielder and the bowler", () => {
  it("writes the scorebook line from the stored ids and the match's players", () => {
    const row = (fields) => ({ player: "bat-1", isOut: true, ...fields });
    expect(dismissalParts(row({ dismissalType: "caught", dismissedBy: "bowl-1", fielder: "field-1" }), players)).toEqual({
      how: "c Saad Butt b Adil Raza",
      bowler: "Adil Raza",
    });
    expect(dismissalParts(row({ dismissalType: "caught", dismissedBy: "bowl-1", fielder: "bowl-1" }), players).how).toBe(
      "c & b Adil Raza",
    );
    expect(dismissalParts(row({ dismissalType: "bowled", dismissedBy: "bowl-1" }), players).how).toBe("b Adil Raza");
    expect(dismissalParts(row({ dismissalType: "lbw", dismissedBy: "bowl-1" }), players).how).toBe("lbw b Adil Raza");
    expect(dismissalParts(row({ dismissalType: "stumped", dismissedBy: "bowl-1", fielder: "field-1" }), players).how).toBe(
      "st Saad Butt b Adil Raza",
    );
    expect(dismissalParts(row({ dismissalType: "hitWicket", dismissedBy: "bowl-1" }), players).how).toBe("hit wicket b Adil Raza");
    // A run-out is the fielder's, not the bowler's: the Bowler column stays empty.
    expect(dismissalParts(row({ dismissalType: "runOut", dismissedBy: "bowl-1", fielder: "field-1" }), players)).toEqual({
      how: "run out (Saad Butt)",
      bowler: "",
    });
  });

  it("uses populated names, a manual scorecard's own words, and says not out", () => {
    expect(
      dismissalParts({ isOut: true, dismissalType: "caught", dismissedBy: { _id: "x", name: "Wasim" }, fielder: { _id: "y", name: "Moin" } }).how,
    ).toBe("c Moin b Wasim");
    expect(dismissalParts({ isOut: true, dismissalType: "caught", dismissalText: "c Khan b Adil" }).how).toBe("c Khan b Adil");
    expect(dismissalParts({ isOut: false }).how).toBe("not out");
    expect(dismissalParts({ isOut: false, isRetiredHurt: true }).how).toBe("retired hurt");
    // An unknown fielder is left out rather than printed as "Unknown".
    expect(dismissalParts({ isOut: true, dismissalType: "caught", dismissedBy: "bowl-1", fielder: "gone" }, players).how).toBe(
      "c b Adil Raza",
    );
  });

  it("shows the line and the bowler in the scorecard", () => {
    const match = {
      _id: "m1",
      teams: [{ _id: "A", name: "Alpha" }, { _id: "B", name: "Beta" }],
      innings: [
        {
          team: "A",
          runs: 20,
          wickets: 1,
          balls: 10,
          batting: [
            { player: "bat-1", runs: 12, balls: 7, isOut: true, dismissalType: "caught", dismissedBy: "bowl-1", fielder: "field-1" },
            { player: "bat-2", runs: 6, balls: 3, isOut: false },
          ],
          bowling: [],
        },
      ],
    };
    render(
      <ScorecardTab match={match} innings={match.innings[0]} selectedInnings={0} setSelectedInnings={() => {}} battingTeam={match.teams[0]} players={players} />,
    );
    expect(screen.getByText("c Saad Butt b Adil Raza")).toBeInTheDocument();
    expect(screen.getByText("not out")).toBeInTheDocument();
    expect(screen.getAllByText("Adil Raza").length).toBeGreaterThan(0);
  });
});

describe("team card overs", () => {
  it("prints overs from the ball count, so 10 balls is 1.4 overs", () => {
    const match = {
      _id: "m2",
      status: "live",
      teams: [{ _id: "t1", name: "Lions" }, { _id: "t2", name: "Tigers" }],
      innings: [{ team: "t1", runs: 20, wickets: 1, overs: 1, balls: 10 }],
    };
    render(
      <MemoryRouter>
        <TeamMatchRow match={match} teamId="t1" live />
      </MemoryRouter>,
    );
    expect(screen.getByText(/20\/1 \(1\.4\)/)).toBeInTheDocument();
  });
});

// --- The scoring hook ------------------------------------------------------

const MATCH_ID = "m-tap-1";
const { apiGet, apiPost, fetchMatches, showToast } = vi.hoisted(() => ({
  apiGet: vi.fn(),
  apiPost: vi.fn(),
  fetchMatches: vi.fn(),
  showToast: vi.fn(),
}));

const buildMatch = () => ({
  _id: MATCH_ID,
  title: "Tap fixture",
  status: "live",
  matchType: "T20",
  totalOvers: 20,
  teams: [{ _id: "A", name: "Alpha" }, { _id: "B", name: "Beta" }],
  currentInnings: 0,
  innings: [
    {
      team: "A",
      status: "live",
      runs: 0,
      wickets: 0,
      balls: 0,
      onStrikeBatsman: "p1",
      currentBatsman1: "p1",
      currentBatsman2: "p2",
      currentBowler: "b1",
      batting: [{ player: "p1", runs: 0, balls: 0 }, { player: "p2", runs: 0, balls: 0 }],
      bowling: [{ player: "b1", balls: 0 }],
      oversHistory: [],
    },
  ],
  playingXI: [],
  twelfthMan: [],
  superSub: [],
});

const renderScoringHook = async () => {
  const match = buildMatch();
  fetchMatches.mockResolvedValue([{ _id: MATCH_ID, title: match.title }]);
  apiGet.mockImplementation((url) =>
    Promise.resolve({ data: url === `/matches/${MATCH_ID}` ? match : [] }),
  );
  const adapters = {
    api: { defaults: { baseURL: "" }, get: apiGet, patch: vi.fn(), post: apiPost, put: vi.fn(), delete: vi.fn() },
    apiBaseUrl: "",
    getToken: () => null,
    fetchMatches,
    socket: null,
    buildScorePath: (path) => path,
    showToast,
    joinMatchRoom: vi.fn(),
    leaveMatchRoom: vi.fn(),
  };
  const hook = renderHook(() => useMatchScoring({ matchId: MATCH_ID, tabId: "user" }), {
    wrapper: ({ children }) => <ScoringAdaptersProvider value={adapters}>{children}</ScoringAdaptersProvider>,
  });
  await waitFor(() => expect(hook.result.current.selectedMatch?._id).toBe(MATCH_ID));
  return { ...hook, match };
};

const scorePosts = () => apiPost.mock.calls.filter(([url]) => url === `/matches/${MATCH_ID}/score`).map(([, body]) => body);

/** Send a ball and hold its answer until `answer()` is called. */
const sendAndHold = (result, match) => {
  let answer;
  apiPost.mockImplementationOnce(() => new Promise((resolve) => { answer = () => resolve({ data: { match } }); }));
  let sending;
  act(() => {
    sending = result.current.submitBall();
  });
  return async () => {
    await act(async () => {
      answer();
      await sending;
    });
  };
};

describe("a tap made while the last ball is saving", () => {
  beforeEach(() => {
    apiGet.mockReset();
    apiPost.mockReset();
    fetchMatches.mockReset();
    showToast.mockReset();
  });

  it("is kept for the next ball instead of turning into a Dot", async () => {
    const { result, match } = await renderScoringHook();
    act(() => result.current.setSelectedRuns(4));
    const finishFirst = sendAndHold(result, match);

    act(() => result.current.setSelectedRuns(2));
    act(() => result.current.setSelectedExtra("NO BALL"));
    await finishFirst();

    expect(result.current.selectedRuns).toBe(2);
    expect(result.current.selectedExtra).toBe("NO BALL");

    apiPost.mockResolvedValueOnce({ data: { match } });
    await act(async () => {
      await result.current.submitBall();
    });
    const [first, second] = scorePosts();
    expect(first.runs).toBe(4);
    expect(first.isNoBall).toBe(false);
    expect(second.runs).toBe(2);
    expect(second.isNoBall).toBe(true);
    // That ball was not changed while it saved, so the pad is clear again.
    expect(result.current.selectedRuns).toBe(0);
    expect(result.current.selectedExtra).toBe(null);
  });

  it("keeps the same run tapped again, and still clears what was not touched", async () => {
    const { result, match } = await renderScoringHook();
    act(() => result.current.setSelectedRuns(4));
    act(() => result.current.setSelectedExtra("BYE"));
    const finishFirst = sendAndHold(result, match);

    act(() => result.current.setSelectedRuns(4));
    await finishFirst();

    expect(result.current.selectedRuns).toBe(4);
    expect(result.current.selectedExtra).toBe(null);
  });

  it("clears the pad as before when nothing was tapped during the save", async () => {
    const { result, match } = await renderScoringHook();
    act(() => result.current.setSelectedRuns(6));
    const finishFirst = sendAndHold(result, match);
    await finishFirst();
    expect(result.current.selectedRuns).toBe(0);
    expect(scorePosts()[0].runs).toBe(6);
  });
});
