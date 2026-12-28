import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import RequestDeletionButton from "../../components/RequestDeletionButton";
import IssueReportButton from "../../components/IssueReportButton";
import {
  addOrgTeamPlayer,
  createOrgMatch,
  getMatchDetail,
  getMatchScorerCandidates,
  getMatchScorers,
  getMatchSquads,
  listOrgMatches,
  listOrgTeamsManaged,
  respondToMatchRequest,
  searchOpponentTeams,
  setMatchPlayingXI,
  setMatchScorers,
  setMatchSuperSub,
  setMatchTeamRoles,
  setMatchToss,
  setMatchTwelfthMan,
  updateOrgMatch,
} from "../../services/organizationApi";
import { formatDate, roleLabels } from "../../lib/orgUi";
import { Banner, Field, cardSubtle, eyebrow, sectionTitle } from "./orgStyles";
import { Button, Card, Dialog, DialogContent, DialogFooter, DialogTitle, Input, NativeSelect } from "@shared/ui/shadcn";
import { HelpButton } from "@shared/ui/patterns";
import { playersPerSide } from "@shared/scoring/utils/sideSize";
import { matchTypeLabel } from "../../utils/matchHelpers";

// "Custom" (T1.3): the owner types the overs; every other type fixes its own.
const MATCH_TYPES = ["T10", "T20", "6 Overs", "8 Overs", "ODI", "Test", "Tape Ball", "Super Over", "Custom"];
const MATCH_TYPE_LABELS = { Custom: "Custom overs" };
const BALL_TYPES = [
  { value: "", label: "Not set" },
  { value: "hard", label: "Hard ball" },
  { value: "tape", label: "Tape ball" },
  { value: "tennis", label: "Tennis ball" },
];

const emptyMatch = {
  teamA: "", teamB: "", matchType: "T20", venue: "", startAt: "", eventId: "", useAiCommentary: false,
  totalOvers: "", maxBowlerOvers: "", ballType: "", playersPerSide: 11,
};

const wholeNumber = (value) => (value === "" || value == null ? null : Number(value));

/** Client-side copy of the server's overs rules; "" when the form is fine. */
function oversProblem(form) {
  const overs = wholeNumber(form.totalOvers);
  const quota = wholeNumber(form.maxBowlerOvers);
  const sideSize = wholeNumber(form.playersPerSide);
  if (form.matchType === "Custom" && (!Number.isInteger(overs) || overs < 1 || overs > 50)) {
    return "Enter the overs: a whole number from 1 to 50.";
  }
  if (sideSize !== null && (!Number.isInteger(sideSize) || sideSize < 2 || sideSize > 11)) {
    return "Players a side must be a whole number from 2 to 11.";
  }
  if (quota !== null && (!Number.isInteger(quota) || quota < 1 || quota > 50)) {
    return "Max overs per bowler must be a whole number from 1 to 50.";
  }
  if (form.matchType === "Custom" && quota !== null && quota > overs) {
    return "A bowler cannot bowl more overs than the match has.";
  }
  return "";
}

/** The overs keys the API accepts for this form (totalOvers only with Custom). */
function oversPayload(form, { clear = false } = {}) {
  const quota = wholeNumber(form.maxBowlerOvers);
  const sideSize = wholeNumber(form.playersPerSide);
  return {
    ...(form.matchType === "Custom" ? { totalOvers: wholeNumber(form.totalOvers) } : {}),
    ...(quota !== null ? { maxBowlerOvers: quota } : clear ? { maxBowlerOvers: null } : {}),
    ...(form.ballType ? { ballType: form.ballType } : clear ? { ballType: null } : {}),
    playersPerSide: Number.isInteger(sideSize) && sideSize >= 2 && sideSize <= 11 ? sideSize : 11,
  };
}

