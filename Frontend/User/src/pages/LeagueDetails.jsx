import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../services/api";
import LoadingWithTimeout from "../components/LoadingWithTimeout";
import { Button } from "@shared/ui/shadcn";
import { DetailTabs, EmptyState, EntityAvatar, EntityCard, EntityHeader, ErrorState } from "@shared/ui/patterns";
import { countLabel } from "../utils/countLabel";

export default function LeagueDetails() {
  const { leagueId } = useParams();
  const [league, setLeague] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState("teams");

  useEffect(() => {
    fetchLeague();
  }, [leagueId]);

  const fetchLeague = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(`/categories/leagues/${leagueId}`);
      setLeague(res.data);
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Failed to load league");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="page-container py-6">
        <LoadingWithTimeout label="Loading league..." />
      </div>
    );
  }

  if (error || !league) {
    return (
      <div className="page-container py-6">
        {error ? (
          <ErrorState title="This league did not load" description={error} onRetry={fetchLeague} />
        ) : (
          <EmptyState
            icon="search"
            title="League not found"
            action={<Button asChild><Link to="/teams/leagues">See all leagues</Link></Button>}
          />
        )}
      </div>
    );
  }

  const tabs = [
    { value: "teams", label: "Teams" },
    { value: "players", label: "Players" },
    { value: "matches", label: "Matches" },
    { value: "media", label: "Blogs and media" },
  ];
  const players = (league.teams || [])
    .flatMap((team) => (team.players || []).map((player) => ({ ...player, teamName: team.name })))
    .slice(0, 24);

  return (
    <div className="page-container space-y-4 pb-8 pt-4 sm:pt-6">
      <EntityHeader
        name={league.name}
        logo={league.logo}
        meta={[league.format, league.status, countLabel(league.totalTeams, "team"), countLabel(league.totalPlayers, "player")].filter(Boolean)}
        description={league.description || "Professional cricket league"}
      />

      <DetailTabs label="League sections" tabs={tabs} value={activeTab} onValueChange={setActiveTab}>
        <div className="pt-4">
          {activeTab === "teams" ? (
            league.teams?.length ? (
              <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {league.teams.map((team) => (
                  <li key={team._id} className="flex">
                    <EntityCard
                      title={team.name}
                      logo={team.logo}
                      meta={[{ icon: "users", label: countLabel(team.players?.length, "player") }]}
                      className="w-full"
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon="shield" title="No teams in this league yet" />
            )
          ) : null}

          {activeTab === "players" ? (
            players.length ? (
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {players.map((player, index) => (
                  <li key={player._id || index} className="flex items-center gap-3 rounded-xl border border-border bg-card p-4">
                    <EntityAvatar src={player.imageUrl} name={player.name} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-foreground">{player.name}</p>
                      <p className="truncate text-sm text-muted-foreground">
                        {[player.role, player.teamName].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon="users" title="No players in this league yet" />
            )
          ) : null}

          {activeTab === "matches" ? (
            league.matches?.length ? (
              <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
                {league.matches.slice(0, 10).map((match, index) => (
                  <li key={match._id || index}>
                    <Link
                      to={`/match/${match._id}`}
                      className="flex min-h-12 items-center justify-between gap-3 px-4 py-3 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                    >
                      <span className="font-semibold text-foreground">Match {index + 1}</span>
                      <span className="text-sm capitalize text-muted-foreground">{match.status}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon="calendar" title="No matches yet" />
            )
          ) : null}

          {activeTab === "media" ? (
            league.blogs?.length ? (
              <ul className="space-y-4">
                {league.blogs.map((blog, index) => (
                  <li key={blog._id || index} className="rounded-xl border border-border bg-card p-4 sm:p-5">
                    <h2 className="font-display text-title-card font-semibold text-foreground">{blog.title}</h2>
                    <p className="mt-1 text-muted-foreground">{blog.description || `${blog.content?.substring(0, 150) || ""}...`}</p>
                    {blog.tags?.length ? <p className="mt-2 text-sm text-muted-foreground">{blog.tags.join(" · ")}</p> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon="news" title="No blogs or media yet" />
            )
          ) : null}
        </div>
      </DetailTabs>
    </div>
  );
}
