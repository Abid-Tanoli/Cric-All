import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../services/api";
import { Icon } from "@shared/ui/icons";

export default function IncubationTeams() {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchGroups();
  }, []);

  const fetchGroups = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get("/categories/incubation");
      setGroups(res.data);
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Failed to load incubation teams");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground font-sans">
      {/* Hero */}
      <div className="bg-night text-night-foreground py-12 relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 relative">
          <div className="flex items-center gap-4 mb-2">
            <Link to="/teams" className="text-night-muted hover:text-night-foreground text-sm font-bold">← Back to categories</Link>
          </div>
          <h1 className="text-4xl font-black capitalize tracking-tighter italic"><Icon name="rocket" /> Incubation Teams</h1>
          <p className="text-night-muted font-bold text-sm mt-2">Internal training and development teams</p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-12">
        {loading ? (
          <div className="flex justify-center py-20">
            <div className="w-12 h-12 border-4 border-link border-t-transparent rounded-full animate-spin" />
          </div>
        ) : error ? (
          <div className="text-center py-20">
            <div className="text-5xl mb-4"><Icon name="warning" /></div>
            <p className="text-lg font-black text-destructive mb-2">Failed to load incubation teams</p>
            <p className="text-muted-foreground text-sm mb-4">{error}</p>
            <button onClick={fetchGroups} className="px-6 py-3 bg-link text-link-foreground rounded-xl font-black text-sm capitalize hover:bg-link/90 transition-all">
              Try Again
            </button>
          </div>
        ) : groups.length === 0 ? (
          <div className="text-center py-20 bg-card rounded-2xl border border-border">
            <div className="text-6xl mb-4"><Icon name="rocket" /></div>
            <h3 className="text-xl font-black text-foreground dark:text-white tracking-tighter">No Incubation Groups</h3>
            <p className="text-muted-foreground text-sm mt-2">Internal training teams will appear here once added</p>
          </div>
        ) : (
          <div className="space-y-8">
            {groups.map((group) => (
              <div key={group._id} className="bg-card rounded-2xl shadow-lg border border-link/30 overflow-hidden">
                {/* Group Header */}
                <div className="bg-muted p-6 border-b border-link/30 ">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 bg-link rounded-xl flex items-center justify-center text-link-foreground text-2xl">
                      {group.logo ? (
                        <img src={group.logo} alt={group.name} className="w-full h-full object-contain" />
                      ) : (
                        <Icon name="rocket" />
                      )}
                    </div>
                    <div>
                      <h2 className="text-2xl font-black text-link capitalize tracking-tighter">{group.name}</h2>
                      {group.parentOrganization && (
                        <p className="text-sm text-link">{group.parentOrganization}</p>
                      )}
                      <div className="flex gap-2 mt-2">
                        <span className="text-sm font-black text-link bg-link/10 px-3 py-0.5 rounded-full">Incubation Team</span>
                        <span className="text-sm font-black text-link bg-link/20 px-3 py-0.5 rounded-full">Internal / Training</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Teams Grid */}
                <div className="p-6">
                  <h3 className="font-bold text-sm text-muted-foreground mb-4 capitalize">Teams ({group.teams?.length || 0})</h3>
                  
                  {group.teams?.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {group.teams.map((team) => (
                        <div key={team._id} className="group bg-link/10 rounded-xl border-2 border-link/30 hover:border-link transition-all p-4">
                          <div className="flex items-center gap-3 mb-3">
                            <div className="w-12 h-12 bg-card rounded-lg flex items-center justify-center p-2 group-hover:scale-110 transition-transform">
                              {team.logo ? (
                                <img src={team.logo} alt={team.name} className="w-full h-full object-contain" />
                              ) : (
                                <div className="w-full h-full bg-link rounded-lg flex items-center justify-center font-black text-link-foreground text-sm">
                                  {team.shortName || team.name?.substring(0, 2).toUpperCase()}
                                </div>
                              )}
                            </div>
                            <div>
                              <h4 className="font-black text-sm text-link">{team.name}</h4>
                              <p className="text-sm text-link">{team.players?.length || 0} players</p>
                            </div>
                          </div>

                          {/* Player Avatars */}
                          <div className="flex -space-x-1 mb-3 overflow-hidden">
                            {team.players?.slice(0, 5).map((p, i) => (
                              <div key={i} className="w-7 h-7 rounded-full border border-card bg-link/10 flex items-center justify-center text-sm font-black text-link">
                                {p.name?.charAt(0)}
                              </div>
                            ))}
                          </div>

                          <Link to={`/players?team=${team._id}`} className="block py-2 bg-link/10 group-hover:bg-link group-hover:text-link-foreground text-link text-center rounded-lg font-black text-sm capitalize transition-all">
                            View Squad →
                          </Link>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-12 text-muted-foreground">
                      <p className="font-black text-sm">No teams in this incubation group yet</p>
                    </div>
                  )}
                </div>

                {/* Group Description */}
                {group.description && (
                  <div className="px-6 pb-6">
                    <div className="bg-link/10 rounded-xl p-4 border border-link/30 ">
                      <p className="text-sm text-link">{group.description}</p>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
