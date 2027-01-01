// The batters who can come in next: the XI without those currently at the
// crease or out. A batter who retired hurt can come back. Shared by
// WicketDetailsForm (full pad) and BattersSheet (one-tap screen), so the rule
// lives in one place.
export function availableBatters({ battingXI = [], curInn, strikerId, nonStrikerId }) {
  return (battingXI || []).filter((player) => {
    const playerId = player?._id || player;
    const stats = curInn?.batting?.find(
      (row) => String(row.player?._id || row.player) === String(playerId),
    );
    const isCurrent = [String(strikerId), String(nonStrikerId)].includes(String(playerId));
    const isOut = stats?.isOut || stats?.isRetired;
    return !isCurrent && (!stats || stats.isRetiredHurt) && !isOut;
  });
}
