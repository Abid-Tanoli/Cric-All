// Only the batting side's players bat. Status check, 24 Dec 2026: after an
// innings break the server took a ball from the fielding side's batters.
//
// A batter is refused only when the saved line-ups (XI or squad) prove the
// mistake: listed for the other team and not for the batting team. Club matches
// are often scored with a player nobody listed first, or with no saved line-up
// at all; those still score.

const idOf = (value) => String(value?._id || value || "");

const isListed = (match, teamId, wantBattingTeam, playerId) =>
  [...(match?.playingXI || []), ...(match?.squad15 || [])].some(
    (entry) =>
      (idOf(entry?.team) === teamId) === wantBattingTeam &&
      (entry?.players || []).some((player) => idOf(player) === playerId)
  );

/**
 * Returns null when every given player may bat in `innings`, or
 * `{ code, message }` when one of them plays for the other team. Empty ids are
 * skipped: a place at the crease can be open.
 */
export function wrongTeamBatterProblem(match, innings, playerIds) {
  const teamId = idOf(innings?.team);
  if (!teamId) return null;

  const wrong = (playerIds || [])
    .map(idOf)
    .filter(Boolean)
    .some(
      (playerId) =>
        isListed(match, teamId, false, playerId) &&
        !isListed(match, teamId, true, playerId)
    );
  if (!wrong) return null;

  const team = (match?.teams || []).find((entry) => idOf(entry) === teamId);
  const name = team?.name || innings?.team?.name;
  return {
    code: "BATTER_NOT_IN_BATTING_TEAM",
    message: name
      ? `A batter is not in the batting team. Choose the batters of ${name}.`
      : "A batter is not in the batting team. Choose the batters from the batting team.",
  };
}
