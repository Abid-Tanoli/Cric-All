import React, { useEffect, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { fetchMatches } from "../store/slices/matchesSlice";
import { fetchPlayers } from "../store/slices/playersSlice";
import { fetchTeams } from "../store/slices/teamSlice";
import { Link } from "react-router-dom";
import GlobalSearch from "../components/GlobalSearch";
import { Badge, Button } from "@shared/ui/shadcn";
import { EmptyState, PageHeader, SectionHeader, StatGrid, StatTile } from "@shared/ui/patterns";
import { Icon } from "@shared/ui/icons";

// The places an admin opens most, after the main action in the header.
const QUICK_LINKS = [
  { to: "/admin/live", icon: "radio", title: "Live scores", text: "Matches being scored now" },
  { to: "/admin/players", icon: "users", title: "Players", text: "Add or edit players" },
  { to: "/admin/teams", icon: "shield", title: "Teams", text: "Squads and team details" },
];

const LIVE = new Set(["live", "pending_tie_resolution"]);

function StatusBadge({ status }) {
  if (LIVE.has(status)) return <Badge variant="live">Live</Badge>;
  if (status === "completed") return <Badge variant="neutral">Completed</Badge>;
  const label = String(status || "upcoming").replace(/_/g, " ");
  return <Badge variant="outline">{label.charAt(0).toUpperCase() + label.slice(1)}</Badge>;
}

// Only innings that have started: a side yet to bat shows no "0/0".
const scoreLine = (innings = []) => {
  const started = innings.filter((inn) => inn && ((inn.runs || 0) > 0 || (inn.wickets || 0) > 0 || (inn.balls || inn.legalBalls || 0) > 0 || inn.overs > 0));
  return started.length ? started.map((inn) => `${inn.runs || 0}/${inn.wickets || 0}`).join(" · ") : "Not started";
};

export default function Dashboard() {
  const dispatch = useDispatch();
  const { matches } = useSelector((state) => state.matches);
  const { players } = useSelector((state) => state.players);
  const { teams } = useSelector((state) => state.teams);
  const { user } = useSelector((state) => state.auth);

  useEffect(() => {
    dispatch(fetchMatches());
    dispatch(fetchPlayers());
    dispatch(fetchTeams());
  }, [dispatch]);

  const stats = useMemo(
    () => ({
      total: matches.length,
      live: matches.filter((m) => LIVE.has(m.status)).length,
    }),
    [matches]
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Dashboard"
        description={`Welcome back, ${user?.name || "Admin"}. Here is what is happening today.`}
        action={
          <Button asChild>
            <Link to="/admin/events">Create match or tournament</Link>
          </Button>
        }
      />

      <GlobalSearch />

      <StatGrid label="Totals">
        <StatTile label="Matches" value={stats.total} />
        <StatTile label="Live now" value={stats.live} />
        <StatTile label="Teams" value={teams.length} />
        <StatTile label="Players" value={players.length} />
      </StatGrid>

      <section aria-labelledby="dashboard-quick-links" className="flex flex-col gap-3">
        <SectionHeader id="dashboard-quick-links" title="Quick links" />
        <div className="grid gap-3 sm:grid-cols-3">
          {QUICK_LINKS.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="flex min-h-16 items-center gap-3 rounded-xl border border-border bg-card p-4 text-card-foreground transition-colors hover:bg-accent"
            >
              <Icon name={item.icon} className="shrink-0 text-xl text-link" />
              <span className="min-w-0">
                <span className="block font-semibold text-foreground">{item.title}</span>
                <span className="block text-sm text-muted-foreground">{item.text}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="dashboard-recent" className="flex flex-col gap-3">
        <SectionHeader
          id="dashboard-recent"
          title="Recent matches"
          className="items-center"
          action={
            <Link to="/admin/events" className="inline-flex min-h-12 items-center font-semibold text-link hover:underline">
              View all
            </Link>
          }
        />
        {matches.length === 0 ? (
          <EmptyState icon="calendar" title="No matches yet" description="Matches you create show up here." />
        ) : (
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {matches.slice(0, 5).map((match) => (
              <li key={match._id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="font-semibold text-foreground">
                    {match.teams?.[0]?.name || "Team A"} vs {match.teams?.[1]?.name || "Team B"}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {match.startAt ? new Date(match.startAt).toLocaleDateString() : "Date to be set"}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <p className="font-display font-bold tabular-nums text-foreground">
                    {scoreLine(match.innings)}
                  </p>
                  <StatusBadge status={match.status} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
