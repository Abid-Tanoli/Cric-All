import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ScoringAdaptersProvider } from "@shared/scoring/ScoringAdapters";
import ManageScore from "@shared/scoring/ManageScore";
import { featureFlags } from "../config/features";

// Brief 5 (T3.4): OUT, next bowler and strike on the one-tap scoring screen.
// Rendered through ManageScore with the real scoring hook; only the API is a
// stand-in. Every dismissal sends one recordBall call on the last tap.

const MATCH_ID = "m-simple-wicket-1";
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
    isFreeHit = false,
    oversHistory = [],
    batting,
    bowling,
    ...rest
  } = overrides;
  return {
    _id: MATCH_ID,
    title: "Simple wicket fixture",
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
        isFreeHit,
        onStrikeBatsman: "A-p1",
        currentBatsman1: "A-p1",
        currentBatsman2: "A-p2",
        currentBowler: "B-p11",
        batting: batting || [
          { player: "A-p1", runs: 4, balls: 5 },
          { player: "A-p2", runs: 2, balls: 3 },
        ],
        bowling: bowling || [{ player: "B-p11", balls, maidens: 0, runs: 6, wickets: 0 }],
        oversHistory,
      },
    ],
    ...rest,
  };
};

// Simple server-side accounting for the API stand-in. Nothing here decides
// strike after a wicket or an over: the UI must leave that to the server.
const applyBall = (match, body) => {
  const next = structuredClone(match);
  const innings = next.innings[next.currentInnings];
  const extraRun = body.isWide || body.isNoBall ? 1 : 0;
  innings.runs += (body.runs || 0) + extraRun;
  if (!body.isWide && !body.isNoBall) innings.balls += 1;
  if (body.isWicket) innings.wickets += 1;
  const overs = innings.oversHistory || (innings.oversHistory = []);
  let over = overs[overs.length - 1];
  if (!over || (over.balls || []).length >= 6) {
    over = { overNumber: overs.length, bowler: body.bowlerId, balls: [] };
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
      serverMatch = applyBall(serverMatch, body);
      return Promise.resolve({ data: { match: serverMatch, duplicate: false, isOverComplete: false } });
    }
    if (url === `/matches/${MATCH_ID}/set-bowler`) {
      const updated = structuredClone(serverMatch);
      updated.innings[updated.currentInnings].currentBowler = body.bowlerId;
      serverMatch = updated;
      return Promise.resolve({ data: { match: updated } });
    }
    if (url === `/matches/${MATCH_ID}/revert-ball`) {
      return Promise.resolve({ data: { match: serverMatch, duplicate: false } });
    }
    return Promise.resolve({ data: { match: serverMatch } });
  });
  const put = vi.fn((url, body) => {
    if (url === `/matches/${MATCH_ID}/openers`) {
      const updated = structuredClone(serverMatch);
      const innings = updated.innings[updated.currentInnings];
      innings.currentBatsman1 = body.batsman1Id;
      innings.currentBatsman2 = body.batsman2Id;
      innings.onStrikeBatsman = body.batsman1Id;
      serverMatch = updated;
      return Promise.resolve({ data: { match: updated } });
    }
    return Promise.resolve({ data: { match: serverMatch } });
  });
  const get = vi.fn((url) => {
    if (url === `/matches/${MATCH_ID}`) return Promise.resolve({ data: serverMatch });
    if (url === `/matches/${MATCH_ID}/squads`) return Promise.resolve({ data: { matchId: MATCH_ID, teams: [] } });
    return Promise.resolve({ data: [] });
  });
  const showToast = vi.fn();
  const createTeamPlayer = vi.fn().mockResolvedValue({ _id: "B-p12", name: "New Bowler" });
  cleanup();
  const adapters = {
    api: { defaults: { baseURL: "" }, get, post, put, patch: vi.fn(), delete: vi.fn() },
    apiBaseUrl: "",
    getToken: () => null,
    fetchMatches: vi.fn().mockResolvedValue([match]),
    socket: null,
    navigate: vi.fn(),
    LinkComponent: ({ to, children, onClick, className, ...rest }) => (
      <a href={to} onClick={onClick} className={typeof className === "function" ? undefined : className} {...rest}>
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
    copyOverlayLink: vi.fn().mockResolvedValue(true),
    openIssueReport: vi.fn(),
    createTeamPlayer,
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
  return {
    post,
    put,
    get,
    showToast,
    adapters,
    createTeamPlayer,
    scorePosts: () =>
      post.mock.calls.filter(([url]) => url === `/matches/${MATCH_ID}/score`).map(([, body]) => body),
    openerPuts: () =>
      put.mock.calls.filter(([url]) => url === `/matches/${MATCH_ID}/openers`).map(([, body]) => body),
    bowlerPosts: () =>
      post.mock.calls.filter(([url]) => url === `/matches/${MATCH_ID}/set-bowler`).map(([, body]) => body),
  };
};

const chooseHowOut = async (label, { more = false } = {}) => {
  fireEvent.click(screen.getByRole("button", { name: "OUT" }));
  const sheet = await screen.findByRole("dialog");
  if (more) {
    fireEvent.click(within(sheet).getByRole("button", { name: "More" }));
  }
  fireEvent.click(within(sheet).getByRole("button", { name: label }));
  return await screen.findByRole("dialog");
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

describe("OUT, next bowler and strike on the one-tap screen", () => {
  it("shares the feature flag with Brief 4", () => {
    expect(featureFlags().simpleScorer).toBe(false);
  });

  it.each([
    ["Bowled", "bowled", {}],
    ["Caught", "caught", {}],
    ["Run out", "run out", { crossing: true }],
    ["LBW", "lbw", {}],
    ["Stumped", "stumped", {}],
    ["Hit wicket", "hit wicket", { more: true }],
    ["Obstructing the field", "obstructing the field", { more: true, crossing: true }],
    ["Hit the ball twice", "hit the ball twice", { more: true }],
    ["Timed out", "timed out", { more: true }],
  ])("%s sends the right wicket body", async (label, type, { more = false, crossing = false } = {}) => {
    const { scorePosts } = await openScorer();
    const sheet = await chooseHowOut(label, { more });

    if (crossing) {
      fireEvent.click(within(sheet).getByRole("button", { name: "2" }));
      fireEvent.click(within(sheet).getByLabelText("Batters crossed"));
    }

    fireEvent.click(within(sheet).getByRole("button", { name: "Lion 3" }));
    await waitFor(() => expect(scorePosts()).toHaveLength(1));
    expect(scorePosts()[0]).toMatchObject({
      isWicket: true,
      wicketType: type,
      nextBatsmanId: "A-p3",
      ...(crossing ? {
        runs: 2,
        dismissedPlayerId: "A-p1",
        didCross: true,
        wicketDidCross: true,
      } : { runs: 0 }),
    });
  });

  it("takes exactly 3 taps for bowled", async () => {
    const { scorePosts } = await openScorer();
    const click = vi.spyOn(fireEvent, "click");
    const sheet = await chooseHowOut("Bowled");
    fireEvent.click(within(sheet).getByRole("button", { name: "Lion 3" }));

    await waitFor(() => expect(scorePosts()).toHaveLength(1));
    expect(click).toHaveBeenCalledTimes(3);
    expect(scorePosts()[0]).toMatchObject({ wicketType: "bowled", nextBatsmanId: "A-p3" });
  });

  it("caught works without a fielder and includes one when picked", async () => {
    const first = await openScorer();
    let sheet = await chooseHowOut("Caught");
    fireEvent.click(within(sheet).getByRole("button", { name: "Lion 3" }));
    await waitFor(() => expect(first.scorePosts()).toHaveLength(1));
    expect(first.scorePosts()[0]).toMatchObject({ wicketType: "caught", nextBatsmanId: "A-p3" });
    expect(first.scorePosts()[0].fielderId).toBeUndefined();

    const second = await openScorer();
    sheet = await chooseHowOut("Caught");
    fireEvent.change(within(sheet).getByLabelText("Fielder"), { target: { value: "B-p1" } });
    fireEvent.click(within(sheet).getByRole("button", { name: "Lion 3" }));
    await waitFor(() => expect(second.scorePosts()).toHaveLength(1));
    expect(second.scorePosts()[0]).toMatchObject({
      wicketType: "caught",
      fielderId: "B-p1",
      nextBatsmanId: "A-p3",
    });
  });

  it("run out asks who is out, runs completed, crossing and fielder", async () => {
    const { scorePosts } = await openScorer();
    const sheet = await chooseHowOut("Run out");
    fireEvent.change(within(sheet).getByLabelText("Who is out"), { target: { value: "nonStriker" } });
    fireEvent.click(within(sheet).getByRole("button", { name: "3" }));
    fireEvent.click(within(sheet).getByLabelText("Batters crossed"));
    fireEvent.change(within(sheet).getByLabelText("Fielder"), { target: { value: "B-p2" } });
    fireEvent.click(within(sheet).getByRole("button", { name: "Lion 3" }));

    await waitFor(() => expect(scorePosts()).toHaveLength(1));
    expect(scorePosts()[0]).toMatchObject({
      runs: 3,
      isWicket: true,
      wicketType: "run out",
      dismissedPlayerId: "A-p2",
      didCross: true,
      wicketDidCross: true,
      fielderId: "B-p2",
      nextBatsmanId: "A-p3",
    });
  });

  it("on a free hit offers only the three allowed dismissals and says why", async () => {
    await openScorer({ match: buildMatch({ isFreeHit: true }) });
    const sheet = await chooseHowOut("Run out");
    expect(within(sheet).getByText(/free hit/i)).toBeInTheDocument();
    // Re-open to inspect the first sheet.
    fireEvent.click(within(sheet).getByRole("button", { name: "Close" }));
    fireEvent.click(screen.getByRole("button", { name: "OUT" }));
    const first = await screen.findByRole("dialog");
    expect(within(first).getByRole("button", { name: "Run out" })).toBeInTheDocument();
    expect(within(first).getByRole("button", { name: "Obstructing the field" })).toBeInTheDocument();
    expect(within(first).getByRole("button", { name: "Hit the ball twice" })).toBeInTheDocument();
    expect(within(first).queryByRole("button", { name: "Bowled" })).toBeNull();
    expect(within(first).queryByRole("button", { name: "Caught" })).toBeNull();
    expect(within(first).queryByRole("button", { name: "LBW" })).toBeNull();
    expect(within(first).queryByRole("button", { name: "Stumped" })).toBeNull();
    expect(within(first).queryByRole("button", { name: "More" })).toBeNull();
  });

  it("the last wicket asks for no new batter", async () => {
    const { scorePosts } = await openScorer({ match: buildMatch({ wickets: 9 }) });
    const sheet = await chooseHowOut("Bowled");
    expect(within(sheet).queryByRole("button", { name: "Lion 3" })).toBeNull();
    expect(within(sheet).getByText(/no new batter/i)).toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole("button", { name: "Confirm wicket" }));

    await waitFor(() => expect(scorePosts()).toHaveLength(1));
    expect(scorePosts()[0]).toMatchObject({ isWicket: true, wicketType: "bowled" });
    expect(scorePosts()[0].nextBatsmanId).toBeUndefined();
  });

  it("offers a retired hurt batter again, not one who is out or at the crease", async () => {
    const match = buildMatch({
      batting: [
        { player: "A-p1", runs: 4, balls: 5 },
        { player: "A-p2", runs: 2, balls: 3 },
        { player: "A-p3", runs: 5, balls: 4, isRetiredHurt: true },
        { player: "A-p4", runs: 0, balls: 1, isOut: true },
        { player: "A-p5", runs: 2, balls: 3 },
      ],
    });
    await openScorer({ match });
    const sheet = await chooseHowOut("Bowled");
    expect(within(sheet).getByRole("button", { name: /Lion 3.*return/i })).toBeInTheDocument();
    expect(within(sheet).queryByRole("button", { name: "Lion 4" })).toBeNull();
    expect(within(sheet).queryByRole("button", { name: "Lion 5" })).toBeNull();
  });

  it("opens the next bowler by itself, hides last over's bowler and chooses in one tap", async () => {
    const match = buildMatch({
      balls: 6,
      currentBowler: "B-p11",
      bowling: [
        { player: "B-p11", balls: 6, maidens: 0, runs: 6, wickets: 0 },
        { player: "B-p2", balls: 24, maidens: 0, runs: 28, wickets: 1 },
      ],
      oversHistory: [{
        overNumber: 0,
        bowler: "B-p11",
        balls: Array.from({ length: 6 }, (_, i) => ({
          _id: `b${i}`,
          runs: 1,
          bowler: "B-p11",
        })),
      }],
    });
    const { bowlerPosts, createTeamPlayer, adapters } = await openScorer({ match });
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByText(/over complete/i)).toBeInTheDocument();
    expect(within(sheet).queryByRole("button", { name: /Bilal/ })).toBeNull();
    const quota = within(sheet).getByRole("button", { name: /Tiger 2/ });
    expect(quota).toBeDisabled();
    expect(quota).toHaveTextContent(/quota/i);

    fireEvent.click(within(sheet).getByRole("button", { name: "+ New player" }));
    fireEvent.change(within(sheet).getByPlaceholderText("Player name"), { target: { value: "New Bowler" } });
    fireEvent.click(within(sheet).getByRole("button", { name: "Create & select" }));
    await waitFor(() => expect(createTeamPlayer).toHaveBeenCalled());
    expect(bowlerPosts()).toHaveLength(1);
    expect(bowlerPosts()[0].bowlerId).toBe("B-p12");
    expect(adapters.createTeamPlayer).toHaveBeenCalled();
  });

  it("next bowler saves with setRole in one tap when no quota blocks anyone", async () => {
    const match = buildMatch({
      balls: 6,
      currentBowler: "B-p11",
      oversHistory: [{
        overNumber: 0,
        bowler: "B-p11",
        balls: Array.from({ length: 6 }, (_, i) => ({ _id: `b${i}`, runs: 1, bowler: "B-p11" })),
      }],
    });
    const { bowlerPosts } = await openScorer({ match });
    const sheet = await screen.findByRole("dialog");
    fireEvent.click(within(sheet).getByRole("button", { name: /Tiger 1(?!\d)/ }));

    await waitFor(() => expect(bowlerPosts()).toHaveLength(1));
    expect(bowlerPosts()[0]).toMatchObject({ bowlerId: "B-p1" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("tapping either batter opens Swap strike, which sends two different ids to /openers", async () => {
    const { openerPuts, put } = await openScorer();
    fireEvent.click(screen.getByRole("button", { name: /Ali.*on strike/i }));

    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByRole("button", { name: "Swap strike" })).toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole("button", { name: "Swap strike" }));

    await waitFor(() => expect(openerPuts()).toHaveLength(1));
    expect(openerPuts()[0]).toEqual({
      inningsIndex: 0,
      batsman1Id: "A-p2",
      batsman2Id: "A-p1",
    });
    expect(put.mock.calls.filter(([url]) => url.includes("/openers"))).toHaveLength(1);
    await waitFor(() => expect(screen.getByRole("button", { name: /Umar.*on strike/i })).toBeInTheDocument());
  });

  it("keeps the old wicket form on the full scoring pad and when the flag is off", async () => {
    const full = await openScorer();
    fireEvent.click(screen.getByRole("button", { name: /more options/i }));
    const menu = await screen.findByRole("dialog");
    fireEvent.click(within(menu).getByRole("button", { name: /full scoring pad/i }));
    expect(await screen.findByRole("button", { name: /submit ball/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Wicket" }));
    expect(await screen.findByText("DISMISSAL DETAILS")).toBeInTheDocument();
    expect(screen.queryByText("How out?")).toBeNull();
    expect(full.scorePosts()).toHaveLength(0);

    await openScorer({ simpleScorer: false });
    expect(screen.queryByTestId("simple-scorer")).toBeNull();
    expect(screen.getByRole("button", { name: "Wicket" })).toBeInTheDocument();
  });
});
