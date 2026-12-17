// The stand the batters at the crease are building, or null when there is none.
//
// The scoring engine closes a stand on the wicket ball (it sets endedAt) and
// opens the next pair's stand on the first ball they face (#161, 16 Dec 2026).
// So between a wicket and the next delivery the last stand is the one that has
// just ended, and no stand is in progress: show 0 (0b), not the out batter's
// stand. Stands saved before endedAt was kept have none and read as open.
export function currentPartnershipOf(innings) {
  const stands = innings?.partnerships || [];
  const last = stands[stands.length - 1];
  if (!last || last.endedAt) return null;
  return last;
}
