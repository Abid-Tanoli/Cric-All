// Grouping and date helpers for the phone Matches page (T8.7, SimpleMatches.jsx).

export const UPCOMING = new Set(["upcoming", "scheduled", "pending", "postponed"]);

/** The group a match belongs to: its tournament, else its series name, else "Other matches". */
export function tournamentOf(match) {
  const t = match?.tournament;
  if (t && typeof t === "object" && (t._id || t.name)) {
    return { key: String(t._id || t.name), name: t.name || t.shortName || "Tournament", to: t._id || t.slug ? `/series/${t.slug || t._id}` : null };
  }
  if (typeof t === "string" && t) return { key: t, name: match.series || "Tournament", to: `/series/${t}` };
  if (match?.series) return { key: `series:${match.series}`, name: match.series, to: null };
  return { key: "", name: "Other matches", to: null };
}

/** Groups in the order their first match appears, so a live match pulls its tournament up. */
export function groupByTournament(matches = []) {
  const groups = new Map();
  for (const match of matches) {
    const tournament = tournamentOf(match);
    if (!groups.has(tournament.key)) groups.set(tournament.key, { ...tournament, matches: [] });
    groups.get(tournament.key).matches.push(match);
  }
  return [...groups.values()];
}

function dayText(date, now) {
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((day - today) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  return date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

/** "Today", "Sat 29 Nov"; a match still to start also gets its time. */
export function whenText(match, now = new Date()) {
  if (!match?.startAt) return "";
  const date = new Date(match.startAt);
  if (Number.isNaN(date.getTime())) return "";
  const day = dayText(date, now);
  if (!UPCOMING.has(match.status)) return day;
  return `${day}, ${date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
}
