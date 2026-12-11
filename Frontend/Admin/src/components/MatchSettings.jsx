import React, { useState } from 'react';
import axios from 'axios';
import api, { API_BASE_URL } from '../services/api';
import { useToast } from './Toast';
import ConfirmModal from './ConfirmModal';
import { Icon } from "@shared/ui/icons";

const MatchSettings = ({ match, onClose, onUpdate }) => {
    const [activeTab, setActiveTab] = useState('overs');
    const [newOvers, setNewOvers] = useState(match.totalOvers || 20);
    const [drsEnabled, setDrsEnabled] = useState(true);
    const [drsRemaining, setDrsRemaining] = useState({ team1: 2, team2: 2 });
    const [superOverEnabled, setSuperOverEnabled] = useState(false);
    const [loading, setLoading] = useState(false);
    const { showToast } = useToast();
    const [confirmModal, setConfirmModal] = useState({ open: false, title: '', message: '', onConfirm: null, variant: 'danger' });

    const handleReduceOvers = async () => {
        if (newOvers < 1 || newOvers > match.totalOvers) {
            showToast(`Overs must be between 1 and ${match.totalOvers}`, 'warning');
            return;
        }

        setLoading(true);
        try {
            await axios.post(
                `${API_BASE_URL}/matches/${match._id}/reduce-overs`,
                { overs: newOvers },
                { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } }
            );
            showToast(`Overs reduced to ${newOvers}`, 'success');
            onUpdate();
        } catch (err) {
            console.error('Failed to reduce overs:', err);
            showToast('Failed to reduce overs: ' + (err.response?.data?.message || err.message), 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleIncreaseOvers = async () => {
        if (newOvers <= match.totalOvers) {
            showToast(`New overs must be greater than current overs (${match.totalOvers})`, 'warning');
            return;
        }

        setLoading(true);
        try {
            // Update match with new overs
            await api.put(`/matches/${match._id}`, {
                totalOvers: newOvers
            });
            showToast(`Overs increased to ${newOvers}`, 'success');
            onUpdate();
        } catch (err) {
            console.error('Failed to increase overs:', err);
            showToast('Failed to increase overs: ' + (err.response?.data?.message || err.message), 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleDRSReview = async (teamId) => {
        if (drsRemaining[`team${teamId === match.teams?.[0]?._id ? '1' : '2'}`] <= 0) {
            showToast('No DRS reviews remaining for this team', 'warning');
            return;
        }

        // In a real implementation, this would trigger a review process
        showToast(`DRS review requested by ${match.teams?.find(t => t._id === teamId)?.name}. Umpire to review.`, 'info');
        setDrsRemaining(prev => ({
            ...prev,
            [`team${teamId === match.teams?.[0]?._id ? '1' : '2'}`]: prev[`team${teamId === match.teams?.[0]?._id ? '1' : '2'}`] - 1
        }));
    };

    const handleSuperOver = () => {
        setConfirmModal({ open: true, title: 'Start Super Over', message: 'Start Super Over? This will reset the match for a single over decider.', confirmLabel: 'Start', variant: 'danger', onConfirm: async () => { setConfirmModal({ open: false }); doSuperOver(); } });
    };

    const doSuperOver = async () => {
        setLoading(true);
        try {
            await axios.post(
                `${API_BASE_URL}/matches/${match._id}/start-super-over`,
                {},
                { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } }
            );
            showToast('Super Over started!', 'success');
            onUpdate();
            onClose();
        } catch (err) {
            console.error('Failed to start super over:', err);
            showToast('Failed to start super over: ' + (err.response?.data?.message || err.message), 'error');
        } finally {
            setLoading(false);
        }
    };

    return (<>
        <ConfirmModal
            open={confirmModal.open}
            title={confirmModal.title}
            message={confirmModal.message}
            confirmLabel={confirmModal.confirmLabel}
            variant={confirmModal.variant}
            onConfirm={confirmModal.onConfirm}
            onCancel={() => setConfirmModal({ open: false })}
        />
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-card rounded-xl w-full max-w-2xl max-h-[90vh] overflow-hidden">
                {/* Header */}
                <div className="p-6 bg-card text-card-foreground border-b border-border">
                    <div className="flex justify-between items-center">
                        <div>
                            <h2 className="text-2xl font-bold">Match Settings</h2>
                            <p className="text-muted-foreground text-sm mt-1">
                                {match.teams?.[0]?.name || 'Team A'} vs {match.teams?.[1]?.name || 'Team B'}
                            </p>
                        </div>
                        <button
                            onClick={onClose}
                            className="text-foreground hover:bg-accent rounded-lg p-2 transition-colors"
                        >
                            ✕
                        </button>
                    </div>
                </div>

                {/* Tabs */}
                <div className="flex border-b border-border">
                    {[
                        { key: 'overs', label: 'Overs' },
                        { key: 'drs', label: 'DRS' },
                        { key: 'superover', label: 'Super Over' }
                    ].map(tab => (
                        <button
                            key={tab.key}
                            onClick={() => setActiveTab(tab.key)}
                            className={`flex-1 py-3 text-sm font-bold capitalize transition-colors ${activeTab === tab.key ? 'bg-link text-link-foreground' : 'text-muted-foreground hover:bg-accent'}`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                {/* Content */}
                <div className="p-6 overflow-y-auto max-h-[400px]">
                    {/* Overs Tab */}
                    {activeTab === 'overs' && (
                        <div className="space-y-6">
                            <div>
                                <h3 className="text-sm font-bold text-foreground mb-3">Adjust Overs</h3>
                                <div className="bg-muted rounded-xl p-4 mb-4">
                                    <p className="text-sm text-muted-foreground mb-1">Current Overs</p>
                                    <p className="text-3xl font-bold text-foreground">{match.totalOvers || 20}</p>
                                </div>
                                <div className="mb-4">
                                    <label className="text-sm font-bold text-muted-foreground mb-2 block">New Overs</label>
                                    <input aria-label="New Overs"
                                        type="number"
                                        value={newOvers}
                                        onChange={(e) => setNewOvers(Number(e.target.value))}
                                        min="1"
                                        max="90"
                                        className="w-full border border-border rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-ring"
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                    <button
                                        onClick={handleReduceOvers}
                                        disabled={loading || newOvers >= match.totalOvers}
                                        className="bg-primary hover:bg-primary/90 text-primary-foreground py-3 rounded-xl font-bold text-sm capitalize disabled:opacity-50"
                                    >
                                        Reduce Overs
                                    </button>
                                    <button
                                        onClick={handleIncreaseOvers}
                                        disabled={loading || newOvers <= match.totalOvers}
                                        className="bg-success hover:bg-success/90 text-success-foreground py-3 rounded-xl font-bold text-sm capitalize disabled:opacity-50"
                                    >
                                        Increase Overs
                                    </button>
                                </div>
                            </div>

                            <div className="bg-link/10 border border-link/30 rounded-xl p-4">
                                <p className="text-sm font-bold text-link mb-2"><Icon name="info" /> Note</p>
                                <ul className="text-sm text-link space-y-1">
                                    <li>• Reducing overs affects the target score</li>
                                    <li>• Increasing overs is common in tape ball matches</li>
                                    <li>• DLS method may apply for rain interruptions</li>
                                </ul>
                            </div>
                        </div>
                    )}

                    {/* DRS Tab */}
                    {activeTab === 'drs' && (
                        <div className="space-y-6">
                            <div>
                                <div className="flex items-center justify-between mb-4">
                                    <h3 className="text-sm font-bold text-foreground">Decision Review System</h3>
                                    <label className="flex items-center gap-2">
                                        <input
                                            type="checkbox"
                                            checked={drsEnabled}
                                            onChange={(e) => setDrsEnabled(e.target.checked)}
                                            className="w-4 h-4"
                                        />
                                        <span className="text-sm font-bold text-muted-foreground">Enable DRS</span>
                                    </label>
                                </div>

                                {drsEnabled && (
                                    <div className="space-y-4">
                                        {match.teams?.map((team, idx) => (
                                            <div key={team._id} className="bg-muted rounded-xl p-4">
                                                <div className="flex items-center justify-between mb-3">
                                                    <h4 className="font-bold text-sm text-foreground">{team.name}</h4>
                                                    <span className="text-lg font-bold text-link">
                                                        {drsRemaining[`team${idx + 1}`]} reviews left
                                                    </span>
                                                </div>
                                                <button
                                                    onClick={() => handleDRSReview(team._id)}
                                                    disabled={drsRemaining[`team${idx + 1}`] <= 0}
                                                    className="w-full bg-destructive hover:bg-destructive/90 text-destructive-foreground py-2 rounded-xl font-bold text-sm capitalize disabled:opacity-50"
                                                >
                                                    Request Review
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="bg-link/10 border border-link/30 rounded-xl p-4">
                                <p className="text-sm font-bold text-link mb-2"><Icon name="info" /> DRS Rules</p>
                                <ul className="text-sm text-link space-y-1">
                                    <li>• Each team gets 2 reviews per innings</li>
                                    <li>• Unsuccessful reviews are lost</li>
                                    <li>• Third umpire reviews using technology</li>
                                    <li>• Decision can be overturned or upheld</li>
                                </ul>
                            </div>
                        </div>
                    )}

                    {/* Super Over Tab */}
                    {activeTab === 'superover' && (
                        <div className="space-y-6">
                            <div>
                                <h3 className="text-sm font-bold text-foreground mb-3">Super Over</h3>
                                <div className="bg-primary/15 border border-warning/40 rounded-xl p-4 mb-4">
                                    <p className="text-sm font-bold text-link mb-2"><Icon name="warning" /> When to Use Super Over</p>
                                    <ul className="text-sm text-link space-y-1">
                                        <li>• Match is tied after regular overs</li>
                                        <li>• Knockout/elimination matches only</li>
                                        <li>• Both teams bat for 1 over each</li>
                                        <li>• Highest score wins</li>
                                    </ul>
                                </div>

                                <label className="flex items-center gap-2 mb-4">
                                    <input
                                        type="checkbox"
                                        checked={superOverEnabled}
                                        onChange={(e) => setSuperOverEnabled(e.target.checked)}
                                        className="w-4 h-4"
                                    />
                                    <span className="text-sm font-bold text-muted-foreground">Enable Super Option</span>
                                </label>

                                {superOverEnabled && (
                                    <button
                                        onClick={handleSuperOver}
                                        disabled={loading}
                                        className="w-full py-4 rounded-lg font-semibold text-sm disabled:opacity-50 inline-flex items-center justify-center gap-2 min-h-12 bg-primary text-primary-foreground hover:bg-primary/90"
                                    >
                                        Start Super Over
                                    </button>
                                )}
                            </div>

                            <div className="bg-link/10 border border-link/30 rounded-xl p-4">
                                <p className="text-sm font-bold text-link mb-2"><Icon name="info" /> Super Over Rules</p>
                                <ul className="text-sm text-link space-y-1">
                                    <li>• Each team selects 3 batsmen</li>
                                    <li>• Different bowler must bowl (not from last over)</li>
                                    <li>• If still tied, continue with more super overs</li>
                                    <li>• Boundary count doesn't decide winner</li>
                                </ul>
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="border-t border-border p-4 bg-muted">
                    <button
                        onClick={onClose}
                        className="w-full bg-muted hover:bg-accent text-foreground font-bold text-sm capitalize rounded-xl py-3"
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
        </>
    );
};

export default MatchSettings;
