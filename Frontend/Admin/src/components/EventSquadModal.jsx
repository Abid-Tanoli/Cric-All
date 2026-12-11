import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { useToast } from './Toast';
import BattingPositionBadge from '@shared/components/BattingPositionBadge';
import { battingPositionLabel } from '@shared/battingPositions';
import { Icon } from "@shared/ui/icons";

const REASONS = [
  { value: 'injury',       label: 'Injury',        color: 'red',    icon: 'bandage' },
  { value: 'illness',      label: 'Illness',       color: 'yellow', icon: 'thermometer' },
  { value: 'disciplinary', label: 'Disciplinary',  color: 'orange', icon: 'ban' },
  { value: 'personal',     label: 'Personal',      color: 'purple', icon: 'house' },
  { value: 'other',        label: 'Other',         color: 'slate',  icon: 'note' },
];

const reasonBadge = (reason) => {
  const r = REASONS.find(x => x.value === reason) || REASONS[4];
  const colors = {
    red:    'bg-destructive/10 text-destructive',
    yellow: 'bg-warning-soft text-warning',
    orange: 'bg-primary/15 text-link',
    purple: 'bg-link/10 text-link',
    slate:  'bg-muted text-muted-foreground',
  };
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-sm font-bold capitalize ${colors[r.color]}`}>
      <Icon name={r.icon} /> {r.label}
    </span>
  );
};

export default function EventSquadModal({ event, team, onClose, onSuccess }) {
  const [activeTab, setActiveTab] = useState('squad');

  // Squad tab state
  const [teamPlayers, setTeamPlayers] = useState([]);
  const [selectedPlayers, setSelectedPlayers] = useState([]);
  const [captain, setCaptain] = useState('');
  const [viceCaptain, setViceCaptain] = useState('');
  const [wicketKeepers, setWicketKeepers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [squadExists, setSquadExists] = useState(false);
  const [changeHistory, setChangeHistory] = useState([]);
  const { showToast } = useToast();

  // Change Player tab state
  const [outPlayer, setOutPlayer] = useState('');
  const [inPlayer, setInPlayer] = useState('');
  const [changeReason, setChangeReason] = useState('injury');
  const [changeNotes, setChangeNotes] = useState('');
  const [changeSaving, setChangeSaving] = useState(false);
  const [inPlayerSearch, setInPlayerSearch] = useState('');

  useEffect(() => {
    loadData();
  }, [team?._id, event?._id]);

  const loadData = async () => {
    setLoading(true);
    try {
      // Load full team roster
      const teamRes = await api.get(`/teams/${team._id}`);
      setTeamPlayers(teamRes.data.players || []);

      // Load existing event squad for this team
      const eventRes = await api.get(`/events/${event._id}`);
      const existingSquad = eventRes.data.eventSquads?.find(
        s => s.team?._id === team._id || s.team === team._id
      );
      if (existingSquad) {
        const playerIds = (existingSquad.players || []).map(p => p._id || p);
        setSelectedPlayers(playerIds);
        setCaptain(existingSquad.captain?._id || existingSquad.captain || '');
        setViceCaptain(existingSquad.viceCaptain?._id || existingSquad.viceCaptain || '');
        setWicketKeepers((existingSquad.wicketKeepers || []).map(w => w._id || w));
        setChangeHistory(existingSquad.playerChanges || []);
        setSquadExists(true);
      }
    } catch (err) {
      console.error('Failed to load event squad data:', err);
    } finally {
      setLoading(false);
    }
  };

  // ========== Squad Tab Handlers ==========
  const togglePlayer = (playerId) => {
    setSelectedPlayers(prev => {
      if (prev.includes(playerId)) return prev.filter(id => id !== playerId);
      if (prev.length >= 20) { showToast('Maximum 20 players allowed in a squad', 'warning'); return prev; }
      return [...prev, playerId];
    });
  };

  const toggleWicketKeeper = (playerId) => {
    setWicketKeepers(prev =>
      prev.includes(playerId) ? prev.filter(id => id !== playerId) : [...prev, playerId]
    );
  };

  const handleSaveSquad = async () => {
    if (selectedPlayers.length < 11) { showToast('Minimum 11 players required', 'warning'); return; }
    if (!captain) { showToast('Please select a captain', 'warning'); return; }
    if (!viceCaptain) { showToast('Please select a vice-captain', 'warning'); return; }
    if (wicketKeepers.length === 0) { showToast('Please select at least one wicket-keeper', 'warning'); return; }

    setSaving(true);
    try {
      await api.post(`/events/${event._id}/squad`, {
        teamId: team._id,
        players: selectedPlayers,
        captain,
        viceCaptain,
        wicketKeepers,
      });
      setSquadExists(true);
      onSuccess?.();
    } catch (err) {
      showToast('Failed to save squad: ' + (err.response?.data?.message || err.message), 'error');
    } finally {
      setSaving(false);
    }
  };

  // ========== Change Player Tab Handlers ==========
  const handleChangePlayer = async () => {
    if (!outPlayer) { showToast('Please select the player going OUT', 'warning'); return; }
    if (!inPlayer) { showToast('Please select the replacement player', 'warning'); return; }
    if (outPlayer === inPlayer) { showToast('In-player and out-player must be different', 'warning'); return; }

    setChangeSaving(true);
    try {
      await api.put(`/events/${event._id}/squad/change-player`, {
        teamId: team._id,
        outPlayerId: outPlayer,
        inPlayerId: inPlayer,
        reason: changeReason,
        notes: changeNotes,
      });
      // Reflect swap locally
      setSelectedPlayers(prev => prev.map(id => id === outPlayer ? inPlayer : id));
      setChangeHistory(prev => [{
        outPlayer: teamPlayers.find(p => p._id === outPlayer),
        inPlayer: teamPlayers.find(p => p._id === inPlayer),
        reason: changeReason,
        notes: changeNotes,
        changedAt: new Date().toISOString(),
      }, ...prev]);
      setOutPlayer('');
      setInPlayer('');
      setChangeNotes('');
      setInPlayerSearch('');
      onSuccess?.();
    } catch (err) {
      showToast('Failed to change player: ' + (err.response?.data?.message || err.message), 'error');
    } finally {
      setChangeSaving(false);
    }
  };

  const filteredSquad = teamPlayers.filter(p =>
    selectedPlayers.includes(p._id) &&
    p.name?.toLowerCase().includes(search.toLowerCase())
  );

  const filteredAll = teamPlayers.filter(p =>
    p.name?.toLowerCase().includes(inPlayerSearch.toLowerCase())
  );

  const squadPlayers = teamPlayers.filter(p => selectedPlayers.includes(p._id));
  const nonSquadPlayers = filteredAll.filter(p => !selectedPlayers.includes(p._id));

  const badgeCount = selectedPlayers.length;
  const badgeColor = badgeCount >= 11 && badgeCount <= 20 ? 'text-success' : 'text-destructive';

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-card rounded-xl w-full max-w-4xl max-h-[92vh] overflow-hidden flex flex-col">

        {/* Header */}
        <div className="p-5 flex-shrink-0 bg-card text-card-foreground border-b border-border">
          <div className="flex justify-between items-start">
            <div>
              <h2 className="text-2xl font-bold">Event Squad</h2>
              <p className="text-muted-foreground text-sm mt-0.5">
                {team.name} · {event.name}
              </p>
            </div>
            <div className="flex items-center gap-3">
              {squadExists && (
                <span className="flex items-center gap-1.5 bg-muted border border-border text-foreground text-sm font-bold px-3 py-1.5 rounded-lg capitalize">
                  ✓ Squad Set
                </span>
              )}
              <button
                onClick={onClose}
                className="text-foreground hover:bg-accent rounded-lg p-2 transition-colors"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex gap-1 mt-4">
            {[
              { key: 'squad', label: 'Squad Selection' },
              { key: 'change', label: 'Change Player' },
            ].map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`px-4 py-2 rounded-lg text-sm font-bold capitalize transition-all ${
                  activeTab === tab.key
                    ? 'bg-card text-foreground'
                    : 'text-muted-foreground hover:bg-accent'
                }`}
              >
                {tab.label}
                {tab.key === 'change' && changeHistory.length > 0 && (
                  <span className="ml-1.5 bg-primary text-primary-foreground text-sm px-1.5 py-0.5 rounded-full">
                    {changeHistory.length}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* ========== SQUAD TAB ========== */}
        {activeTab === 'squad' && (
          <>
            {/* Stats bar */}
            <div className="bg-link/10 border-b border-link/30 p-4 flex-shrink-0">
              <div className="grid grid-cols-4 gap-3 text-center">
                <div>
                  <p className="text-sm font-bold text-muted-foreground">Players</p>
                  <p className={`text-2xl font-bold ${badgeColor}`}>{badgeCount}</p>
                  <p className="text-sm text-muted-foreground">11–20</p>
                </div>
                <div>
                  <p className="text-sm font-bold text-muted-foreground">Captain</p>
                  <p className={`text-xl font-bold ${captain ? 'text-success' : 'text-destructive'}`}>
                    {captain ? '✓' : '✗'}
                  </p>
                  <p className="text-sm text-muted-foreground truncate">
                    {captain ? (teamPlayers.find(p => p._id === captain)?.name || '—') : 'Not set'}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-bold text-muted-foreground">V.Captain</p>
                  <p className={`text-xl font-bold ${viceCaptain ? 'text-success' : 'text-destructive'}`}>
                    {viceCaptain ? '✓' : '✗'}
                  </p>
                  <p className="text-sm text-muted-foreground truncate">
                    {viceCaptain ? (teamPlayers.find(p => p._id === viceCaptain)?.name || '—') : 'Not set'}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-bold text-muted-foreground">Keepers</p>
                  <p className={`text-2xl font-bold ${wicketKeepers.length > 0 ? 'text-success' : 'text-destructive'}`}>
                    {wicketKeepers.length}
                  </p>
                  <p className="text-sm text-muted-foreground">Min 1</p>
                </div>
              </div>
            </div>

            {/* Search */}
            <div className="p-4 border-b border-border flex-shrink-0">
              <input
                type="text"
                placeholder="Search team players…"
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-border focus:outline-none focus:ring-2 focus:ring-ring text-sm"
              />
            </div>

            {/* Player list */}
            <div className="overflow-y-auto flex-1 p-4">
              {loading ? (
                <div className="text-center py-16">
                  <div className="inline-block animate-spin rounded-full h-10 w-10 border-4 border-foreground border-t-transparent" />
                  <p className="mt-3 text-sm text-muted-foreground font-bold">Loading players…</p>
                </div>
              ) : teamPlayers.length === 0 ? (
                <div className="text-center py-16">
                  <p className="text-muted-foreground font-bold">No players found in this team</p>
                  <p className="text-sm text-muted-foreground mt-1">Add players to the team first</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {teamPlayers
                    .filter(p => p.name?.toLowerCase().includes(search.toLowerCase()))
                    .map(player => {
                      const isSelected = selectedPlayers.includes(player._id);
                      const isCap = captain === player._id;
                      const isVC = viceCaptain === player._id;
                      const isWK = wicketKeepers.includes(player._id);

                      return (
                        <div
                          key={player._id}
                          className={`p-4 rounded-xl border-2 transition-all ${
                            isSelected
                              ? 'border-success bg-success/10'
                              : 'border-border hover:border-border bg-card'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3 flex-1 min-w-0">
                              <input aria-label={`Select ${player.name}`}
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => togglePlayer(player._id)}
                                className="w-5 h-5 rounded border-border text-success focus:ring-ring flex-shrink-0 cursor-pointer"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <h3 className="font-bold text-foreground text-sm">{player.name}</h3>
                                  {isCap && <span className="bg-link text-link-foreground text-sm font-bold px-1.5 py-0.5 rounded">C</span>}
                                  {isVC && <span className="bg-link text-link-foreground text-sm font-bold px-1.5 py-0.5 rounded">VC</span>}
                                  {isWK && <span className="bg-primary text-primary-foreground text-sm font-bold px-1.5 py-0.5 rounded">WK</span>}
                                </div>
                                <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
                                  <span>{player.playingRole || player.role || 'Player'}</span>
                                  <BattingPositionBadge value={player.battingPosition} />
                                </p>
                              </div>
                            </div>

                            {isSelected && (
                              <div className="flex gap-1 flex-shrink-0 ml-2">
                                <button
                                  onClick={() => setCaptain(isCap ? '' : player._id)}
                                  className={`px-2.5 py-1 rounded text-sm font-bold capitalize transition-all ${
                                    isCap ? 'bg-link text-link-foreground' : 'bg-muted text-muted-foreground hover:bg-link/10'
                                  }`}
                                >
                                  C
                                </button>
                                <button
                                  onClick={() => setViceCaptain(isVC ? '' : player._id)}
                                  className={`px-2.5 py-1 rounded text-sm font-bold capitalize transition-all ${
                                    isVC ? 'bg-link text-link-foreground' : 'bg-muted text-muted-foreground hover:bg-link/10'
                                  }`}
                                >
                                  VC
                                </button>
                                <button
                                  onClick={() => toggleWicketKeeper(player._id)}
                                  className={`px-2.5 py-1 rounded text-sm font-bold capitalize transition-all ${
                                    isWK ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-primary/15'
                                  }`}
                                >
                                  WK
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="border-t border-border p-4 bg-muted flex gap-3 flex-shrink-0">
              <button
                onClick={handleSaveSquad}
                disabled={saving}
                className="flex-1 font-semibold text-sm rounded-lg py-3 transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2 min-h-12 bg-primary text-primary-foreground hover:bg-primary/90"
              >
                {saving ? 'Saving…' : squadExists ? '✓ Update Event Squad' : 'Save Event Squad'}
              </button>
              <button
                onClick={onClose}
                className="px-6 bg-muted hover:bg-accent text-foreground font-bold text-sm capitalize rounded-xl py-3 transition-colors"
              >
                Close
              </button>
            </div>
          </>
        )}

        {/* ========== CHANGE PLAYER TAB ========== */}
        {activeTab === 'change' && (
          <>
            <div className="overflow-y-auto flex-1 p-5 space-y-6">

              {/* Change Player Form */}
              <div className="bg-card border border-border rounded-xl p-5">
                <h3 className="text-sm font-bold text-foreground capitalize mb-4">
                  <Icon name="swap" /> Replace a Player
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                  {/* Player OUT */}
                  <div>
                    <label className="block text-sm font-bold text-muted-foreground capitalize mb-2">
                      Player Going OUT (from squad)
                    </label>
                    <select aria-label="Player Going OUT (from squad)"
                      value={outPlayer}
                      onChange={e => setOutPlayer(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-border focus:outline-none focus:ring-2 focus:ring-ring text-sm font-bold bg-destructive/10"
                    >
                      <option value="">— Select player going out —</option>
                      {squadPlayers.map(p => (
                        <option key={p._id} value={p._id}>
                          {p.name} ({p.playingRole || p.role || 'Player'}{battingPositionLabel(p.battingPosition) ? ` · ${battingPositionLabel(p.battingPosition)}` : ''})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Player IN */}
                  <div>
                    <label className="block text-sm font-bold text-muted-foreground capitalize mb-2">
                      Replacement Player (coming IN)
                    </label>
                    <input
                      type="text"
                      placeholder="Search replacement…"
                      value={inPlayerSearch}
                      onChange={e => setInPlayerSearch(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-border focus:outline-none focus:ring-2 focus:ring-ring text-sm mb-2"
                    />
                    <select aria-label="Replacement player"
                      value={inPlayer}
                      onChange={e => setInPlayer(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-border focus:outline-none focus:ring-2 focus:ring-ring text-sm font-bold bg-success/10"
                      size={Math.min(nonSquadPlayers.filter(p => p.name?.toLowerCase().includes(inPlayerSearch.toLowerCase())).length + 1, 5)}
                    >
                      <option value="">— Select replacement —</option>
                      {nonSquadPlayers
                        .filter(p => p.name?.toLowerCase().includes(inPlayerSearch.toLowerCase()))
                        .map(p => (
                          <option key={p._id} value={p._id}>
                            {p.name} ({p.playingRole || p.role || 'Player'}{battingPositionLabel(p.battingPosition) ? ` · ${battingPositionLabel(p.battingPosition)}` : ''})
                          </option>
                        ))}
                    </select>
                    {nonSquadPlayers.length === 0 && (
                      <p className="text-sm text-muted-foreground mt-1">All team players are already in the squad.</p>
                    )}
                  </div>
                </div>

                {/* Reason */}
                <div className="mb-4">
                  <label className="block text-sm font-bold text-muted-foreground capitalize mb-2">
                    Reason for Change
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {REASONS.map(r => (
                      <button
                        key={r.value}
                        onClick={() => setChangeReason(r.value)}
                        className={`px-4 py-2 rounded-xl text-sm font-bold capitalize border-2 transition-all ${
                          changeReason === r.value
                            ? 'bg-link text-link-foreground border-link'
                            : 'border-border bg-card text-muted-foreground hover:border-input'
                        }`}
                      >
                        <Icon name={r.icon} /> {r.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Notes */}
                <div className="mb-4">
                  <label className="block text-sm font-bold text-muted-foreground capitalize mb-2">
                    Additional Notes (optional)
                  </label>
                  <textarea
                    value={changeNotes}
                    onChange={e => setChangeNotes(e.target.value)}
                    placeholder="e.g. Hamstring injury during training session…"
                    rows={2}
                    className="w-full px-4 py-3 rounded-xl border border-border focus:outline-none focus:ring-2 focus:ring-ring text-sm resize-none"
                  />
                </div>

                {/* Preview */}
                {outPlayer && inPlayer && (
                  <div className="p-4 bg-warning-soft border border-warning/40 rounded-xl mb-4 flex items-center gap-3">
                    <span className="text-lg"><Icon name="warning" /></span>
                    <div className="text-sm">
                      <span className="font-bold text-destructive">
                        {teamPlayers.find(p => p._id === outPlayer)?.name}
                      </span>
                      <span className="text-muted-foreground mx-2">→ replaced by →</span>
                      <span className="font-bold text-success">
                        {teamPlayers.find(p => p._id === inPlayer)?.name}
                      </span>
                      <span className="ml-2">{reasonBadge(changeReason)}</span>
                    </div>
                  </div>
                )}

                <button
                  onClick={handleChangePlayer}
                  disabled={changeSaving || !outPlayer || !inPlayer}
                  className="w-full bg-primary hover:bg-primary/90 disabled:bg-border disabled:cursor-not-allowed text-primary-foreground font-bold text-sm capitalize rounded-xl py-3 transition-colors"
                >
                  {changeSaving ? 'Processing…' : 'Confirm Player Change'}
                </button>
              </div>

              {/* Change History */}
              {changeHistory.length > 0 && (
                <div>
                  <h3 className="text-sm font-bold text-muted-foreground capitalize mb-3">
                    <Icon name="list" /> Change History ({changeHistory.length})
                  </h3>
                  <div className="space-y-3">
                    {[...changeHistory].reverse().map((change, idx) => {
                      const outName = change.outPlayer?.name || 'Unknown';
                      const inName = change.inPlayer?.name || 'Unknown';
                      const dateStr = change.changedAt
                        ? new Date(change.changedAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
                        : '';
                      return (
                        <div key={idx} className="bg-card border border-border rounded-xl p-4">
                          <div className="flex items-start justify-between gap-2 mb-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-destructive text-sm">{outName}</span>
                              <span className="text-muted-foreground">→</span>
                              <span className="font-bold text-success text-sm">{inName}</span>
                              {reasonBadge(change.reason)}
                            </div>
                            <span className="text-sm text-muted-foreground font-bold flex-shrink-0">{dateStr}</span>
                          </div>
                          {change.notes && (
                            <p className="text-sm text-muted-foreground">"{change.notes}"</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {changeHistory.length === 0 && (
                <div className="text-center py-10">
                  <p className="text-4xl mb-2"><Icon name="bat" /></p>
                  <p className="text-muted-foreground font-bold text-sm">No player changes yet</p>
                  <p className="text-sm text-muted-foreground mt-1">Changes made during the event will appear here</p>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="border-t border-border p-4 bg-muted flex-shrink-0">
              <button
                onClick={onClose}
                className="w-full bg-muted hover:bg-accent text-foreground font-bold text-sm capitalize rounded-xl py-3 transition-colors"
              >
                Close
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
