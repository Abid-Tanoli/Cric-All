// How many players a side has in this match (2-11), and the wickets that end
// its innings. A match saved before `playersPerSide` existed is eleven a side.
export function playersPerSide(match) {
  const size = Number(match?.playersPerSide);
  return Number.isInteger(size) && size >= 2 && size <= 11 ? size : 11;
}

export function allOutWickets(match) {
  const wickets = playersPerSide(match) - 1;
  return match?.matchType === "Super Over" ? Math.min(2, wickets) : wickets;
}
