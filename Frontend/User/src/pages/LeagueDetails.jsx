import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../services/api";
import { Icon } from "@shared/ui/icons";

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
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-success border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="text-5xl mb-4"><Icon name="warning" /></div>
          <h2 className="text-2xl font-black text-foreground dark:text-white mb-2">Failed to Load League</h2>
          <p className="text-muted-foreground text-sm mb-4">{error}</p>
          <div className="flex gap-3 justify-center">
            <button onClick={fetchLeague} className="px-6 py-3 bg-success text-success-foreground rounded-xl font-black text-sm capitalize hover:bg-success/90 transition-all">
              Try Again
            </button>
            <Link to="/teams/leagues" className="px-6 py-3 bg-card border border-border rounded-xl font-black text-sm capitalize hover:bg-border transition-all">
              ← Back to Leagues
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!league) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-black text-foreground dark:text-white">League Not Found</h2>
          <Link to="/teams/leagues" className="mt-4 inline-block text-success hover:underline">← Back to Leagues</Link>
        </div>
      </div>
    );
  }

  const tabs = [
    { key: "teams", label: "Teams", count: league.totalTeams },
    { key: "players", label: "Players", count: league.totalPlayers },
    { key: "matches", label: "Matches", count: league.totalMatches },
    { key: "media", label: "Blogs & Media", count: league.blogs?.length || 0 }
  ];

  return (
    <div className="min-h-screen bg-background text-foreground font-sans">

      {/* Hero */}
      <div className="bg-night text-night-foreground py-12">
        <div className="max-w-7xl mx-auto px-4">
          <Link to="/teams/leagues" className="text-night-muted hover:text-night-foreground text-sm font-bold mb-4 inline-block">← Back to leagues</Link>
          <div className="flex items-center gap-6">
            <div className="w-24 h-24 bg-white/20 rounded-2xl flex items-center justify-center p-3">
              {league.logo ? (
                <img src={league.logo} alt={league.name} className="w-full h-full object-contain" />
              ) : (
                <div className="w-full h-full bg-white/30 rounded-xl flex items-center justify-center font-black text-2xl">
                  {league.shortName || league.name?.substring(0, 2).toUpperCase()}
                </div>
              )}
            </div>
            <div>
              <h1 className="text-4xl font-black capitalize tracking-tighter italic">{league.name}</h1>
              <p className="text-night-muted text-sm mt-1">{league.description || "Professional cricket league"}</p>
              <div className="flex gap-4 mt-3">
                <span className="text-sm font-bold bg-white/20 px-3 py-1 rounded-full">{league.format}</span>
                <span className="text-sm font-bold bg-white/20 px-3 py-1 rounded-full">{league.status}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-card border-b border-border sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex overflow-x-auto">
            {tabs.map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`px-6 py-4 text-sm font-semibold whitespace-nowrap ${
                  activeTab === tab.key
                    ? "border-b-2 border-success text-success"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 py-8">
        {activeTab === "teams" && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {league.teams?.map(team => (
              <div key={team._id} className="bg-card rounded-xl border border-border p-6">
                <div className="flex items-center gap-4 mb-4">
                  <div className="w-14 h-14 bg-background rounded-lg flex items-center justify-center p-2">
                    {team.logo ? (
                      <img src={team.logo} alt={team.name} className="w-full h-full object-contain" />
                    ) : (
                      <div className="w-full h-full bg-success rounded-lg flex items-center justify-center font-black text-success-foreground">
                        {team.shortName || team.name?.substring(0, 2).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <div>
                    <h3 className="font-black text-foreground dark:text-white">{team.name}</h3>
                    <p className="text-sm text-muted-foreground">{team.players?.length || 0} players</p>
                  </div>
                </div>
                <div className="flex -space-x-2 overflow-hidden">
                  {team.players?.slice(0, 6).map((p, i) => (
                    <div key={i} className="w-8 h-8 rounded-full border-2 border-card bg-background flex items-center justify-center text-sm font-black text-muted-foreground">
                      {p.name?.charAt(0)}
                    </div>
                  ))}
                </div>
              </div>
            ))}
            {(!league.teams || league.teams.length === 0) && (
              <div className="col-span-full text-center py-12 text-muted-foreground">No teams in this league yet</div>
            )}
          </div>
        )}

        {activeTab === "players" && (
          <div className="bg-card rounded-xl border border-border p-6">
            <h3 className="font-black text-lg mb-4">All Players ({league.totalPlayers})</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {league.teams?.flatMap(team => 
                team.players?.map(player => ({
                  ...player,
                  teamName: team.name
                })) || []
              ).slice(0, 24).map((player, idx) => (
                <div key={idx} className="text-center p-3 bg-background rounded-lg">
                  <div className="w-12 h-12 bg-success rounded-full flex items-center justify-center font-black text-success-foreground mx-auto mb-2">
                    {player.name?.charAt(0)}
                  </div>
                  <p className="text-sm font-bold truncate">{player.name}</p>
                  <p className="text-sm text-muted-foreground">{player.role}</p>
                  <p className="text-sm text-muted-foreground truncate">{player.teamName}</p>
                </div>
              ))}
            </div>
            {(!league.totalPlayers || league.totalPlayers === 0) && (
              <div className="text-center py-12 text-muted-foreground">No players in this league yet</div>
            )}
          </div>
        )}

        {activeTab === "matches" && (
          <div className="bg-card rounded-xl border border-border p-6">
            <h3 className="font-black text-lg mb-4">Matches ({league.totalMatches})</h3>
            {league.matches?.length > 0 ? (
              <div className="space-y-3">
                {league.matches.slice(0, 10).map((match, idx) => (
                  <div key={idx} className="flex justify-between items-center p-4 bg-background rounded-lg">
                    <div>
                      <p className="font-bold text-sm">Match {idx + 1}</p>
                      <p className="text-sm text-muted-foreground">{match.status}</p>
                    </div>
                    <Link to={`/match/${match._id}`} className="text-success hover:underline text-sm font-bold">View →</Link>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12 text-muted-foreground">No matches scheduled yet</div>
            )}
          </div>
        )}

        {activeTab === "media" && (
          <div className="space-y-6">
            {league.blogs?.length > 0 ? (
              league.blogs.map((blog, idx) => (
                <div key={idx} className="bg-card rounded-xl border border-border p-6">
                  <h4 className="font-black text-lg mb-2">{blog.title}</h4>
                  <p className="text-sm text-muted-foreground">{blog.description || blog.content?.substring(0, 150)}...</p>
                  <div className="flex gap-2 mt-3">
                    {blog.tags?.map((tag, tIdx) => (
                      <span key={tIdx} className="text-sm font-bold bg-success/5 text-success px-2 py-1 rounded-full capitalize">{tag}</span>
                    ))}
                  </div>
                </div>
              ))
            ) : (
              <div className="bg-card rounded-xl border border-border p-12 text-center">
                <p className="text-muted-foreground">No blogs or media content yet</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
