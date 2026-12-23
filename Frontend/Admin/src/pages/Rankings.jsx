import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { Icon } from "@shared/ui/icons";

const TABS = [
  { key: 'overall', label: 'Overall', endpoint: '/rankings-v2/overall' },
  { key: 'batting', label: 'Top Batsmen', endpoint: '/players/rankings/batting' },
  { key: 'bowling', label: 'Top Bowlers', endpoint: '/players/rankings/bowling' },
  { key: 'allrounder', label: 'All-Rounders', endpoint: '/players/rankings/all-rounder' },
];

export default function Rankings() {
  const [activeTab, setActiveTab] = useState('overall');
  const [rankings, setRankings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchRankings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const tab = TABS.find(t => t.key === activeTab);
      const res = await api.get(tab.endpoint);
      setRankings(Array.isArray(res.data) ? res.data : []);
    } catch (e) {
      setError('Failed to fetch rankings');
      console.error(e);
    }
    setLoading(false);
  }, [activeTab]);

  useEffect(() => {
    fetchRankings();
  }, [fetchRankings]);

  const getRankBadge = (rank) => {
    // Gold, silver and bronze medals; the number is in the label for screen readers.
    if (rank <= 3) {
      const tone = rank === 1 ? 'text-warning' : rank === 2 ? 'text-muted-foreground' : 'text-warning';
      return <Icon name="medal" label={`Rank ${rank}`} className={tone} />;
    }
    return `#${rank}`;
  };

  return (
    <div className="min-w-0">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-4xl lg:text-5xl font-bold text-foreground">Rankings</h1>
          <p className="text-muted-foreground font-bold text-sm mt-1">Team & Player Leaderboards</p>
        </div>
        <button
          onClick={fetchRankings}
          className="font-semibold text-sm rounded-lg px-6 py-3 inline-flex items-center justify-center gap-2 min-h-12 bg-primary text-primary-foreground hover:bg-primary/90"
        >
          ↻ Refresh
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 mb-6">
        {TABS.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-6 py-3 rounded-xl font-bold text-sm capitalize transition-all ${
              activeTab === tab.key
                ? 'bg-link text-link-foreground'
                : 'bg-card text-muted-foreground hover:bg-accent border border-border'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex justify-center py-20">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-foreground" />
        </div>
      ) : error ? (
        <div className="text-center py-20">
          <p className="text-destructive font-bold">{error}</p>
        </div>
      ) : rankings.length === 0 ? (
        <div className="text-center py-20">
          <p className="text-muted-foreground font-bold text-lg">No rankings data available</p>
          <p className="text-muted-foreground text-sm mt-2">Complete matches to generate rankings.</p>
        </div>
      ) : (
            <div className="bg-card rounded-xl border border-border overflow-hidden overflow-x-auto no-scrollbar">
                  {/* Header Row */}
                  <div className="px-3 sm:px-6 py-3 sm:py-4 min-w-[500px] sm:min-w-0 bg-card text-card-foreground border-b border-border">
                    <div className="grid grid-cols-12 gap-1 sm:gap-4 text-foreground text-sm sm:text-sm font-bold capitalize">
                      <span className="col-span-2 sm:col-span-1">Rank</span>
                      <span className="col-span-5 sm:col-span-4">Name</span>
                      {activeTab === 'overall' && (
                        <>
                          <span className="col-span-1 text-center hidden sm:block">P</span>
                          <span className="col-span-1 text-center hidden sm:block">W</span>
                          <span className="col-span-1 text-center hidden sm:block">L</span>
                          <span className="col-span-2 sm:col-span-1 text-center">Pts</span>
                          <span className="col-span-1 text-center hidden sm:block">NRR</span>
                          <span className="col-span-2 text-center hidden sm:block">Form</span>
                        </>
                      )}
                      {(activeTab === 'batting' || activeTab === 'bowling' || activeTab === 'allrounder') && (
                        <>
                          <span className="col-span-2 text-center hidden sm:block">Team</span>
                          <span className="col-span-2 sm:col-span-1 text-center">{activeTab === 'batting' ? 'Runs' : activeTab === 'bowling' ? 'Wkts' : 'Pts'}</span>
                          <span className="col-span-1 text-center hidden sm:block">Mat</span>
                          <span className="col-span-2 text-center hidden sm:block">Rating</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Data Rows */}
                  <div className="min-w-[500px] sm:min-w-0 divide-y divide-border">
                    {rankings.map((item, idx) => {
                      const rank = item.overallRank || item.rank || item.categoryRank || idx + 1;
                      const isTeam = activeTab === 'overall';
                      return (
                        <div
                          key={item._id || idx}
                          className="grid grid-cols-12 gap-1 sm:gap-4 px-3 sm:px-6 py-3 sm:py-4 hover:bg-accent transition-colors items-center"
                        >
                        <div className="col-span-2 sm:col-span-1">
                          <span className="text-base sm:text-xl font-bold text-muted-foreground">{getRankBadge(rank)}</span>
                        </div>
                        <div className="col-span-5 sm:col-span-4 flex items-center gap-2 sm:gap-3 min-w-0">
                          {isTeam && item.team?.logo && (
                            <img src={item.team.logo} alt="" className="w-6 h-6 sm:w-8 sm:h-8 rounded-lg object-cover shrink-0" />
                          )}
                          <div className="min-w-0">
                            <Link
                              to={isTeam ? `/admin/teams/${item.team?._id}` : `/admin/players/${item._id}`}
                              className="font-bold text-sm sm:text-sm text-foreground hover:underline truncate block"
                            >
                              {isTeam ? item.team?.name : item.name}
                            </Link>
                            {isTeam && item.team?.branchName && (
                              <p className="text-sm sm:text-sm text-muted-foreground truncate">{item.team.branchName}</p>
                            )}
                          </div>
                        </div>

                        {isTeam && (
                          <>
                            <span className="col-span-1 text-center font-bold text-sm sm:text-sm hidden sm:block">{item.matchesPlayed || 0}</span>
                            <span className="col-span-1 text-center font-bold text-success text-sm sm:text-sm hidden sm:block">{item.matchesWon || 0}</span>
                            <span className="col-span-1 text-center font-bold text-destructive text-sm sm:text-sm hidden sm:block">{item.matchesLost || 0}</span>
                            <span className="col-span-2 sm:col-span-1 text-center font-bold text-warning text-sm sm:text-sm">{item.points || 0}</span>
                            <span className="col-span-1 text-center font-bold text-link text-sm sm:text-sm hidden sm:block">{item.netRunRate?.toFixed(2) || '0.00'}</span>
                            <div className="col-span-2 text-center flex gap-1 justify-center hidden sm:flex">
                              {(item.form || '').split('').map((ch, i) => (
                                <span
                                  key={i}
                                  className={`w-5 h-5 rounded-full text-sm font-bold flex items-center justify-center ${
                                    ch === 'W' ? 'bg-success/5 text-success' :
                                    ch === 'L' ? 'bg-destructive/10 text-destructive' :
                                    ch === 'D' ? 'bg-link/10 text-link' :
                                    'bg-muted text-muted-foreground'
                                  }`}
                                >
                                  {ch}
                                </span>
                              ))}
                            </div>
                          </>
                        )}

                        {(activeTab === 'batting' || activeTab === 'bowling' || activeTab === 'allrounder') && (
                          <>
                            <div className="col-span-2 text-center hidden sm:block">
                              <span className="text-sm sm:text-sm font-bold text-muted-foreground">{item.team?.name || '-'}</span>
                            </div>
                            <span className="col-span-3 sm:col-span-1 text-center font-bold text-foreground text-sm sm:text-sm">
                              {activeTab === 'batting' ? item.runs || 0 :
                               activeTab === 'bowling' ? item.wickets || 0 :
                               item.rankingPoints?.toFixed(0) || 0}
                            </span>
                            <span className="col-span-1 text-center text-muted-foreground text-sm sm:text-sm hidden sm:block">{item.matches || item.stats?.matches || 0}</span>
                            <span className="col-span-2 text-center font-bold text-link text-sm sm:text-sm hidden sm:block">
                              {item.rating?.toFixed(2) || item.rankingPoints?.toFixed(1) || '-'}
                            </span>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
                </div>
      )}
    </div>
  );
}
