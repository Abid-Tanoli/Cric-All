import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ScoringAdaptersProvider } from "@shared/scoring/ScoringAdapters";
import ManageScore from "@shared/scoring/ManageScore";
import { featureFlags } from "../config/features";

// Brief 4 (T3.3): the one-tap scoring screen behind VITE_SIMPLE_SCORER.
// The real screen and the real scoring hook are rendered; only the API
// behind them is a stand-in. Every tap must be one ball, with no Submit.

const MATCH_ID = "m-simple-1";
const alpha = [
  { _id: "A-p1", name: "Ali" },
  { _id: "A-p2", name: "Umar" },
  ...Array.from({ length: 9 }, (_, i) => ({ _id: `A-p${i + 3}`, name: `Lion ${i + 3}` })),
];
const beta = [
  ...Array.from({ length: 10 }, (_, i) => ({ _id: `B-p${i + 1}`, name: `Tiger ${i + 1}` })),
  { _id: "B-p11", name: "Bilal" },
];

const buildMatch = (overrides = {}) => {
  const {
    runs = 10,
    wickets = 1,
    balls = 12,
    oversHistory = [],
    ...rest
  } = overrides;
  return {
    _id: MATCH_ID,
    title: "Simple fixture",
    status: "live",
    matchType: "T20",
    totalOvers: 20,
    teams: [
      { _id: "A", name: "Lions" },
      { _id: "B", name: "Tigers" },
    ],
    tossWinner: "A",
    tossDecision: "bat",
    currentInnings: 0,
    playingXI: [
      { team: "A", players: alpha },
      { team: "B", players: beta },
    ],
    twelfthMan: [],
    superSub: [],
    innings: [
      {
        team: "A",
        status: "live",
        runs,
        wickets,
        balls,
        onStrikeBatsman: "A-p1",
        currentBatsman1: "A-p1",
        currentBatsman2: "A-p2",
        currentBowler: "B-p11",
        batting: [
          { player: "A-p1", runs: 4, balls: 5 },
          { player: "A-p2", runs: 2, balls: 3 },
        ],
        bowling: [{ player: "B-p11", balls, maidens: 0, runs: 6, wickets: 0 }],
        oversHistory,
      },
    ],
    ...rest,
  };
};

// The server's side of one ball, for the tests: simple adding is enough here.
const applyBall = (match, body) => {
  const next = structuredClone(match);
  const innings = next.innings[next.currentInnings];
  const extraRun = body.isWide || body.isNoBall ? 1 : 0;
  innings.runs += (body.runs || 0) + extraRun;
  if (!body.isWide && !body.isNoBall) innings.balls += 1;
  const striker = innings.batting.find(
    (row) => String(row.player?._id || row.player) === String(body.batsmanOnStrikeId),
  );
  if (striker) {
    if (!body.isBye && !body.isLegBye && !body.isWide) striker.runs = (striker.runs || 0) + (body.runs || 0);
    if (!body.isWide && !body.isNoBall) striker.balls = (striker.balls || 0) + 1;
  }
  const overs = innings.oversHistory || (innings.oversHistory = []);
  let over = overs[overs.length - 1];
  if (!over || (over.balls || []).length >= 6) {
    over = { overNumber: overs.length, balls: [] };
    overs.push(over);
  }
  over.balls.push({
    _id: `ball-${innings.runs}-${innings.balls}`,
    runs: body.runs || 0,
    isWide: !!body.isWide,
    isNoBall: !!body.isNoBall,
    isBye: !!body.isBye,
    isLegBye: !!body.isLegBye,
    isWicket: !!body.isWicket,
    wicketType: body.wicketType,
    batsmanOnStrike: body.batsmanOnStrikeId,
    bowler: body.bowlerId,
    clientBallId: body.clientBallId,
  });
  return next;
};