function OversFields({ form, set }) {
  return (
    <>
      {form.matchType === "Custom" ? (
        <Field label="Overs *">
          <Input type="number" inputMode="numeric" min={1} max={50} step={1} value={form.totalOvers ?? ""} onChange={set("totalOvers")} required />
        </Field>
      ) : null}
      <Field label="Max overs per bowler" hint="Optional. Empty = the format's limit, or overs ÷ 5 rounded up.">
        <Input type="number" inputMode="numeric" min={1} max={50} step={1} value={form.maxBowlerOvers ?? ""} onChange={set("maxBowlerOvers")} />
      </Field>
      <Field label="Ball type">
        <NativeSelect value={form.ballType || ""} onChange={set("ballType")}>
          {BALL_TYPES.map((ball) => (
            <option key={ball.value} value={ball.value}>
              {ball.label}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field label="Players a side">
        <NativeSelect value={form.playersPerSide ?? 11} onChange={set("playersPerSide")}>
          {Array.from({ length: 10 }, (_, index) => index + 2).map((count) => (
            <option key={count} value={count}>
              {count}
            </option>
          ))}
        </NativeSelect>
      </Field>
    </>
  );
}

const toDateInput = (value) => (value ? new Date(value).toISOString().slice(0, 10) : "");

const teamName = (team) => team?.name || "Unknown team";

// A guest side is an opponent that is not on CricAll (created from the match
// form). It is never one of "your teams", but it is offered again as a past
// opponent.
export const NEW_OPPONENT = "__new_opponent__";
// Another club's real team on CricAll: the fixture becomes a request that club
// must accept before it can be set up or scored (QA gap 2).
export const OTHER_CLUB = "__other_club__";
const ownTeamsOf = (teams) => (teams || []).filter((team) => !team.isGuest);
const guestTeamsOf = (teams) => (teams || []).filter((team) => team.isGuest);

const idOf = (value) => String(value?._id || value || "");

const EMPTY_SELECTION = {
  xi: [],
  captain: "",
  viceCaptain: "",
  wicketKeepers: [],
  twelfthMan: "",
  superSub: "",
};

const playerName = (player) => player?.name || "Unknown player";

/**
 * Single-match setup for the organization owner.
 *
 * The optional 15-player squad step is gone: the XI, the separate 12th Man and
 * Super Sub nominations, and the team roles all come from the full competition squad that
 * GET /matches/:id/squads resolves (tournament squad -> event squad -> the
 * club's whole roster). A new player can be created without leaving the picker.
 */
export function MatchSetup({ orgId, match, onClose, onSaved }) {
  const [detail, setDetail] = useState(null);
  const [squadsById, setSquadsById] = useState({});
  const [selection, setSelection] = useState({});
  const [search, setSearch] = useState({});
  const [toss, setToss] = useState({ winner: "", decision: "bat" });
  const [addFor, setAddFor] = useState(null);
  const [newPlayer, setNewPlayer] = useState({ name: "", role: "", phone: "" });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [notice, setNotice] = useState("");

  const matchTeams = match.teams || [];
  // An away fixture (another club hosts it): this club sets only its own team.
  // The toss and the other side stay with the host.
  const isAway = Boolean(match.isAway);
  const ownTeamIds = new Set((match.ownTeamIds || []).map(String));
  const editableTeams = isAway ? matchTeams.filter((team) => ownTeamIds.has(idOf(team))) : matchTeams;
  const sideSize = playersPerSide(detail?.playersPerSide !== undefined ? detail : match);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setErr("");
    Promise.all([getMatchDetail(match._id), getMatchSquads(match._id)])
      .then(([full, squadResponse]) => {
        if (!alive) return;
        const nextSquads = {};
        for (const row of squadResponse?.teams || []) {
          nextSquads[idOf(row.team)] = row;
        }

        const nextSelection = {};
        for (const team of matchTeams) {
          const teamId = idOf(team);
          const xiEntry = (full.playingXI || []).find((entry) => idOf(entry.team) === teamId);
          const roles = (full.teamRoles || []).find((entry) => idOf(entry.team) === teamId);
          const twelfth = (full.twelfthMan || []).find((entry) => idOf(entry.team) === teamId);
          const superSub = (full.superSub || []).find((entry) => idOf(entry.team) === teamId);
          nextSelection[teamId] = {
            xi: (xiEntry?.players || []).map(idOf),
            captain: idOf(roles?.captain),
            viceCaptain: idOf(roles?.viceCaptain),
            wicketKeepers: (roles?.wicketKeepers || []).map(idOf),
            twelfthMan: idOf(twelfth?.player),
            superSub: idOf(superSub?.player),
          };
        }

        setDetail(full);
        setSquadsById(nextSquads);
        setSelection(nextSelection);
        setToss({
          winner: idOf(full.tossWinner),
          decision: full.tossDecision || "bat",
        });
        setLoading(false);
      })
      .catch((error) => {
        if (!alive) return;
        setErr(error.message || "Could not load the match setup");
        setLoading(false);
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match._id]);

  const squadFor = (teamId) => squadsById[teamId]?.squad || [];
  const sourceFor = (teamId) => squadsById[teamId]?.squadSource || "roster";
  const selectionFor = (teamId) => selection[teamId] || EMPTY_SELECTION;

  const setTeamSelection = (teamId, patch) => {
    setSelection((prev) => ({
      ...prev,
      [teamId]: { ...(prev[teamId] || EMPTY_SELECTION), ...patch },
    }));
  };

  const togglePlayer = (teamId, playerId) => {
    const current = selectionFor(teamId);
    const adding = !current.xi.includes(playerId);
    if (adding) {
      const cleared = [];
      if (current.twelfthMan === playerId) cleared.push("12th Man");
      if (current.superSub === playerId) cleared.push("Super Sub");
      if (cleared.length) {
        const player = squadFor(teamId).find((entry) => idOf(entry) === playerId);
        setNotice(
          `${playerName(player)} was removed as ${cleared.join(" and ")} because they are now in the Playing XI.`
        );
      }
    }
    setSelection((prev) => {
      const selected = prev[teamId] || EMPTY_SELECTION;
      if (selected.xi.includes(playerId)) {
        return {
          ...prev,
          [teamId]: {
            ...selected,
            xi: selected.xi.filter((id) => id !== playerId),
            captain: selected.captain === playerId ? "" : selected.captain,
            viceCaptain: selected.viceCaptain === playerId ? "" : selected.viceCaptain,
            wicketKeepers: selected.wicketKeepers.filter((id) => id !== playerId),
          },
        };
      }
      if (selected.xi.length >= sideSize) return prev;
      return {
        ...prev,
        [teamId]: {
          ...selected,
          xi: [...selected.xi, playerId],
          twelfthMan: selected.twelfthMan === playerId ? "" : selected.twelfthMan,
          superSub: selected.superSub === playerId ? "" : selected.superSub,
        },
      };
    });
  };

  const chooseReserveRole = (teamId, role, playerId) => {
    const current = selectionFor(teamId);
    const otherRole = role === "twelfthMan" ? "superSub" : "twelfthMan";
    const otherLabel = role === "twelfthMan" ? "Super Sub" : "12th Man";
    const patch = { [role]: playerId };
    if (playerId && current[otherRole] === playerId) {
      patch[otherRole] = "";
      const player = squadFor(teamId).find((entry) => idOf(entry) === playerId);
      setNotice(`${playerName(player)} can hold only one reserve role, so their ${otherLabel} nomination was cleared.`);
    }
    setTeamSelection(teamId, patch);
  };

  const chooseCaptain = (teamId, playerId) => {
    const current = selectionFor(teamId);
    setTeamSelection(teamId, {
      captain: playerId,
      viceCaptain: current.viceCaptain === playerId ? "" : current.viceCaptain,
    });
  };

  const chooseViceCaptain = (teamId, playerId) => {
    const current = selectionFor(teamId);
    setTeamSelection(teamId, {
      viceCaptain: playerId,
      captain: current.captain === playerId ? "" : current.captain,
    });
  };

  const chooseWicketKeeper = (teamId, playerId) => {
    setTeamSelection(teamId, { wicketKeepers: playerId ? [playerId] : [] });
  };

  const submitNewPlayer = async (teamId) => {
    const name = newPlayer.name.trim();
    if (!name) {
      setErr("A player name is required.");
      return;
    }
    setBusy(true);
    setErr("");
    setNotice("");
    try {
      const response = await addOrgTeamPlayer(orgId, teamId, {
        name,
        ...(newPlayer.role.trim() ? { role: newPlayer.role.trim() } : {}),
        ...(newPlayer.phone.trim() ? { phone: newPlayer.phone.trim() } : {}),
      });
      const created = response?.player;
      if (created) {
        const player = {
          _id: idOf(created),
          name: created.name,
          role: created.role || "",
          playingRole: created.playingRole || created.role || "",
          battingPosition: created.battingPosition || "",
        };
        setSquadsById((prev) => {
          const row = prev[teamId] || {
            team: { _id: teamId },
            squad: [],
            squadSource: "roster",
          };
          return {
            ...prev,
            [teamId]: { ...row, squad: [...(row.squad || []), player] },
          };
        });
        setSelection((prev) => {
          const current = prev[teamId] || EMPTY_SELECTION;
          if (current.xi.length >= sideSize || current.xi.includes(player._id)) return prev;
          return { ...prev, [teamId]: { ...current, xi: [...current.xi, player._id] } };
        });
        setNotice(`${player.name} added${selectionFor(teamId).xi.length < sideSize ? " and selected." : "."}`);
      }
      setNewPlayer({ name: "", role: "", phone: "" });
      setAddFor(null);
    } catch (error) {
      setErr(error.message || "Could not add the player");
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    const teamsToSave = editableTeams
      .map(idOf)
      .filter((teamId) => selectionFor(teamId).xi.length === sideSize);
    const saveToss = !isAway && Boolean(toss.winner);

    if (!teamsToSave.length && !saveToss) {
      setErr(isAway ? `Pick a full Playing XI (${sideSize} players) first.` : `Pick a full Playing XI (${sideSize} players) or record the toss first.`);
      return;
    }

    const allXI = new Set(teamsToSave.flatMap((teamId) => selectionFor(teamId).xi));
    const reserveIds = [];
    for (const teamId of teamsToSave) {
      const current = selectionFor(teamId);
      if ([current.twelfthMan, current.superSub].some((id) => id && allXI.has(id))) {
        setErr("The 12th Man and Super Sub must be outside the Playing XI.");
        return;
      }
      if (current.twelfthMan && current.twelfthMan === current.superSub) {
        setErr("A player cannot be both 12th Man and Super Sub.");
        return;
      }
      reserveIds.push(current.twelfthMan, current.superSub);
    }
    const assignedReserves = reserveIds.filter(Boolean);
    if (new Set(assignedReserves).size !== assignedReserves.length) {
      setErr("A player may hold only one 12th Man or Super Sub role.");
      return;
    }

    setBusy(true);
    setErr("");
    setNotice("");
    try {
      // Clear stored reserve roles before the XI when a nomination changed, so
      // a player moving into the XI is never blocked by the previous nomination.
      for (const team of editableTeams) {
        const teamId = idOf(team);
        const current = selectionFor(teamId);
        const storedTwelfth = (detail?.twelfthMan || []).find((entry) => idOf(entry.team) === teamId);
        const storedSuperSub = (detail?.superSub || []).find((entry) => idOf(entry.team) === teamId);
        if (idOf(storedTwelfth?.player) && idOf(storedTwelfth?.player) !== current.twelfthMan) {
          await setMatchTwelfthMan(match._id, teamId, null);
        }
        if (idOf(storedSuperSub?.player) && idOf(storedSuperSub?.player) !== current.superSub) {
          await setMatchSuperSub(match._id, teamId, null);
        }
      }

      if (saveToss) {
        await setMatchToss(match._id, toss.winner, toss.decision);
      }

      let rolesMissing = false;
      for (const teamId of teamsToSave) {
        const current = selectionFor(teamId);
        await setMatchPlayingXI(match._id, teamId, current.xi);
        if (current.captain && current.viceCaptain && current.wicketKeepers.length) {
          await setMatchTeamRoles(match._id, {
            teamId,
            captain: current.captain,
            viceCaptain: current.viceCaptain,
            wicketKeepers: current.wicketKeepers,
          });
        } else {
          rolesMissing = true;
        }
        if (current.twelfthMan && idOf((detail?.twelfthMan || []).find((entry) => idOf(entry.team) === teamId)?.player) !== current.twelfthMan) {
          await setMatchTwelfthMan(match._id, teamId, current.twelfthMan);
        }
        if (current.superSub && idOf((detail?.superSub || []).find((entry) => idOf(entry.team) === teamId)?.player) !== current.superSub) {
          await setMatchSuperSub(match._id, teamId, current.superSub);
        }
      }

      onSaved(
        rolesMissing
          ? "Playing XI saved. Choose a captain, vice-captain and wicket-keeper."
          : "Match setup saved."
      );
    } catch (error) {
      setErr(error.message || "Could not save the match setup");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="mt-3 rounded-xl border border-border bg-background p-4">
        <p className="text-sm font-semibold text-muted-foreground">Loading match setup…</p>
      </div>
    );
  }

  return (
    <div className="mt-3 space-y-5 rounded-xl border border-border bg-background p-4">
      {err ? <Banner kind="error">{err}</Banner> : null}
      {notice ? <Banner kind="success">{notice}</Banner> : null}

      {isAway ? (
        <p className="text-sm font-semibold text-muted-foreground">
          {match.host?.name ? `${match.host.name} hosts this match.` : "Another club hosts this match."} You pick your own team here; the host records the toss and runs the scoring.
        </p>
      ) : (
      <div className="rounded-xl border border-border bg-card p-4">
        <p className={eyebrow}>Toss</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field label="Toss winner">
            <NativeSelect
              value={toss.winner}
              onChange={(event) => setToss((prev) => ({ ...prev, winner: event.target.value }))}
            >
              <option value="">— Not set —</option>
              {matchTeams.map((team) => (
                <option key={idOf(team)} value={idOf(team)}>
                  {teamName(team)}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Decision">
            <NativeSelect
              value={toss.decision}
              onChange={(event) => setToss((prev) => ({ ...prev, decision: event.target.value }))}
              disabled={!toss.winner}
            >
              <option value="bat">Bat first</option>
              <option value="bowl">Bowl first</option>
            </NativeSelect>
          </Field>
        </div>
      </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {editableTeams.map((team) => {
          const teamId = idOf(team);
          const current = selectionFor(teamId);
          const squad = squadFor(teamId);
          const query = (search[teamId] || "").trim().toLowerCase();
          const visible = query
            ? squad.filter((player) => playerName(player).toLowerCase().includes(query))
            : squad;
          const xiPlayers = squad.filter((player) => current.xi.includes(idOf(player)));
          const bench = squad.filter((player) => !current.xi.includes(idOf(player)));
          const twelfthOptions = bench.filter((player) => idOf(player) !== current.superSub);
          const superSubOptions = bench.filter((player) => idOf(player) !== current.twelfthMan);
          const isRosterSource = sourceFor(teamId) === "roster";

          return (
            <div key={teamId} className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className={eyebrow}>Playing XI</p>
                  <p className="mt-1 text-sm font-bold capitalize">{teamName(team)}</p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-sm font-bold capitalize ${
                    current.xi.length === sideSize
                      ? "bg-success/5 text-success"
                      : "bg-background text-muted-foreground"
                  }`}
                >
                  {current.xi.length}/{sideSize}
                </span>
              </div>

              <p className="mt-2 text-sm font-bold capitalize text-muted-foreground">
                {sourceFor(teamId) === "tournament"
                  ? "From the tournament squad"
                  : sourceFor(teamId) === "event"
                    ? "From the event squad"
                    : "From the club roster"}
              </p>

              <Input
                type="search"
                value={search[teamId] || ""}
                onChange={(event) =>
                  setSearch((prev) => ({ ...prev, [teamId]: event.target.value }))
                }
                placeholder="Search players…"
                className="mt-3"
                aria-label={`Search ${teamName(team)} players`}
              />

              {squad.length === 0 ? (
                <p className="mt-3 text-sm font-semibold text-muted-foreground">
                  This team has no players yet. Add one below or under Teams.
                </p>
              ) : (
                <div className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1">
                  {visible.length === 0 ? (
                    <p className="text-sm font-semibold text-muted-foreground">No player matches that search.</p>
                  ) : null}
                  {visible.map((player) => {
                    const playerId = idOf(player);
                    const on = current.xi.includes(playerId);
                    return (
                      <button
                        key={playerId}
                        type="button"
                        onClick={() => togglePlayer(teamId, playerId)}
                        aria-pressed={on}
                        className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left transition ${
                          on
                            ? "border-link bg-link text-link-foreground"
                            : "border-border bg-background text-foreground hover:border-link/60"
                        }`}
                      >
                        <span className="truncate text-sm font-bold capitalize">
                          {playerName(player)}
                        </span>
                        <span
                          className={`shrink-0 text-sm font-bold capitalize ${
                            on ? "text-white/80" : "text-muted-foreground"
                          }`}
                        >
                          {player.playingRole || player.role || ""}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {isRosterSource ? (
                addFor === teamId ? (
                  <div className="mt-3 space-y-2 rounded-lg border border-border bg-background p-3">
                    <Input
                      value={newPlayer.name}
                      onChange={(event) =>
                        setNewPlayer((prev) => ({ ...prev, name: event.target.value }))
                      }
                      placeholder="Player name *"
                      aria-label={`New ${teamName(team)} player name`}
                    />
                    <div className="grid gap-2 sm:grid-cols-2">
                      <Input
                        value={newPlayer.role}
                        onChange={(event) =>
                          setNewPlayer((prev) => ({ ...prev, role: event.target.value }))
                        }
                        placeholder="Role (optional)"
                        aria-label={`New ${teamName(team)} player role`}
                      />
                      <Input
                        value={newPlayer.phone}
                        onChange={(event) =>
                          setNewPlayer((prev) => ({ ...prev, phone: event.target.value }))
                        }
                        placeholder="Phone (optional)"
                        inputMode="tel"
                        aria-label={`New ${teamName(team)} player phone`}
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        onClick={() => submitNewPlayer(teamId)}
                        disabled={busy}
                      >
                        {busy ? "Adding…" : "Add player"}
                      </Button>
                      <Button variant="outline"
                        type="button"
                        onClick={() => {
                          setAddFor(null);
                          setNewPlayer({ name: "", role: "", phone: "" });
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button variant="outline"
                    type="button"
                    onClick={() => {
                      setAddFor(teamId);
                      setNewPlayer({ name: "", role: "", phone: "" });
                      setErr("");
                    }}
                    className="mt-3 w-full"
                  >
                    + Add new player
                  </Button>
                )
              ) : null}

              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <Field label="Captain">
                  <NativeSelect
                    value={current.captain}
                    onChange={(event) => chooseCaptain(teamId, event.target.value)}
                    disabled={xiPlayers.length === 0}
                  >
                    <option value="">—</option>
                    {xiPlayers.map((player) => (
                      <option key={idOf(player)} value={idOf(player)}>
                        {playerName(player)}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
                <Field label="Vice-captain">
                  <NativeSelect
                    value={current.viceCaptain}
                    onChange={(event) => chooseViceCaptain(teamId, event.target.value)}
                    disabled={xiPlayers.length === 0}
                  >
                    <option value="">—</option>
                    {xiPlayers.map((player) => (
                      <option key={idOf(player)} value={idOf(player)}>
                        {playerName(player)}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
                <Field label="Wicket-keeper">
                  <NativeSelect
                    value={current.wicketKeepers[0] || ""}
                    onChange={(event) => chooseWicketKeeper(teamId, event.target.value)}
                    disabled={xiPlayers.length === 0}
                  >
                    <option value="">—</option>
                    {xiPlayers.map((player) => (
                      <option key={idOf(player)} value={idOf(player)}>
                        {playerName(player)}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Field
                  label="12th Man (optional)"
                  hint="Outside the XI; not the Super Sub. Used by the swap rule."
                >
                  <NativeSelect
                    aria-label={`${teamName(team)} 12th Man`}
                    value={current.twelfthMan}
                    onChange={(event) => chooseReserveRole(teamId, "twelfthMan", event.target.value)}
                  >
                    <option value="">— None —</option>
                    {twelfthOptions.map((player) => (
                      <option key={idOf(player)} value={idOf(player)}>
                        {playerName(player)}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
                <Field
                  label="Super Sub (optional)"
                  hint="Outside the XI; not the 12th Man. Stored separately; scoring is unchanged."
                >
                  <NativeSelect
                    aria-label={`${teamName(team)} Super Sub`}
                    value={current.superSub}
                    onChange={(event) => chooseReserveRole(teamId, "superSub", event.target.value)}
                  >
                    <option value="">— None —</option>
                    {superSubOptions.map((player) => (
                      <option key={idOf(player)} value={idOf(player)}>
                        {playerName(player)}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={save} disabled={busy}>
          {busy ? "Saving…" : "Save setup"}
        </Button>
        <Button variant="outline" type="button" onClick={onClose}>
          Close
        </Button>
      </div>
    </div>
  );
}

/**
 * Owner-facing scorer picker. Candidates are the active members whose roles
 * grant score_match in the host club and, in a club vs club fixture, in the
 * visiting club (the server lists them; it repeats the check on save). An empty
 * selection is meaningful — it restores the club-wide scoring rule.
 */
export function ScorerAssignmentPanel({ orgId, match, onClose, onSaved }) {
  const [members, setMembers] = useState([]);
  const [selected, setSelected] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setErr("");
    Promise.all([getMatchScorers(match._id), getMatchScorerCandidates(match._id)])
      .then(([assignment, response]) => {
        if (!alive) return;
        const eligible = (Array.isArray(response?.candidates) ? response.candidates : []).map((row) => ({
          _id: row._id,
          user: { _id: row._id, name: row.name },
          roles: row.roles || [],
          club: row.club || null,
        }));
        const assigned = (assignment?.assignedScorers || []).map(idOf);
        setMembers(eligible);
        setSelected(
          assigned.filter((id) => eligible.some((row) => idOf(row.user) === id))
        );
      })
      .catch((error) => {
        if (alive) setErr(error.message || "Could not load scorers");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [orgId, match._id]);

  // Name the club on each row only when both clubs supply scorers.
  const twoClubs = members.some((row) => row.club && !row.club.isHost);

  const toggle = (userId) => {
    setSelected((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const save = async (ids) => {
    setSaving(true);
    setErr("");
    try {
      const response = await setMatchScorers(match._id, ids);
      onSaved?.(
        (response?.assignedScorers || []).length
          ? "Scorer assignment saved."
          : "Scorer assignment cleared. Anyone with scoring access can score."
      );
    } catch (error) {
      setErr(error.message || "Could not save the scorer assignment");
    } finally {
      setSaving(false);
    }
  };

  // Kit Dialog: bottom sheet on phones, centred from 640px; Escape, a tap
  // outside and the phone Back button all close it. The accessible name stays
  // "Assign scorers" (aria-label instead of the visible "Scorer" title).
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose?.(); }}>
      <DialogContent
        showClose={false}
        aria-label="Assign scorers"
        aria-labelledby={undefined}
        aria-describedby={undefined}
        data-testid="scorer-modal"
        className="max-h-[85dvh] w-full gap-0 overflow-hidden p-0 pb-[env(safe-area-inset-bottom,0px)]"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
          <div>
            <DialogTitle className="text-base">Scorer</DialogTitle>
            <p className="mt-1 text-sm text-muted-foreground">
              Who may score this fixture?
            </p>
          </div>
          <Button variant="outline" onClick={onClose} aria-label="Close scorer picker">
            Close
          </Button>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
          {err ? <Banner kind="error">{err}</Banner> : null}
          {loading ? (
            <p className="text-sm font-semibold text-muted-foreground">Loading eligible scorers…</p>
          ) : (
            <>
              {selected.length === 0 ? (
                <p data-testid="scorer-unrestricted" className="rounded-ui bg-background px-3 py-2 text-sm font-semibold text-foreground">
                  Anyone with scoring access
                </p>
              ) : (
                <p className="rounded-ui bg-background px-3 py-2 text-sm font-semibold text-foreground">
                  Assigned: {members.filter((row) => selected.includes(idOf(row.user))).map((row) => row.user.name).join(", ")}
                </p>
              )}
              <p className="text-sm text-muted-foreground">
                No one selected means anyone with scoring access can score.
              </p>
              {members.length === 0 ? (
                <p className="text-sm font-semibold text-muted-foreground">
                  No eligible members yet. Invite a Scorer from Members first.
                </p>
              ) : (
                <ul className="space-y-2" data-testid="scorer-candidates">
                  {members.map((row) => {
                    const userId = idOf(row.user);
                    return (
                      <li key={row._id || userId}>
                        <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-ui border border-border bg-background px-3 py-2 text-sm text-foreground has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring">
                          <input
                            type="checkbox"
                            className="size-5 shrink-0 accent-[var(--primary)]"
                            aria-label={`assign ${row.user.name}`}
                            checked={selected.includes(userId)}
                            onChange={() => toggle(userId)}
                          />
                          <span className="min-w-0">
                            <span className="block truncate font-bold">{row.user.name}</span>
                            <span className="block text-sm font-semibold capitalize text-muted-foreground">
                              {roleLabels(row.roles || [])}
                            </span>
                            {twoClubs && row.club?.name ? (
                              <span className="block truncate text-sm font-semibold text-muted-foreground">
                                {row.club.name}
                              </span>
                            ) : null}
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}
        </div>

        <DialogFooter className="flex-row flex-wrap justify-start border-t border-border px-4 py-3 sm:justify-start">
          <Button onClick={() => save(selected)} disabled={loading || saving}>
            {saving ? "Saving…" : "Save"}
          </Button>
          <Button variant="outline" onClick={() => save([])} disabled={loading || saving}>
            Clear
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function MatchForm({ orgId, teams, events = [], initial, seriesId, defaults, onDone, onCancel }) {
  const ownTeams = ownTeamsOf(teams);
  const pastOpponents = guestTeamsOf(teams);
  // A guest opponent or another club's team only plays standalone matches,
  // never a series fixture.
  const allowGuest = !seriesId;
  const allowOtherClub = !seriesId;
  const [clubQuery, setClubQuery] = useState("");
  const [clubResults, setClubResults] = useState([]);
  const [clubBusy, setClubBusy] = useState(false);
  const [clubSearched, setClubSearched] = useState(false);
  const [clubTeam, setClubTeam] = useState(null);
  const [form, setForm] = useState(() => {
    const start = { ...emptyMatch, opponentName: "", ...(defaults || {}), ...(initial || {}) };
    if (start.playersPerSide === undefined || start.playersPerSide === null || start.playersPerSide === "") {
      start.playersPerSide = 11;
    }
    // Most local clubs have one team: pick it, and default the opponent to a
    // team that is not on CricAll, so the owner only types a name.
    if (!initial && !start.teamA && ownTeams.length === 1) start.teamA = String(ownTeams[0]._id);
    if (!initial && !start.teamB && allowGuest && ownTeams.length === 1) start.teamB = NEW_OPPONENT;
    return start;
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const set = (key) => (event) => setForm((f) => ({ ...f, [key]: event.target.value }));
  const askingClub = !initial && form.teamB === OTHER_CLUB;

  const searchClubs = async () => {
    const query = clubQuery.trim();
    if (query.length < 2) {
      setErr("Type at least 2 letters of the team or club name");
      return;
    }
    setClubBusy(true);
    setErr("");
    try {
      const res = await searchOpponentTeams(orgId, query);
      setClubResults(Array.isArray(res?.items) ? res.items : []);
      setClubSearched(true);
    } catch (error) {
      setErr(error.message || "Could not search for teams");
    } finally {
      setClubBusy(false);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!initial && form.teamA === form.teamB) {
      setErr("Pick two different teams");
      return;
    }
    const guestName = (form.opponentName || "").trim();
    if (!initial && form.teamB === NEW_OPPONENT && guestName.length < 2) {
      setErr("Type the opponent team's name");
      return;
    }
    if (askingClub && !clubTeam) {
      setErr("Search for the other club's team and pick it");
      return;
    }
    const problem = oversProblem(form);
    if (problem) {
      setErr(problem);
      return;
    }
    setBusy(true);
    setErr("");
    try {
      if (initial) {
        const payload = {
          title: form.title?.trim() || undefined,
          venue: form.venue?.trim() || undefined,
          matchType: form.matchType,
          startAt: form.startAt || undefined,
          useAiCommentary: form.useAiCommentary === true,
          ...oversPayload(form, { clear: true }),
        };
        await updateOrgMatch(orgId, initial._id, Object.fromEntries(Object.entries(payload).filter(([, v]) => v !== undefined)));
        onDone();
      } else {
        const response = await createOrgMatch(orgId, {
          ...(form.teamB === NEW_OPPONENT
            ? { teams: [form.teamA], guestOpponent: { name: guestName } }
            : askingClub
              ? { teams: [form.teamA, String(clubTeam._id)] }
              : { teams: [form.teamA, form.teamB] }),
          matchType: form.matchType,
          useAiCommentary: form.useAiCommentary === true,
          ...oversPayload(form),
          ...(seriesId ? { series: seriesId } : {}),
          ...(form.venue.trim() ? { venue: form.venue.trim() } : {}),
          ...(form.startAt ? { startAt: new Date(form.startAt).toISOString() } : {}),
          // A request to another club is a standalone match, never filed under an event.
          ...(form.eventId && !askingClub ? { eventId: form.eventId } : {}),
        });
        // Callers that immediately open the XI picker need the created match.
        onDone(response?.match || null);
      }
    } catch (error) {
      setErr(error.message || "Could not save the fixture");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {err ? <Banner kind="error">{err}</Banner> : null}
      {initial ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Title">
            <Input value={form.title || initial.title || ""} onChange={set("title")} maxLength={200} />
          </Field>
          <Field label="Format">
            <NativeSelect value={form.matchType} onChange={set("matchType")}>
              {MATCH_TYPES.map((type) => (
                <option key={type} value={type}>
                  {MATCH_TYPE_LABELS[type] || type}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <OversFields form={form} set={set} />
          <Field label="Venue">
            <Input value={form.venue || ""} onChange={set("venue")} maxLength={200} />
          </Field>
          <Field label="Date">
            <Input type="date" value={form.startAt || ""} onChange={set("startAt")} />
          </Field>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Your team *">
            <NativeSelect value={form.teamA} onChange={set("teamA")} required aria-label="Your team">
              <option value="">— Select your team —</option>
              {ownTeams.map((team) => (
                <option key={team._id} value={team._id}>
                  {team.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Opponent *">
            <NativeSelect value={form.teamB} onChange={set("teamB")} required aria-label="Opponent">
              <option value="">— Select the opponent —</option>
              {allowOtherClub ? <option value={OTHER_CLUB}>+ Another club on CricAll (search)</option> : null}
              {allowGuest ? <option value={NEW_OPPONENT}>+ Team not on CricAll (type its name)</option> : null}
              {ownTeams
                .filter((team) => String(team._id) !== String(form.teamA))
                .map((team) => (
                  <option key={team._id} value={team._id}>
                    {team.name}
                  </option>
                ))}
              {allowGuest && pastOpponents.length ? (
                <optgroup label="Past opponents">
                  {pastOpponents.map((team) => (
                    <option key={team._id} value={team._id}>
                      {team.name}
                    </option>
                  ))}
                </optgroup>
              ) : null}
            </NativeSelect>
          </Field>
          {askingClub ? (
            <div className="space-y-3 md:col-span-2">
              <div className="flex flex-wrap items-end gap-2">
                <div className="min-w-0 flex-1">
                  <Field label="Find the other club's team *" hint="Search by team or club name.">
                    <Input
                      value={clubQuery}
                      onChange={(event) => setClubQuery(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          searchClubs();
                        }
                      }}
                      maxLength={60}
                      aria-label="Find the other club's team"
                      placeholder="e.g. Tigers"
                    />
                  </Field>
                </div>
                <Button type="button" variant="outline" onClick={searchClubs} disabled={clubBusy}>
                  {clubBusy ? "Searching…" : "Search"}
                </Button>
              </div>
              {clubResults.length ? (
                <ul className="space-y-2" aria-label="Other clubs' teams">
                  {clubResults.map((team) => {
                    const picked = String(clubTeam?._id || "") === String(team._id);
                    return (
                      <li key={team._id}>
                        <Button
                          variant="outline"
                          type="button"
                          aria-pressed={picked}
                          onClick={() => setClubTeam(team)}
                          className={`h-auto min-h-12 w-full flex-col items-start justify-center gap-0 whitespace-normal px-3 py-2 text-left ${
                            picked ? "border-link bg-link/10" : ""
                          }`}
                        >
                          <span className="block font-semibold text-foreground">{team.name}</span>
                          <span className="block text-sm font-normal text-muted-foreground">{team.club?.name}</span>
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              ) : clubSearched ? (
                <p className="text-sm text-muted-foreground">
                  No club team found. Check the name, or pick &ldquo;Team not on CricAll&rdquo; and type it.
                </p>
              ) : null}
              {clubTeam ? (
                <p className="text-sm text-muted-foreground">
                  {clubTeam.club?.name || "That club"} will get a match request. Until they accept, the match stays
                  private and cannot be set up or scored.
                </p>
              ) : null}
            </div>
          ) : null}
          {form.teamB === NEW_OPPONENT ? (
            <Field label="Opponent team name *" hint="A private guest team with 11 placeholder players is created. Add their real names when you pick the Playing XI.">
              <Input
                value={form.opponentName || ""}
                onChange={set("opponentName")}
                minLength={2}
                maxLength={60}
                required
                aria-label="Opponent team name"
                placeholder="e.g. Mohalla Kings"
              />
            </Field>
          ) : null}
          <Field label="Format">
            <NativeSelect value={form.matchType} onChange={set("matchType")}>
              {MATCH_TYPES.map((type) => (
                <option key={type} value={type}>
                  {MATCH_TYPE_LABELS[type] || type}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <OversFields form={form} set={set} />
          <Field label="Venue">
            <Input value={form.venue} onChange={set("venue")} maxLength={200} />
          </Field>
          <Field label="Date and time">
            <Input type="datetime-local" value={form.startAt} onChange={set("startAt")} />
          </Field>
          {askingClub ? null : (
            <Field label="Event" hint="Optional — puts the fixture inside one of your events.">
              <NativeSelect value={form.eventId} onChange={set("eventId")}>
                <option value="">— No event —</option>
                {events.map((event) => (
                  <option key={event._id} value={event._id}>
                    {event.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          )}
        </div>
      )}
      <label className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
        <input
          type="checkbox"
          checked={form.useAiCommentary === true}
          onChange={(event) => setForm((f) => ({ ...f, useAiCommentary: event.target.checked }))}
        />
        Enable AI commentary (default OFF; applies to everyone scoring this match)
      </label>
      <div className="flex gap-2">
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : initial ? "Save fixture" : "Create fixture"}
        </Button>
        <Button variant="outline" type="button" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export default function OrgMatches({ orgId, events = [], canManage = true, canScore = true, onChanged, initialCreating = false }) {
  const [matches, setMatches] = useState([]);
  const [teams, setTeams] = useState([]);
  // The create form picks defaults from the team list when it opens, so it
  // waits for the list ("Start a match" opens it before the list arrives).
  const [teamsLoaded, setTeamsLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [editing, setEditing] = useState(null);
  // T2.4: "Start a match" on the club home opens this tab with the form already open.
  const [creating, setCreating] = useState(Boolean(initialCreating && canManage));
  const [setupFor, setSetupFor] = useState(null);
  const [scorerFor, setScorerFor] = useState(null);
  const [notice, setNotice] = useState(null);
  const [err, setErr] = useState("");
  const [copiedOverlayId, setCopiedOverlayId] = useState("");

  const copyOverlayLink = useCallback(async (id) => {
    const url = `${window.location.origin}/overlay/${id}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const input = document.createElement("textarea");
        input.value = url;
        input.setAttribute("readonly", "");
        input.style.position = "absolute";
        input.style.left = "-9999px";
        document.body.appendChild(input);
        input.select();
        document.execCommand("copy");
        document.body.removeChild(input);
      }
      setCopiedOverlayId(String(id));
      window.setTimeout(() => setCopiedOverlayId((current) => (current === String(id) ? "" : current)), 2000);
    } catch {
      setErr("Could not copy overlay link.");
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setErr("");
    try {
      const res = await listOrgMatches(orgId);
      setMatches(Array.isArray(res?.items) ? res.items : []);
    } catch (error) {
      setErr(error.message || "Failed to load your fixtures");
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => {
    load();
    // The team list is needed for the create form, and it changes when a team
    // or a player is added, so it is re-read with the fixtures rather than
    // cached for the life of the tab.
    if (canManage) {
      listOrgTeamsManaged(orgId)
        .then((res) => setTeams(Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : []))
        .catch((error) => setErr(error.message || "Failed to load your teams"))
        .finally(() => setTeamsLoaded(true));
    } else {
      setTeams([]);
      setTeamsLoaded(true);
    }
  }, [orgId, load, canManage]);

  const refresh = () => {
    load();
    onChanged?.();
  };

  // The asked club answers a match request from another club (QA gap 2).
  const respond = async (match, decision) => {
    setBusyId(match._id);
    setErr("");
    try {
      await respondToMatchRequest(orgId, match._id, decision);
      setNotice({
        kind: "success",
        text: decision === "accept"
          ? "Match accepted. Set your Playing XI when you are ready."
          : `Match request declined. ${match.host?.name || "The other club"} will see your answer.`,
      });
      refresh();
    } catch (error) {
      setErr(error.message || "Could not answer the match request");
    } finally {
      setBusyId(null);
    }
  };

  const abandon = async (match) => {
    setBusyId(match._id);
    setErr("");
    try {
      await updateOrgMatch(orgId, match._id, { status: "abandoned" });
      setNotice({ kind: "success", text: `${match.title} called off.` });
      refresh();
    } catch (error) {
      setErr(error.message || "Could not call the fixture off");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="gap-0 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className={eyebrow}>Fixtures</p>
            <h2 className={sectionTitle}>Matches</h2>
            <p className="mt-1 text-sm font-semibold text-muted-foreground">
              {canManage
                ? "Schedule a match against another club or a team not on CricAll, then pick the Playing XI and score it."
                : "View your organization's fixtures and open a match to score it."}
            </p>
          </div>
          {canManage && ownTeamsOf(teams).length < 1 ? (
            <p className="max-w-xs text-sm font-semibold text-muted-foreground">
              Create your team under Teams first.
            </p>
          ) : canManage ? (
            <div className="flex items-center gap-2">
              <HelpButton topic="newMatch" />
              <Button type="button" onClick={() => setCreating((v) => !v)}>
                {creating ? "Close" : "+ New fixture"}
              </Button>
            </div>
          ) : null}
        </div>

        {creating && !teamsLoaded ? (
          <p className="mt-4 text-sm font-semibold text-muted-foreground">Loading your teams…</p>
        ) : null}
        {creating && teamsLoaded && ownTeamsOf(teams).length > 0 ? (
          <div className="mt-4">
            <MatchForm
              orgId={orgId}
              teams={teams}
              events={events}
              onDone={(created) => {
                setCreating(false);
                const askedClub = created?.request?.status === "pending" ? created.request.club?.name || "the other club" : "";
                setNotice({
                  kind: "success",
                  text: askedClub
                    ? `Match request sent to ${askedClub}. Once they accept, you can set up and score the match.`
                    : "Fixture created.",
                });
                refresh();
              }}
              onCancel={() => setCreating(false)}
            />
          </div>
        ) : null}
      </Card>

      {err ? <Banner kind="error">{err}</Banner> : null}
      {notice ? (
        <div className="space-y-2">
          <Banner kind={notice.kind}>{notice.text}</Banner>
          {notice.matchId && canScore && !matches.find((m) => m._id === notice.matchId)?.isAway ? (
            <Button asChild><Link
              to={`/organization/${orgId}/matches/${notice.matchId}/score/live`}
            >
              Start scoring
            </Link></Button>
          ) : null}
        </div>
      ) : null}

      {loading ? (
        <Card className="gap-0 sm:p-6">
          <p className="text-sm font-semibold text-muted-foreground">Loading fixtures…</p>
        </Card>
      ) : matches.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
          <p className="text-sm font-bold">No fixtures yet</p>
          <p className="mt-2 text-sm font-semibold text-muted-foreground">
            {!canManage ? (
              "No fixtures have been added to this organization yet."
            ) : ownTeamsOf(teams).length < 1 ? (
              <>
                You need a team before you can schedule a match.{" "}
                <Link to="/organization" className="font-bold text-link underline">
                  Add them under Teams
                </Link>
                .
              </>
            ) : (
              "Create one above, then open Setup to pick each Playing XI."
            )}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {matches.map((match) => {
            const [first, second] = match.teams || [];
            // An away fixture is another club's: this club may open it, set its
            // own team and, once the host has chosen them, score it.
            const away = Boolean(match.isAway);
            // A request to (or from) another club is set up and scored only
            // once that club has accepted it.
            const requestStatus = match.request?.status || "";
            const waiting = requestStatus === "pending";
            const declined = requestStatus === "declined";
            const unconfirmed = waiting || declined;
            const showScoring = canScore && !unconfirmed && (!away || match.assignedToMe);
            return (
              <div key={match._id} className={cardSubtle}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold capitalize">
                      {teamName(first)} v {teamName(second)}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-muted-foreground">
                      {matchTypeLabel(match)}
                      {match.venue ? ` · ${match.venue}` : ""}
                      {match.startAt ? ` · ${formatDate(match.startAt)}` : " · Date not set"}
                      {match.event ? ` · ${match.event.name}` : ""}
                    </p>
                    <p className="mt-1 text-sm font-bold capitalize text-muted-foreground">
                      {match.status.replace(/_/g, " ")}
                      {match.hasScore ? " · has a recorded score" : ""}
                    </p>
                    {away && !waiting ? (
                      <p className="mt-1 text-sm font-semibold text-muted-foreground">
                        Away{match.host?.name ? ` · hosted by ${match.host.name}` : ""}
                        {match.assignedToMe ? " · you are the scorer" : ""}
                      </p>
                    ) : null}
                    {away && waiting ? (
                      <p className="mt-1 text-sm font-semibold text-foreground">
                        Match request from {match.host?.name || "another club"}. Accept it to set your Playing XI.
                      </p>
                    ) : null}
                    {!away && waiting ? (
                      <p className="mt-1 text-sm font-semibold text-muted-foreground">
                        Waiting for {match.request?.club?.name || "the other club"} to accept
                      </p>
                    ) : null}
                    {!away && declined ? (
                      <p className="mt-1 text-sm font-semibold text-destructive">
                        {match.request?.club?.name || "The other club"} declined this match
                      </p>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {showScoring ? (
                      <Button asChild><Link
                        to={`/organization/${orgId}/matches/${match._id}/score/live`}
                      >
                        {match.status === "live" ? "Resume scoring" : "Start scoring"}
                      </Link></Button>
                    ) : null}
                    {canManage && away && waiting ? (
                      <>
                        <Button type="button" onClick={() => respond(match, "accept")} disabled={busyId === match._id}>
                          Accept
                        </Button>
                        <Button variant="outline" type="button" onClick={() => respond(match, "decline")} disabled={busyId === match._id}>
                          Decline
                        </Button>
                      </>
                    ) : null}
                    {unconfirmed ? null : (
                      <Button variant="outline"
                        type="button"
                        onClick={() => copyOverlayLink(match._id)}
                        title="Copy OBS browser source overlay link"
                      >
                        {copiedOverlayId === String(match._id) ? "OBS link copied" : "Copy OBS overlay link"}
                      </Button>
                    )}
                    {canManage && away && !unconfirmed && (match.ownTeamIds || []).length ? (
                      <Button variant="outline" type="button" onClick={() => setSetupFor(setupFor?._id === match._id ? null : match)}>
                        Set our XI
                      </Button>
                    ) : null}
                    {canManage && !away ? (
                      <>
                        {unconfirmed ? null : (
                          <>
                            <Button variant="outline"
                              type="button"
                              onClick={() => setScorerFor(scorerFor?._id === match._id ? null : match)}
                            >
                              Scorer
                            </Button>
                            <Button variant="outline" type="button" onClick={() => setSetupFor(setupFor?._id === match._id ? null : match)}>
                              Setup XI
                            </Button>
                          </>
                        )}
                        {declined ? null : (
                          <Button variant="outline" type="button" onClick={() => setEditing(editing?._id === match._id ? null : match)}>
                            Edit
                          </Button>
                        )}
                        {match.status !== "abandoned" ? (
                          <Button variant="outline"
                            type="button"
                            onClick={() => abandon(match)}
                            disabled={busyId === match._id}
                          >
                            Call off
                          </Button>
                        ) : null}
                        <RequestDeletionButton
                          orgId={orgId}
                          targetType="match"
                          targetId={match._id}
                          subject={`Delete match: ${teamName(first)} v ${teamName(second)}`}
                          label="Request match deletion"
                        />
                      </>
                    ) : null}
                    {!away ? (
                      <IssueReportButton
                        orgId={orgId}
                        targetType="match"
                        targetId={match._id}
                        initialSubject={`Issue with ${teamName(first)} v ${teamName(second)}`}
                      />
                    ) : null}
                  </div>
                </div>

                {editing?._id === match._id ? (
                  <div className="mt-4">
                    <MatchForm
                      orgId={orgId}
                      teams={teams}
                      events={events}
                      initial={{ ...match, title: match.title, venue: match.venue, matchType: match.matchType, startAt: toDateInput(match.startAt) }}
                      onDone={() => {
                        setEditing(null);
                        setNotice({ kind: "success", text: "Fixture updated." });
                        refresh();
                      }}
                      onCancel={() => setEditing(null)}
                    />
                  </div>
                ) : null}

                {setupFor?._id === match._id ? (
                  <MatchSetup
                    orgId={orgId}
                    match={match}
                    onClose={() => setSetupFor(null)}
                    onSaved={(message) => {
                      setSetupFor(null);
                      setNotice({ kind: "success", text: message, matchId: match._id });
                      refresh();
                    }}
                  />
                ) : null}

                {scorerFor?._id === match._id ? (
                  <ScorerAssignmentPanel
                    orgId={orgId}
                    match={match}
                    onClose={() => setScorerFor(null)}
                    onSaved={(message) => {
                      setScorerFor(null);
                      setNotice({ kind: "success", text: message });
                      refresh();
                    }}
                  />
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
