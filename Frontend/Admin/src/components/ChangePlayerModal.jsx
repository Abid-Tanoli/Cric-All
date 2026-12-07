import React, { useState } from 'react';
import api from '../services/api';
import { useToast } from './Toast';
import { Icon } from "@shared/ui/icons";

const ChangePlayerModal = ({ event, team, currentSquad, onClose, onSuccess }) => {
    const [changeType, setChangeType] = useState('');
    const [playerOut, setPlayerOut] = useState('');
    const [playerIn, setPlayerIn] = useState('');
    const [reason, setReason] = useState('');
    const [customReason, setCustomReason] = useState('');
    const [saving, setSaving] = useState(false);
    const { showToast } = useToast();

    const changeReasons = [
        'Injury',
        'Illness',
        'Personal Reasons',
        'Poor Form',
        'Rest/Rotation',
        'Suspension',
        'Family Emergency',
        'Other'
    ];

    // Handle both populated players and ObjectId arrays
    const squadPlayerIds = (currentSquad?.players || []).map(p => p._id || p);

    const availablePlayers = (team.players || []).filter(p => {
        const playerId = p._id || p;
        return !squadPlayerIds.includes(playerId);
    });

    // Get player data for preview (if players are populated)
    const playerOutData = currentSquad?.players?.find(p => {
        const pid = p._id || p;
        return pid === playerOut;
    });
    const playerInData = availablePlayers.find(p => (p._id || p) === playerIn);

    const handleSave = async () => {
        if (!changeType) {
            showToast('Please select change type', 'warning');
            return;
        }
        if (changeType === 'replace') {
            if (!playerOut) {
                showToast('Please select player to remove', 'warning');
                return;
            }
            if (!playerIn) {
                showToast('Please select player to add', 'warning');
                return;
            }
        }
        if (!reason) {
            showToast('Please select reason for change', 'warning');
            return;
        }
        if (reason === 'Other' && !customReason.trim()) {
            showToast('Please specify reason', 'warning');
            return;
        }

        setSaving(true);
        try {
            const finalReason = reason === 'Other' ? customReason : reason;

            await api.put(`/events/${event._id}/squad/change-player`, {
                teamId: team._id,
                outPlayerId: playerOut,
                inPlayerId: changeType === 'replace' ? playerIn : playerOut,
                reason: finalReason.toLowerCase().replace(/\s+/g, ''),
                notes: finalReason
            });

            showToast('Player change recorded successfully', 'success');
            onSuccess();
            onClose();
        } catch (err) {
            console.error('Failed to record player change:', err);
            showToast('Failed: ' + (err.response?.data?.message || err.message), 'error');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden">
                {/* Header */}
                <div className="bg-primary text-primary-foreground p-6">
                    <div className="flex justify-between items-center">
                        <div>
                            <h2 className="text-2xl font-black tracking-tight">Change Player</h2>
                            <p className="text-primary-foreground/80 text-sm mt-1">{team.name} - {event.name}</p>
                        </div>
                        <button
                            onClick={onClose}
                            className="text-primary-foreground hover:bg-black/10 rounded-lg p-2 transition-colors"
                        >
                            ✕
                        </button>
                    </div>
                </div>

                {/* Content */}
                <div className="p-6 space-y-6 overflow-y-auto max-h-[600px]">
                    {/* Change Type */}
                    <div>
                        <label className="text-sm font-bold text-muted-foreground mb-3 block">Change Type</label>
                        <div className="grid grid-cols-2 gap-3">
                            <button
                                onClick={() => setChangeType('replace')}
                                className={`p-4 rounded-xl border-2 transition-all text-left ${changeType === 'replace' ? 'border-link bg-link/10' : 'border-border hover:border-border'}`}
                            >
                                <p className="font-bold text-foreground"><Icon name="swap" /> Replace Player</p>
                                <p className="text-sm text-muted-foreground mt-1">Swap one player with another</p>
                            </button>
                            <button
                                onClick={() => setChangeType('injury')}
                                className={`p-4 rounded-xl border-2 transition-all text-left ${changeType === 'injury' ? 'border-destructive bg-destructive/10' : 'border-border hover:border-border'}`}
                            >
                                <p className="font-bold text-foreground"><Icon name="hospital" /> Injury Report</p>
                                <p className="text-sm text-muted-foreground mt-1">Player injured, may return</p>
                            </button>
                        </div>
                    </div>

                    {/* Player Out */}
                    {changeType && (
                        <>
                            <div>
                                <label className="text-sm font-bold text-muted-foreground capitalize mb-3 block">
                                    Player Leaving Squad
                                </label>
                                <select aria-label="Player Leaving Squad"
                                    value={playerOut}
                                    onChange={(e) => setPlayerOut(e.target.value)}
                                    className="w-full border border-border rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-ring"
                                >
                                    <option value="">Select Player</option>
                                    {(currentSquad?.players || []).map(player => {
                                        const pid = player._id || player;
                                        const pname = player.name || 'Player';
                                        const prole = player.playingRole || player.role || '';
                                        const isC = currentSquad.captain === pid;
                                        const isVC = currentSquad.viceCaptain === pid;
                                        const isWK = currentSquad.wicketKeepers?.includes(pid);
                                        return (
                                            <option key={pid} value={pid}>
                                                {pname} {prole ? `- ${prole}` : ''}{isC ? ' (C)' : ''}{isVC ? ' (VC)' : ''}{isWK ? ' (WK)' : ''}
                                            </option>
                                        );
                                    })}
                                </select>
                            </div>

                            {/* Player In (for replace type) */}
                            {changeType === 'replace' && (
                                <div>
                                    <label className="text-sm font-bold text-muted-foreground capitalize mb-3 block">
                                        Replacement Player
                                    </label>
                                    <select aria-label="Replacement Player"
                                        value={playerIn}
                                        onChange={(e) => setPlayerIn(e.target.value)}
                                        className="w-full border border-border rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-ring"
                                    >
                                        <option value="">Select Replacement</option>
                                        {availablePlayers.map(player => {
                                            const pid = player._id || player;
                                            const pname = player.name || 'Player';
                                            const prole = player.playingRole || player.role || '';
                                            return (
                                                <option key={pid} value={pid}>
                                                    {pname} {prole ? `- ${prole}` : ''}
                                                </option>
                                            );
                                        })}
                                    </select>
                                    {availablePlayers.length === 0 && (
                                        <p className="text-sm text-destructive mt-2">No available players outside squad</p>
                                    )}
                                </div>
                            )}

                            {/* Preview */}
                            {playerOutData && playerOutData.name && (
                                <div className="bg-destructive/10 border border-destructive/40 rounded-xl p-4">
                                    <p className="text-sm font-bold text-destructive mb-2">Player leaving</p>
                                    <div className="flex items-center gap-3">
                                        <div className="w-12 h-12 rounded-full bg-destructive/20 flex items-center justify-center text-xl font-black text-destructive">
                                            {playerOutData.name.charAt(0)}
                                        </div>
                                        <div>
                                            <p className="font-bold text-foreground">{playerOutData.name}</p>
                                            <p className="text-sm text-muted-foreground">{playerOutData.playingRole || playerOutData.role || 'Player'}</p>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {playerInData && playerInData.name && (
                                <div className="bg-success/10 border border-success/40 rounded-xl p-4">
                                    <p className="text-sm font-bold text-success mb-2">Player joining</p>
                                    <div className="flex items-center gap-3">
                                        <div className="w-12 h-12 rounded-full bg-success/20 flex items-center justify-center text-xl font-black text-success">
                                            {playerInData.name.charAt(0)}
                                        </div>
                                        <div>
                                            <p className="font-bold text-foreground">{playerInData.name}</p>
                                            <p className="text-sm text-muted-foreground">{playerInData.playingRole || playerInData.role || 'Player'}</p>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Reason */}
                            <div>
                                <label className="text-sm font-bold text-muted-foreground capitalize mb-3 block">
                                    Reason for Change
                                </label>
                                <div className="grid grid-cols-2 gap-2 mb-3">
                                    {changeReasons.map(r => (
                                        <button
                                            key={r}
                                            onClick={() => setReason(r)}
                                            className={`py-2 px-3 rounded-lg text-sm font-bold transition-all text-left ${reason === r ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-primary/15'}`}
                                        >
                                            {r === 'Injury' && <Icon name="hospital" className="mr-1" />}
                                            {r === 'Illness' && <Icon name="thermometer" className="mr-1" />}
                                            {r === 'Rest/Rotation' && <Icon name="moon" className="mr-1" />}
                                            {r}
                                        </button>
                                    ))}
                                </div>
                                {reason === 'Other' && (
                                    <textarea
                                        value={customReason}
                                        onChange={(e) => setCustomReason(e.target.value)}
                                        placeholder="Please specify the reason..."
                                        className="w-full border border-border rounded-xl px-4 py-3 h-20 resize-none focus:outline-none focus:ring-2 focus:ring-ring"
                                    />
                                )}
                            </div>
                        </>
                    )}
                </div>

                {/* Footer */}
                <div className="border-t border-border p-4 bg-muted flex gap-3">
                    <button
                        onClick={handleSave}
                        disabled={saving}
                        className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground font-black text-sm capitalize rounded-xl py-3 transition-all disabled:opacity-50"
                    >
                        {saving ? 'Saving...' : 'Confirm Change'}
                    </button>
                    <button
                        onClick={onClose}
                        className="px-6 bg-muted hover:bg-accent text-muted-foreground font-black text-sm capitalize rounded-xl py-3 transition-all"
                    >
                        Cancel
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ChangePlayerModal;
