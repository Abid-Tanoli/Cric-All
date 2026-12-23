import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../../../services/api';
import BattingPositionBadge from '@shared/components/BattingPositionBadge';
import { Icon } from "@shared/ui/icons";
import { Button, NativeSelect } from "@shared/ui/shadcn";
import { DetailTabs, EntityHeader } from "@shared/ui/patterns";

export default function TeamDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('players');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [freeAgents, setFreeAgents] = useState([]);
  const [assignPlayerId, setAssignPlayerId] = useState('');

  const fetchTeam = useCallback(async () => {
    try {
      const res = await api.get(`/teams/${id}`);
      setProfile(res.data.data || res.data);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  }, [id]);

  const fetchFreeAgents = async () => {
    try {
      const res = await api.get('/players/free-agents');
      setFreeAgents(Array.isArray(res.data) ? res.data : []);
    } catch (e) { console.error(e); }
  };

  useEffect(() => {
    fetchTeam();
    fetchFreeAgents();
  }, [fetchTeam]);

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
        <button onClick={() => navigate('/admin/teams')} className="mt-4 px-6 py-3 rounded-lg font-semibold text-sm inline-flex items-center justify-center gap-2 min-h-12 bg-primary text-primary-foreground hover:bg-primary/90">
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
      'All-Rounder': 'bg-link/10 text-link',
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
    <div className="min-w-0">
      {/* Light header card (D2 EntityHeader); Layout already shows Back. */}
      <EntityHeader
        className="mb-8"
        name={team.name}
        logo={team.logo}
        meta={[
          team.category || 'Uncategorized',
          team.organization,
          team.branchName,
          team.address?.city
            ? { label: `${team.address.city}${team.address.country ? `, ${team.address.country}` : ''}`, icon: 'pin' }
            : null,
        ].filter(Boolean)}
        actions={
          <>
            <Button asChild>
              <Link to={`/admin/teams/${id}/edit`}>Edit team</Link>
            </Button>
            <Button type="button" variant="outline" className="text-destructive" onClick={() => setShowDeleteConfirm(true)}>
              Delete
            </Button>
          </>
        }
      />

      {/* Stats Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4 mb-8">
        <div className="bg-card rounded-xl border border-border p-4 text-center">
          <p className="text-2xl font-bold text-foreground">{players.length}</p>
          <p className="text-sm font-bold text-muted-foreground">Players</p>
        </div>
        {ranking && (
          <>
            <div className="bg-card rounded-xl border border-border p-4 text-center">
              <p className="text-2xl font-bold text-success">{ranking.matchesPlayed || 0}</p>
              <p className="text-sm font-bold text-muted-foreground">Played</p>
            </div>
            <div className="bg-card rounded-xl border border-border p-4 text-center">
              <p className="text-2xl font-bold text-link">{ranking.matchesWon || 0}</p>
              <p className="text-sm font-bold text-muted-foreground">Won</p>
            </div>
            <div className="bg-card rounded-xl border border-border p-4 text-center">
              <p className="text-2xl font-bold text-warning">{ranking.points || 0}</p>
              <p className="text-sm font-bold text-muted-foreground">Points</p>
            </div>
            <div className="bg-card rounded-xl border border-border p-4 text-center">
              <p className="text-2xl font-bold text-link">{ranking.overallRank ? `#${ranking.overallRank}` : '-'}</p>
              <p className="text-sm font-bold text-muted-foreground">Overall Rank</p>
            </div>
            <div className="bg-card rounded-xl border border-border p-4 text-center">
              <p className="text-2xl font-bold text-link">{ranking.categoryRank ? `#${ranking.categoryRank}` : '-'}</p>
              <p className="text-sm font-bold text-muted-foreground">Category Rank</p>
            </div>
          </>
        )}
      </div>

      {/* Underline tabs (D3 DetailTabs): the panels below are its content. */}
      <DetailTabs
        label="Team sections"
        phoneCount={2}
        sticky={false}
        value={activeTab}
        onValueChange={setActiveTab}
        tabs={tabs.map((tab) => ({ value: tab.key, label: tab.label }))}
      >

      {/* Tab: Players */}
      {activeTab === 'players' && (
        <div className="space-y-6">
          <div className="bg-card rounded-xl border border-border p-4 sm:p-6">
            <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
              <h2 className="font-display text-title-card font-semibold text-foreground">Squad ({players.length})</h2>
              <div className="flex w-full gap-2 sm:w-auto">
                <NativeSelect className="min-w-0 flex-1" aria-label="Player to add"
                  value={assignPlayerId}
                  onChange={(e) => setAssignPlayerId(e.target.value)}
                >
                  <option value="">Choose a player</option>
                  {freeAgents.map(p => (
                    <option key={p._id} value={p._id}>{p.name}</option>
                  ))}
                </NativeSelect>
                <Button type="button" variant="outline" onClick={assignPlayer}>
                  <Icon name="plus" /> Add
                </Button>
              </div>
            </div>

            {players.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">No players in squad yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[36rem] text-sm">
                  <thead>
                    <tr className="bg-muted text-foreground">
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
                              <span className="ml-2 text-sm font-bold text-link">Rank #{pr.teamBattingRank}</span>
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
            <div className="bg-warning-soft rounded-xl border border-warning/40 p-6">
              <h3 className="font-bold text-sm capitalize text-warning mb-3">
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
                    className="bg-card hover:bg-warning-soft border border-warning/40 rounded-xl px-4 py-2 text-sm font-bold text-muted-foreground transition-colors"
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
        <div className="bg-card rounded-xl border border-border p-6">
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
        <div className="bg-card rounded-xl border border-border p-6">
          <h2 className="text-xl font-bold text-foreground mb-4">Team Rankings & Stats</h2>
          {ranking ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
              <div className="bg-muted rounded-xl p-4 text-center">
                <p className="text-3xl font-bold text-foreground">{ranking.matchesPlayed || 0}</p>
                <p className="text-sm font-bold text-muted-foreground">Played</p>
              </div>
              <div className="bg-success/10 rounded-xl p-4 text-center">
                <p className="text-3xl font-bold text-success">{ranking.matchesWon || 0}</p>
                <p className="text-sm font-bold text-muted-foreground">Won</p>
              </div>
              <div className="bg-destructive/10 rounded-xl p-4 text-center">
                <p className="text-3xl font-bold text-destructive">{ranking.matchesLost || 0}</p>
                <p className="text-sm font-bold text-muted-foreground">Lost</p>
              </div>
              <div className="bg-warning-soft rounded-xl p-4 text-center">
                <p className="text-3xl font-bold text-warning">{ranking.points || 0}</p>
                <p className="text-sm font-bold text-muted-foreground">Points</p>
              </div>
              <div className="bg-link/10 rounded-xl p-4 text-center">
                <p className="text-3xl font-bold text-link">{ranking.rating ? ranking.rating.toFixed(2) : '0'}</p>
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
        <div className="bg-card rounded-xl border border-border p-6">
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
                  className="mt-4 font-semibold text-sm rounded-lg px-6 py-3 transition-colors inline-flex items-center justify-center gap-2 min-h-11 border border-border bg-card text-foreground hover:bg-accent"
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
        <div className="bg-card rounded-xl border border-border p-6">
          <h2 className="text-xl font-bold text-foreground mb-4">
            <Icon name="branch" /> {team.organization || 'Organization'} Branches
          </h2>
          {branches && branches.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {branches.map(branch => (
                <Link
                  key={branch._id}
                  to={`/admin/teams/${branch._id}`}
                  className="bg-muted hover:bg-link/10 border border-border rounded-xl p-4 transition-colors"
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
      </DetailTabs>

      {/* Delete Confirmation */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="delete-team-title" className="bg-card rounded-xl border border-border shadow-lg w-full max-w-md p-6 text-center">
            <h2 id="delete-team-title" className="font-display text-title-card font-semibold text-foreground mb-4">Delete this team?</h2>
            <p className="text-muted-foreground mb-6">
              Are you sure you want to delete <strong>{team.name}</strong>? All player assignments will be removed.
            </p>
            <div className="flex gap-3">
              <Button type="button" variant="outline" className="flex-1" onClick={() => setShowDeleteConfirm(false)}>
                Cancel
              </Button>
              <Button type="button" variant="destructive" className="flex-1" onClick={handleDelete}>
                Delete
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