const openScorer = async ({
  simpleScorer = true,
  match = buildMatch(),
  allowReset = false,
} = {}) => {
  let serverMatch = match;
  const post = vi.fn((url, body) => {
    if (url === `/matches/${MATCH_ID}/score`) {
      const saved = applyBall(serverMatch, body);
      serverMatch = saved;
      return Promise.resolve({ data: { match: saved, duplicate: false, isOverComplete: false } });
    }
    if (url === `/matches/${MATCH_ID}/revert-ball`) {
      return Promise.resolve({ data: { match: serverMatch, duplicate: false } });
    }
    return Promise.resolve({ data: {} });
  });
  const get = vi.fn((url) => {
    if (url === `/matches/${MATCH_ID}`) return Promise.resolve({ data: serverMatch });
    if (url === `/matches/${MATCH_ID}/squads`) return Promise.resolve({ data: { matchId: MATCH_ID, teams: [] } });
    return Promise.resolve({ data: [] });
  });
  const showToast = vi.fn();
  const copyOverlayLink = vi.fn().mockResolvedValue(true);
  const openIssueReport = vi.fn();
  const adapters = {
    api: { defaults: { baseURL: "" }, get, post, put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
    apiBaseUrl: "",
    getToken: () => null,
    fetchMatches: vi.fn().mockResolvedValue([match]),
    socket: null,
    navigate: vi.fn(),
    LinkComponent: ({ to, children, onClick, className, ...rest }) => (
      <a
        href={to}
        onClick={onClick}
        className={typeof className === "function" ? undefined : className}
        {...rest}
      >
        {children}
      </a>
    ),
    ConfirmModal: ({ open, message, confirmLabel, onConfirm }) =>
      open ? (
        <div role="dialog">
          <p>{message}</p>
          <button type="button" onClick={onConfirm}>{confirmLabel}</button>
        </div>
      ) : null,
    buildScorePath: (id, tabId) =>
      `/organization/org-1/matches/${id}/score/${tabId && tabId !== "live" ? tabId : "live"}`,
    buildScoreListPath: () => "/organization/org-1",
    buildPublicMatchPath: (id) => `/match/${id}`,
    showToast,
    joinMatchRoom: vi.fn(),
    leaveMatchRoom: vi.fn(),
    allowReset,
    simpleScorer,
    copyOverlayLink,
    openIssueReport,
  };
  render(
    <ScoringAdaptersProvider value={adapters}>
      <ManageScore matchId={MATCH_ID} tabId="live" />
    </ScoringAdaptersProvider>,
  );
  if (simpleScorer) {
    await screen.findByTestId("simple-scorer");
  } else {
    await screen.findByRole("button", { name: /submit ball/i });
  }
  const scorePosts = () =>
    post.mock.calls.filter(([url]) => url === `/matches/${MATCH_ID}/score`).map(([, body]) => body);
  return { post, get, showToast, adapters, scorePosts, copyOverlayLink, openIssueReport };
};

let now;
let nowSpy;

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("theme", "light");
  window.matchMedia = () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} });
  now = 1_000_000_000;
  nowSpy = vi.spyOn(Date, "now").mockImplementation(() => now);
});

afterEach(() => {
  nowSpy?.mockRestore();
  vi.restoreAllMocks();
});

