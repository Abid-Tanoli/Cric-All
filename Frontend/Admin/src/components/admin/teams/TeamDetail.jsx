import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../../../services/api';
import BattingPositionBadge from '@shared/components/BattingPositionBadge';
import { Icon } from "@shared/ui/icons";

export default function TeamDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('players');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [freeAgents, setFreeAgents] = useState([]);
  const [assignPlayerId, setAssignPlayerId] = useState('');

  useEffect(() => {
    fetchTeam();
    fetchFreeAgents();
  }, [id]);

  const fetchTeam = async () => {
    try {
      const res = await api.get(`/teams/${id}`);
      setProfile(res.data.data || res.data);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  const fetchFreeAgents = async () => {
    try {
      const res = await api.get('/players/free-agents');
      setFreeAgents(Array.isArray(res.data) ? res.data : []);
    } catch (e) { console.error(e); }
  };

  const handleDelete = async () => {
    try {
      await api.delete(`/teams/${id}`);
      navigate('/admin/teams');
    } catch (e) { console.error(e); }
  };

  const assignPlayer = async () => {
    if (!assignPlayerId) return;
    try {
      await api.post(`/teams/${id}/players`, { playerIds: [assignPlayerId] });
      setAssignPlayerId('');
      fetchTeam();
      fetchFreeAgents();
    } catch (e) { console.error(e); }
  };

  const removePlayer = async (playerId) => {
    try {
      await api.delete(`/teams/${id}/players`, { data: { playerIds: [playerId] } });
      fetchTeam();
      fetchFreeAgents();
    } catch (e) { console.error(e); }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-foreground" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="text-center py-20">
        <p className="text-destructive font-bold text-xl">Team not found</p>
        <button onClick={() => navigate('/admin/teams')} className="mt-4 bg-night text-night-foreground px-6 py-3 rounded-xl font-black text-sm capitalize">
          Go Back
        </button>
      </div>
    );
  }

  const { team, ranking, recentMatches, branches, playerRankings } = profile;
  const players = team.players || [];
  const getRoleBadge = (role) => {
    const colors = {
      Batsman: 'bg-primary/15 text-link',
      Bowler: 'bg-success/5 text-success',
      'All-Rounder': 'bg-purple-100 text-purple-800',
      'Wicket-Keeper': 'bg-link/10 text-link',
    };
    return colors[role] || 'bg-muted text-foreground';
  };

  const tabs = [
    { key: 'players', label: 'Players', icon: 'users' },
    { key: 'matches', label: 'Matches', icon: 'bat' },
    { key: 'rankings', label: 'Rankings', icon: 'chart' },
    { key: 'location', label: 'Location', icon: 'pin' },
    { key: 'branches', label: 'Branches', icon: 'branch' },
  ];

  return (
    <div className="min-h-screen bg-muted p-6 lg:p-10">
      {/* Header Card */}
      <div className="bg-white rounded-2xl shadow-xl border border-border overflow-hidden mb-8">
        <div className="h-32 bg-night relative">
          <button
            onClick={() => navigate('/admin/teams')}
            className="absolute top-4 left-4 text-white/80 hover:text-white font-bold text-sm"
          >
            ← Back to Teams
          </button>
        </div>
        <div className="px-6 pb-6 -mt-16">
          <div className="flex flex-col md:flex-row md:items-end gap-6">
            {team.logo ? (
              <img src={team.logo} alt={team.name} className="w-32 h-32 rounded-2xl border-4 border-white shadow-lg object-cover bg-white" />
            ) : (
              <div className="w-32 h-32 rounded-2xl border-4 border-white shadow-lg bg-night flex items-center justify-center text-night-foreground text-4xl font-black">
                {team.shortName?.toUpperCase() || team.name?.charAt(0)}
              </div>
            )}
            <div className="flex-1">
              <h1 className="text-3xl lg:text-4xl font-black text-foreground">{team.name}</h1>
              <div className="flex flex-wrap gap-2 mt-2">
                <span className="px-3 py-1 bg-link/10 text-link rounded-full text-sm font-bold">
                  {team.category || 'Uncategorized'}
                </span>
                {team.organization && (
                  <span className="px-3 py-1 bg-purple-100 text-purple-800 rounded-full text-sm font-bold">
                    {team.organization}
                  </span>
                )}
                {team.branchName && (
                  <span className="px-3 py-1 bg-success/5 text-success rounded-full text-sm font-bold">
                    {team.branchName}
                  </span>
                )}
              </div>
              {team.address?.city && (
                <p className="text-muted-foreground text-sm mt-1">{team.address.city}{team.address.country ? `, ${team.address.country}` : ''}</p>
              )}
            </div>
            <div className="flex gap-2">
              <Link
                to={`/admin/teams/${id}/edit`}
                className="bg-night hover:bg-night/90 text-night-foreground font-black text-sm capitalize rounded-xl px-6 py-3"
              >
                Edit
              </Link>
              <button
                onClick={() => setShowDeleteConfirm(true)}
                className="bg-destructive hover:bg-destructive/90 text-destructive-foreground font-black text-sm capitalize rounded-xl px-6 py-3"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Stats Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4 mb-8">
        <div className="bg-white rounded-2xl shadow-sm border border-border p-4 text-center">
          <p className="text-2xl font-black text-foreground">{players.length}</p>
          <p className="text-sm font-bold text-muted-foreground">Players</p>
        </div>
        {ranking && (
          <>
            <div className="bg-white rounded-2xl shadow-sm border border-border p-4 text-center">
              <p className="text-2xl font-black text-success">{ranking.matchesPlayed || 0}</p>
              <p className="text-sm font-bold text-muted-foreground">Played</p>
            </div>
            <div className="bg-white rounded-2xl shadow-sm border border-border p-4 text-center">
              <p className="text-2xl font-black text-link">{ranking.matchesWon || 0}</p>
              <p className="text-sm font-bold text-muted-foreground">Won</p>
            </div>
            <div className="bg-white rounded-2xl shadow-sm border border-border p-4 text-center">
              <p className="text-2xl font-black text-warning">{ranking.points || 0}</p>
              <p className="text-sm font-bold text-muted-foreground">Points</p>
            </div>
            <div className="bg-white rounded-2xl shadow-sm border border-border p-4 text-center">
              <p className="text-2xl font-black text-purple-600">{ranking.overallRank ? `#${ranking.overallRank}` : '-'}</p>
              <p className="text-sm font-bold text-muted-foreground">Overall Rank</p>
            </div>
            <div className="bg-white rounded-2xl shadow-sm border border-border p-4 text-center">
              <p className="text-2xl font-black text-link">{ranking.categoryRank ? `#${ranking.categoryRank}` : '-'}</p>
              <p className="text-sm font-bold text-muted-foreground">Category Rank</p>
            </div>
          </>
        )}
      </div>

      {/* Tabs */}
      <div className="flex border-b border-border mb-6 gap-1 overflow-x-auto">
        {tabs.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 px-6 py-3 font-bold text-sm capitalize whitespace-nowrap transition-all ${
              activeTab === tab.key
                ? 'bg-night text-night-foreground rounded-t-xl'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Icon name={tab.icon} /> {tab.label}
          </button>
        ))}
      </div>

      {/* Tab: Players */}
      {activeTab === 'players' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl shadow-sm border border-border p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-foreground">Squad ({players.length})</h2>
              <div className="flex gap-2">
                <select
                  value={assignPlayerId}
                  onChange={(e) => setAssignPlayerId(e.target.value)}
                  className="border border-border rounded-xl px-4 py-2 text-sm"
                >
                  <option value="">Select player...</option>
                  {freeAgents.map(p => (
                    <option key={p._id} value={p._id}>{p.name}</option>
                  ))}
                </select>
                <button
                  onClick={assignPlayer}
                  className="bg-success hover:bg-success/90 text-success-foreground font-black text-sm capitalize rounded-xl px-4 py-2"
                >
                  + Add
                </button>
              </div>
            </div>

            {players.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">No players in squad yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-night text-night-foreground">
                      <th className="px-4 py-3 text-left">#</th>
                      <th className="px-4 py-3 text-left">Player</th>
                      <th className="px-4 py-3 text-left">Role</th>
                      <th className="px-4 py-3 text-center">Runs</th>
                      <th className="px-4 py-3 text-center">Wkts</th>
                      <th className="px-4 py-3 text-center">Mat</th>
                      <th className="px-4 py-3 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {players.map((player, idx) => {
                      const pr = playerRankings?.find(r => r.player?._id === player._id);
                      return (
                        <tr key={player._id} className="border-b border-border hover:bg-accent">
                          <td className="px-4 py-4 font-bold text-muted-foreground">{idx + 1}</td>
                          <td className="px-4 py-4">
                            <Link to={`/admin/players/${player._id}`} className="font-bold text-foreground hover:underline">
                              {player.name}
                            </Link>
                            {pr?.teamBattingRank && (
                              <span className="ml-2 text-sm font-bold text-purple-600">Rank #{pr.teamBattingRank}</span>
                            )}
                          </td>
                          <td className="px-4 py-4">
                            <span className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-sm font-bold ${getRoleBadge(player.playingRole)}`}>
                              <span>{player.playingRole || player.role || 'Player'}</span>
                              <BattingPositionBadge value={player.battingPosition} />
                            </span>
                          </td>
                          <td className="px-4 py-4 text-center font-bold">{player.stats?.runs || 0}</td>
                          <td className="px-4 py-4 text-center font-bold">{player.stats?.wickets || 0}</td>
                          <td className="px-4 py-4 text-center">{player.stats?.matches || 0}</td>
                          <td className="px-4 py-4 text-center">
                            <button
                              onClick={() => removePlayer(player._id)}
                              className="text-destructive hover:text-destructive font-bold text-sm capitalize"
                            >
                              Remove
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Free Agents Section */}
          {freeAgents.length > 0 && (
            <div className="bg-warning-soft rounded-2xl border border-warning/40 p-6">
              <h3 className="font-black text-sm capitalize text-warning mb-3">
                <Icon name="unlock" /> Free Agents Available ({freeAgents.length})
              </h3>
              <div className="flex flex-wrap gap-2">
                {freeAgents.slice(0, 10).map(p => (
                  <button
                    key={p._id}
                    onClick={() => {
                      setAssignPlayerId(p._id);
                      setTimeout(assignPlayer, 100);
                    }}
                    className="bg-white hover:bg-warning-soft border border-warning/40 rounded-xl px-4 py-2 text-sm font-bold text-muted-foreground transition-all"
                  >
                    + {p.name}
                  </button>
                ))}
                {freeAgents.length > 10 && (
                  <span className="text-sm text-muted-foreground self-center">+{freeAgents.length - 10} more</span>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab: Matches */}
      {activeTab === 'matches' && (
        <div className="bg-white rounded-2xl shadow-sm border border-border p-6">
          <h2 className="text-xl font-bold text-foreground mb-4">Recent Matches</h2>
          {(!recentMatches || recentMatches.length === 0) ? (
            <p className="text-muted-foreground text-center py-8">No matches recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {recentMatches.map(match => (
                <div key={match._id} className="flex items-center justify-between bg-muted rounded-xl px-4 py-3 border border-border">
                  <div>
                    <p className="font-bold text-foreground">{match.title}</p>
                    <p className="text-sm text-muted-foreground">{new Date(match.startAt).toLocaleDateString()}</p>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-sm font-bold ${
                    match.result?.winner?.toString() === id ? 'bg-success/5 text-success' : 'bg-destructive/10 text-destructive'
                  }`}>
                    {match.result?.winner?.toString() === id ? 'Won' : 'Lost'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab: Rankings */}
      {activeTab === 'rankings' && (
        <div className="bg-white rounded-2xl shadow-sm border border-border p-6">
          <h2 className="text-xl font-bold text-foreground mb-4">Team Rankings & Stats</h2>
          {ranking ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
              <div className="bg-muted rounded-xl p-4 text-center">
                <p className="text-3xl font-black text-foreground">{ranking.matchesPlayed || 0}</p>
                <p className="text-sm font-bold text-muted-foreground">Played</p>
              </div>
              <div className="bg-success/10 rounded-xl p-4 text-center">
                <p className="text-3xl font-black text-success">{ranking.matchesWon || 0}</p>
                <p className="text-sm font-bold text-muted-foreground">Won</p>
              </div>
              <div className="bg-destructive/10 rounded-xl p-4 text-center">
                <p className="text-3xl font-black text-destructive">{ranking.matchesLost || 0}</p>
                <p className="text-sm font-bold text-muted-foreground">Lost</p>
              </div>
              <div className="bg-warning-soft rounded-xl p-4 text-center">
                <p className="text-3xl font-black text-warning">{ranking.points || 0}</p>
                <p className="text-sm font-bold text-muted-foreground">Points</p>
              </div>
              <div className="bg-purple-50 rounded-xl p-4 text-center">
                <p className="text-3xl font-black text-purple-600">{ranking.rating ? ranking.rating.toFixed(2) : '0'}</p>
                <p className="text-sm font-bold text-muted-foreground">Rating</p>
              </div>
            </div>
          ) : (
            <p className="text-muted-foreground text-center py-8">Rankings not computed yet.</p>
          )}
        </div>
      )}

      {/* Tab: Location */}
      {activeTab === 'location' && (
        <div className="bg-white rounded-2xl shadow-sm border border-border p-6">
          <h2 className="text-xl font-bold text-foreground mb-4"><Icon name="pin" /> Location</h2>
          {team.latitude && team.longitude ? (
            <div>
              <div className="h-64 rounded-xl overflow-hidden mb-4">
                <iframe
                  width="100%"
                  height="100%"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  src={`https://www.google.com/maps?q=${team.latitude},${team.longitude}&z=15&output=embed`}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm font-bold text-muted-foreground">Full Address</p>
                  <p className="font-bold text-foreground">{team.fullAddress || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm font-bold text-muted-foreground">Coordinates</p>
                  <p className="font-bold text-foreground">{team.latitude}, {team.longitude}</p>
                </div>
                <div>
                  <p className="text-sm font-bold text-muted-foreground">City</p>
                  <p className="font-bold text-foreground">{team.address?.city || team.city || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm font-bold text-muted-foreground">Area</p>
                  <p className="font-bold text-foreground">{team.area || 'N/A'}</p>
                </div>
              </div>
              {team.googleMapsUrl && (
                <a
                  href={team.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block mt-4 bg-link hover:bg-link/90 text-link-foreground font-black text-sm capitalize rounded-xl px-6 py-3"
                >
                  Open in Google Maps <Icon name="external" />
                </a>
              )}
            </div>
          ) : (
            <p className="text-muted-foreground text-center py-8">No location data available. Edit the team to add location.</p>
          )}
        </div>
      )}

      {/* Tab: Branches */}
      {activeTab === 'branches' && (
        <div className="bg-white rounded-2xl shadow-sm border border-border p-6">
          <h2 className="text-xl font-bold text-foreground mb-4">
            <Icon name="branch" /> {team.organization || 'Organization'} Branches
          </h2>
          {branches && branches.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {branches.map(branch => (
                <Link
                  key={branch._id}
                  to={`/admin/teams/${branch._id}`}
                  className="bg-muted hover:bg-link/10 border border-border rounded-xl p-4 transition-all"
                >
                  <p className="font-bold text-foreground">{branch.name}</p>
                  <p className="text-sm text-muted-foreground">{branch.branchName}{branch.city ? `, ${branch.city}` : ''}</p>
                  <p className="text-sm text-muted-foreground mt-1">{branch.players?.length || 0} players</p>
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground text-center py-8">No other branches found.</p>
          )}
        </div>
      )}

      {/* Delete Confirmation */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 text-center">
            <h2 className="text-2xl font-black text-foreground mb-4">Delete Team?</h2>
            <p className="text-muted-foreground mb-6">
              Are you sure you want to delete <strong>{team.name}</strong>? All player assignments will be removed.
            </p>
            <div className="flex gap-3">
              <button onClick={handleDelete} className="bg-destructive hover:bg-destructive/90 text-destructive-foreground font-black text-sm capitalize rounded-xl px-6 py-3 flex-1">
                Delete
              </button>
              <button onClick={() => setShowDeleteConfirm(false)} className="bg-border hover:bg-slate-300 text-foreground font-black text-sm capitalize rounded-xl px-6 py-3 flex-1">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
