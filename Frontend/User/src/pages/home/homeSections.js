// Home's three match lists, split from one /matches answer (tested in SimpleHome.test.jsx).

const LIVE = new Set(["live", "in_progress", "toss_done", "innings-break", "innings_break"]);
const NEXT = new Set(["upcoming", "scheduled", "pending"]);

const time = (value, fallback) => {
  const t = new Date(value || "").getTime();
  return Number.isNaN(t) ? fallback : t;
};

/** Live matches, the next ones by start time, and the latest results. */
export function homeSections(matches = []) {
  return {
    live: matches.filter((m) => LIVE.has(m.status)),
    next: matches.filter((m) => NEXT.has(m.status)).sort((a, b) => time(a.startAt, 8.64e15) - time(b.startAt, 8.64e15)),
    results: matches.filter((m) => m.status === "completed").sort((a, b) => time(b.startAt, 0) - time(a.startAt, 0)),
  };
}