describe("one-tap scoring", () => {
  it("is off by default in the feature flags", () => {
    expect(featureFlags().simpleScorer).toBe(false);
  });

  it("records a four with one tap, no Submit button, and shows the last ball bar", async () => {
    const { scorePosts } = await openScorer();
    expect(screen.queryByRole("button", { name: /submit ball/i })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "4" }));

    await waitFor(() => expect(scorePosts()).toHaveLength(1));
    expect(scorePosts()[0]).toMatchObject({
      runs: 4,
      isWide: false,
      isNoBall: false,
      isBye: false,
      isLegBye: false,
      isWicket: false,
    });
    expect(await screen.findByText("Ali: FOUR")).toBeInTheDocument();
  });

  it.each([
    ["Wide", { runs: 1, isWide: true, isNoBall: false, isBye: false, isLegBye: false }],
    ["No ball", { runs: 1, isNoBall: true, isWide: false, isBye: false, isLegBye: false }],
    ["Bye", { runs: 1, isBye: true, isWide: false, isNoBall: false, isLegBye: false }],
    ["Leg bye", { runs: 1, isLegBye: true, isWide: false, isNoBall: false, isBye: false }],
  ])("%s then 1 sends the right body", async (label, expected) => {
    const { scorePosts } = await openScorer();
    fireEvent.click(screen.getByRole("button", { name: label }));

    const sheet = await screen.findByRole("dialog");
    fireEvent.click(within(sheet).getByRole("button", { name: "1" }));

    await waitFor(() => expect(scorePosts()).toHaveLength(1));
    expect(scorePosts()[0]).toMatchObject(expected);
  });

  it("asks only for runs off the bat on a no ball", async () => {
    await openScorer();
    fireEvent.click(screen.getByRole("button", { name: "No ball" }));

    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByText("Runs off the bat")).toBeInTheDocument();
    expect(within(sheet).getByRole("button", { name: "6" })).toBeInTheDocument();
    expect(within(sheet).queryByRole("button", { name: "5" })).toBeNull();
    expect(within(sheet).queryByText(/bye/i)).toBeNull();
  });

  it("ignores a second tap within 250 ms even when the first answer is back", async () => {
    const { scorePosts } = await openScorer();
    fireEvent.click(screen.getByRole("button", { name: "4" }));

    await waitFor(() => expect(scorePosts()).toHaveLength(1));
    await waitFor(() => expect(screen.getByRole("button", { name: "4" })).not.toBeDisabled());

    now += 249;
    fireEvent.click(screen.getByRole("button", { name: "4" }));
    await act(async () => {});
    expect(scorePosts()).toHaveLength(1);
  });

  it("records two balls when the answer is in between and the taps are over 250 ms apart", async () => {
    const { scorePosts } = await openScorer();
    fireEvent.click(screen.getByRole("button", { name: "4" }));
    await waitFor(() => expect(scorePosts()).toHaveLength(1));
    await waitFor(() => expect(screen.getByRole("button", { name: "4" })).not.toBeDisabled());

    now += 251;
    fireEvent.click(screen.getByRole("button", { name: "4" }));
    await waitFor(() => expect(scorePosts()).toHaveLength(2));
    expect(scorePosts()[0].clientBallId).toBeTruthy();
    expect(scorePosts()[1].clientBallId).toBeTruthy();
    expect(scorePosts()[0].clientBallId).not.toBe(scorePosts()[1].clientBallId);
  });

  it("shows the score at once while the ball is saving and disables the run buttons", async () => {
    const match = buildMatch({ runs: 10, wickets: 1, balls: 12 });
    const { post } = await openScorer({ match });
    expect(screen.getByText("10/1")).toBeInTheDocument();
    expect(screen.getByText("2.0 ov")).toBeInTheDocument();

    let release;
    post.mockImplementationOnce(
      (url, body) => new Promise((resolve) => {
        release = () => resolve({ data: { match: applyBall(match, body), duplicate: false } });
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "4" }));

    expect(await screen.findByText("14/1")).toBeInTheDocument();
    expect(screen.getByText("2.1 ov")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "4" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "0" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Wide" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "OUT" })).toBeDisabled();

    await act(async () => {
      release();
    });
    await waitFor(() => expect(screen.getByRole("button", { name: "4" })).not.toBeDisabled());
    expect(screen.getByText("14/1")).toBeInTheDocument();
  });

  it("puts the score back, says so, and reuses the id when the same ball is tapped again", async () => {
    const { post, scorePosts } = await openScorer();
    post.mockImplementationOnce(() => Promise.reject(new Error("Network down")));

    fireEvent.click(screen.getByRole("button", { name: "4" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Network down");
    expect(screen.getByText("10/1")).toBeInTheDocument();
    expect(screen.getByText("2.0 ov")).toBeInTheDocument();

    await waitFor(() => expect(screen.getByRole("button", { name: "4" })).not.toBeDisabled());
    fireEvent.click(screen.getByRole("button", { name: "4" }));
    await waitFor(() => expect(scorePosts()).toHaveLength(2));
    expect(scorePosts()[1].clientBallId).toBe(scorePosts()[0].clientBallId);
    expect(await screen.findByText("14/1")).toBeInTheDocument();
  });

  it("Undo sends one revert-ball request with no confirm box", async () => {
    const { post } = await openScorer();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));

    await waitFor(() => expect(post).toHaveBeenCalledWith(
      `/matches/${MATCH_ID}/revert-ball`,
      expect.objectContaining({ inningsIndex: 0, clientActionId: expect.any(String) }),
      expect.anything(),
    ));
    expect(post.mock.calls.filter(([url]) => url.endsWith("/revert-ball"))).toHaveLength(1);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("shows today's pad exactly when the flag is off", async () => {
    const { scorePosts } = await openScorer({ simpleScorer: false });
    expect(screen.queryByTestId("simple-scorer")).toBeNull();
    expect(screen.getByText("Runs & extras")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Submit ball" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Menu" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "4" }));
    fireEvent.click(screen.getByRole("button", { name: "Submit ball" }));
    await waitFor(() => expect(scorePosts()).toHaveLength(1));
    expect(scorePosts()[0].runs).toBe(4);
  });

  it("OUT opens today's wicket form and its Confirm records the ball", async () => {
    const { scorePosts } = await openScorer();
    fireEvent.click(screen.getByRole("button", { name: "OUT" }));

    expect(await screen.findByText("DISMISSAL DETAILS")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "bowled" }));
    fireEvent.change(screen.getByLabelText("Next Batsman"), { target: { value: "A-p3" } });
    fireEvent.click(screen.getByRole("button", { name: /confirm wicket details/i }));

    await waitFor(() => expect(scorePosts()).toHaveLength(1));
    expect(scorePosts()[0]).toMatchObject({
      runs: 0,
      isWicket: true,
      wicketType: "bowled",
      nextBatsmanId: "A-p3",
    });
    await waitFor(() => expect(screen.queryByText("DISMISSAL DETAILS")).toBeNull());
  });

  it("the ... menu offers the match actions and Full scoring pad shows today's pad", async () => {
    const { copyOverlayLink, openIssueReport } = await openScorer();
    fireEvent.click(screen.getByRole("button", { name: /more options/i }));

    const menu = await screen.findByRole("dialog");
    expect(within(menu).getByText("Live")).toBeInTheDocument();
    expect(within(menu).getByText("Scorecard")).toBeInTheDocument();
    expect(within(menu).getByText("Commentary")).toBeInTheDocument();
    expect(within(menu).getByText("Stats")).toBeInTheDocument();
    expect(within(menu).getByText("Copy OBS link")).toBeInTheDocument();
    expect(within(menu).getByText("Report an issue")).toBeInTheDocument();
    expect(within(menu).getByText("End innings")).toBeInTheDocument();
    expect(within(menu).queryByText(/reset/i)).toBeNull();

    fireEvent.click(within(menu).getByRole("button", { name: /copy obs link/i }));
    await waitFor(() => expect(copyOverlayLink).toHaveBeenCalled());
    expect(within(menu).getByRole("button", { name: /report an issue/i })).toBeInTheDocument();
    expect(openIssueReport).not.toHaveBeenCalled();

    fireEvent.click(within(menu).getByRole("button", { name: /full scoring pad/i }));
    expect(await screen.findByRole("button", { name: /submit ball/i })).toBeInTheDocument();
    expect(screen.queryByTestId("simple-scorer")).toBeNull();
  });

  it("offers Reset in the ... menu only when the host allows Reset", async () => {
    await openScorer({ allowReset: true });
    fireEvent.click(screen.getByRole("button", { name: /more options/i }));
    const menu = await screen.findByRole("dialog");
    expect(within(menu).getByRole("button", { name: /reset innings/i })).toBeInTheDocument();
    expect(within(menu).getByRole("button", { name: /reset match/i })).toBeInTheDocument();
  });
});
