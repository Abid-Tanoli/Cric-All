import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { useToast } from './Toast';
import BattingPositionBadge from '@shared/components/BattingPositionBadge';

const EventSquadSelection = ({ event, team, onClose, onSuccess }) => {
    const [teamPlayers, setTeamPlayers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedPlayers, setSelectedPlayers] = useState([]);
    const [captain, setCaptain] = useState('');
    const [viceCaptain, setViceCaptain] = useState('');
    const [wicketKeepers, setWicketKeepers] = useState([]);
    const [search, setSearch] = useState('');
    const [saving, setSaving] = useState(false);
    const { showToast } = useToast();

    // The event and team come from the page's state, set when the picker opens,
    // so this runs once per opening.
    const teamId = team?._id;
    const savedSquads = event?.eventSquads;

    useEffect(() => {
        const fetchTeamPlayers = async () => {
            try {
                const res = await api.get(`/teams/${teamId}`);
                setTeamPlayers(res.data.players || []);
            } catch (err) {
                console.error('Failed to fetch team players:', err);
            } finally {
                setLoading(false);
            }
        };

        const loadExistingSquad = () => {
            if (savedSquads) {
                const existingSquad = savedSquads.find(s => s.team === teamId);
                if (existingSquad) {
                    setSelectedPlayers(existingSquad.players || []);
                    setCaptain(existingSquad.captain || '');
                    setViceCaptain(existingSquad.viceCaptain || '');
                    setWicketKeepers(existingSquad.wicketKeepers || []);
                }
            }
        };

        fetchTeamPlayers();
        loadExistingSquad();
    }, [teamId, savedSquads]);

    const togglePlayer = (playerId) => {
        setSelectedPlayers(prev => {
            if (prev.includes(playerId)) {
                return prev.filter(id => id !== playerId);
            }
            if (prev.length >= 20) {
                showToast('Maximum 20 players allowed', 'warning');
                return prev;
            }
            return [...prev, playerId];
        });
    };

    const handleSave = async () => {
        if (selectedPlayers.length < 11) {
            showToast('Minimum 11 players required for squad', 'warning');
            return;
        }
        if (!captain) {
            showToast('Please select a captain', 'warning');
            return;
        }
        if (!viceCaptain) {
            showToast('Please select a vice-captain', 'warning');
            return;
        }
        if (wicketKeepers.length === 0) {
            showToast('Please select at least one wicket-keeper', 'warning');
            return;
        }

        setSaving(true);
        try {
            await api.post(`/events/${event._id}/squad`, {
                teamId: team._id,
                players: selectedPlayers,
                captain,
                viceCaptain,
                wicketKeepers
            });
            onSuccess();
            onClose();
        } catch (err) {
            console.error('Failed to save squad:', err);
            showToast('Failed to save squad: ' + (err.response?.data?.message || err.message), 'error');
        } finally {
            setSaving(false);
        }
    };

    const filteredPlayers = teamPlayers.filter(p =>
        p.name?.toLowerCase().includes(search.toLowerCase())
    );

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-card rounded-xl w-full max-w-5xl max-h-[90vh] overflow-hidden">
                {/* Header */}
                <div className="p-6 bg-card text-card-foreground border-b border-border">
                    <div className="flex justify-between items-center">
                        <div>
                            <h2 className="text-2xl font-bold">Series Squad Selection</h2>
                            <p className="text-muted-foreground text-sm mt-1">{team.name} - {event.name}</p>
                            <p className="text-muted-foreground text-sm mt-1">This squad will be used for ALL matches in this series</p>
                        </div>
                        <button
                            onClick={onClose}
                            className="text-foreground hover:bg-accent rounded-lg p-2 transition-colors"
                        >
                            ✕
                        </button>
                    </div>
                </div>

                {/* Squad Info */}
                <div className="bg-link/10 border-b border-link/30 p-4">
                    <div className="grid grid-cols-4 gap-4 text-center">
                        <div>
                            <p className="text-sm font-bold text-muted-foreground">Selected</p>
                            <p className={`text-2xl font-bold ${selectedPlayers.length >= 11 && selectedPlayers.length <= 20 ? 'text-success' : 'text-destructive'}`}>
                                {selectedPlayers.length}
                            </p>
                            <p className="text-sm text-muted-foreground">Min: 11, Max: 20</p>
                        </div>
                        <div>
                            <p className="text-sm font-bold text-muted-foreground">Captain</p>
                            <p className={`text-lg font-bold ${captain ? 'text-success' : 'text-destructive'}`}>
                                {captain ? '✓' : '✗'}
                            </p>
                        </div>
                        <div>
                            <p className="text-sm font-bold text-muted-foreground">V.Captain</p>
                            <p className={`text-lg font-bold ${viceCaptain ? 'text-success' : 'text-destructive'}`}>
                                {viceCaptain ? '✓' : '✗'}
                            </p>
                        </div>
                        <div>
                            <p className="text-sm font-bold text-muted-foreground">Wicket-Keepers</p>
                            <p className={`text-2xl font-bold ${wicketKeepers.length > 0 ? 'text-success' : 'text-destructive'}`}>
                                {wicketKeepers.length}
                            </p>
                            <p className="text-sm text-muted-foreground">Min: 1</p>
                        </div>
                    </div>
                </div>

                {/* Search */}
                <div className="p-4 border-b border-border">
                    <input
                        type="text"
                        placeholder="Search players..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full px-4 py-3 rounded-xl border border-border focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                </div>

                {/* Player List */}
                <div className="overflow-y-auto max-h-[450px] p-4">
                    {loading ? (
                        <div className="text-center py-10">
                            <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-link border-t-transparent"></div>
                            <p className="mt-3 text-sm text-muted-foreground">Loading players...</p>
                        </div>
                    ) : filteredPlayers.length === 0 ? (
                        <div className="text-center py-10">
                            <p className="text-muted-foreground">No players found in this team</p>
                            <p className="text-sm text-muted-foreground mt-2">Add players to the team first</p>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {filteredPlayers.map(player => {
                                const isSelected = selectedPlayers.includes(player._id);
                                const isCaptain = captain === player._id;
                                const isViceCaptain = viceCaptain === player._id;
                                const isKeeper = wicketKeepers.includes(player._id);

                                return (
                                    <div
                                        key={player._id}
                                        className={`p-4 rounded-xl border-2 transition-colors cursor-pointer ${isSelected ? 'border-success bg-success/10' : 'border-border hover:border-border'}`}
                                    >
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-4 flex-1">
                                                <input aria-label={`Select ${player.name}`}
                                                    type="checkbox"
                                                    checked={isSelected}
                                                    onChange={() => togglePlayer(player._id)}
                                                    className="w-5 h-5 rounded border-border text-success focus:ring-ring"
                                                />
                                                <div className="flex-1">
                                                    <div className="flex items-center gap-2">
                                                        <h3 className="font-bold text-foreground">{player.name}</h3>
                                                        {isCaptain && (
                                                            <span className="bg-link/10 text-link text-sm font-bold px-2 py-0.5 rounded">C</span>
                                                        )}
                                                        {isViceCaptain && (
                                                            <span className="bg-link/10 text-link text-sm font-bold px-2 py-0.5 rounded">VC</span>
                                                        )}
                                                        {isKeeper && (
                                                            <span className="bg-primary/15 text-link text-sm font-bold px-2 py-0.5 rounded">WK</span>
                                                        )}
                                                    </div>
                                                    <p className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
                                                        <span>{player.playingRole || player.role}</span>
                                                        <BattingPositionBadge value={player.battingPosition} />
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="flex gap-2">
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setCaptain(player._id);
                                                    }}
                                                    className={`px-3 py-1 rounded text-sm font-bold capitalize transition-all ${isCaptain ? 'bg-link text-link-foreground' : 'bg-muted text-muted-foreground hover:bg-link/10'
                                                        }`}
                                                >
                                                    Captain
                                                </button>
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setViceCaptain(player._id);
                                                    }}
                                                    className={`px-3 py-1 rounded text-sm font-bold capitalize transition-all ${isViceCaptain ? 'bg-link text-link-foreground' : 'bg-muted text-muted-foreground hover:bg-link/10'
                                                        }`}
                                                >
                                                    V.Captain
                                                </button>
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setWicketKeepers(prev =>
                                                            prev.includes(player._id)
                                                                ? prev.filter(id => id !== player._id)
                                                                : [...prev, player._id]
                                                        );
                                                    }}
                                                    className={`px-3 py-1 rounded text-sm font-bold capitalize transition-all ${isKeeper ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-primary/15'
                                                        }`}
                                                >
                                                    WK
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="border-t border-border p-4 bg-muted flex gap-3">
                    <button
                        onClick={handleSave}
                        disabled={saving}
                        className="flex-1 font-semibold text-sm rounded-lg py-3 transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2 min-h-12 bg-primary text-primary-foreground hover:bg-primary/90"
                    >
                        {saving ? 'Saving...' : 'Save Series Squad'}
                    </button>
                    <button
                        onClick={onClose}
                        className="px-6 bg-muted hover:bg-accent text-foreground font-bold text-sm capitalize rounded-xl py-3 transition-colors"
                    >
                        Cancel
                    </button>
                </div>
            </div>
        </div>
    );
};

export default EventSquadSelection;
