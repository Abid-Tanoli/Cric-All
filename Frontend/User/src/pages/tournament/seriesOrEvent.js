// ---------------------------------------------------------------------------
// Series and Events in the tournament hub
// ---------------------------------------------------------------------------
//
// `/series/:id` is also the public link of an Event (made by an organization, a
// handler or an admin) and of an older Series record. Their data comes from the
// `/series/:id` API, which answers for both by id or by slug. These helpers put
// it in the shape the hub's tabs read, so every competition gets one page.

/** The API said there is no such record, as opposed to failing to answer. */
export const isMissing = (error) => [400, 404].includes(error?.response?.status);

const LIVE = ["live", "innings-break", "innings_break", "toss_done"];

const inningsTotal = (matches, field) =>
  matches.reduce(
    (sum, match) => sum + (match?.innings || []).reduce((n, innings) => n + (Number(innings?.[field]) || 0), 0),
    0,
  );

/** The series stats payload, with the field names the Stats tab and the sidebar read. */
export function toHubStats(stats, matches = []) {
  if (!stats || typeof stats !== "object") return { empty: true };
  const topRunScorers = stats.topRunScorers || [];
  const topWicketTakers = (stats.topWicketTakers || []).map((row) => ({
    ...row,
    oversText: row.overs,
    bestFigures: row.wickets > 0 ? row.best : "-",
  }));
  const topFielders = (stats.topFielders || []).map((row) => ({
    ...row,
    total: (row.catches || 0) + (row.stumpings || 0) + (row.runOuts || 0),
  }));
  return {
    ...stats,
    topRunScorers,
    topWicketTakers,
    topFielders,
    totalRuns: inningsTotal(matches, "runs"),
    totalWickets: inningsTotal(matches, "wickets"),
    // The impact ranking is worked out for tournaments only.
    playerOfTournament: null,
    empty: topRunScorers.length === 0 && topWicketTakers.length === 0,
  };
}

/** Points rows, best side first. An event keeps its form under `seriesForm`. */
export function toHubStandings(pointsTable) {
  return (Array.isArray(pointsTable) ? pointsTable : [])
    .filter((row) => row?.team)
    .map((row) => ({ ...row, form: row.form || row.seriesForm || [] }))
    .sort((a, b) => (b.points || 0) - (a.points || 0) || (b.netRunRate || 0) - (a.netRunRate || 0));
}

/**
 * Loads a Series or an Event as hub state.
 *
 * @param {(url: string) => Promise<any>} get  resolves with the response body
 * @param {string} seriesId                    an id or a slug
 * @throws the API error; `isMissing(error)` when neither record exists
 */
export async function loadSeriesOrEvent(get, seriesId) {
  const entity = await get(`/series/${seriesId}`);
  const [matchesResult, statsResult, squadsResult] = await Promise.allSettled([
    get(`/series/${seriesId}/matches`),
    get(`/series/${seriesId}/stats`),
    get(`/series/${seriesId}/squads`),
  ]);

  const grouped = matchesResult.status === "fulfilled" ? matchesResult.value : null;
  const matches = grouped
    ? [...(grouped.live || []), ...(grouped.completed || []), ...(grouped.upcoming || [])]
    : (entity.matches || []).filter((match) => match && typeof match === "object");
  const squads = squadsResult.status === "fulfilled" ? squadsResult.value?.teams || [] : [];

  return {
    id: entity._id,
    tournament: {
      ...entity,
      type: entity.eventType || null,
      format: entity.format || entity.matchType || null,
      status: matches.some((match) => LIVE.includes(match.status)) ? "live" : entity.status,
    },
    content: entity.description ? { overview: { shortDescription: entity.description } } : null,
    counts: { matches: matches.length, photos: 0, videos: 0, articles: 0 },
    matches,
    standings: toHubStandings(entity.pointsTable),
    stats: toHubStats(statsResult.status === "fulfilled" ? statsResult.value : null, matches),
    squads: squads.filter((squad) => squad.players?.length),
    teams: Array.isArray(entity.teams) ? entity.teams : [],
  };
}
