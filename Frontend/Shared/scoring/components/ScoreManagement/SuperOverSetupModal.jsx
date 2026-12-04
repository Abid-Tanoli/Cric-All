import React, { useState, useMemo } from 'react';
import { useScoringAdapters } from '../../ScoringAdapters';
import { Icon } from "../../../ui/icons";

const SuperOverSetupModal = ({ isOpen, onStart, selectedMatch, battingTeam, bowlingTeam, battingXI, bowlingXI }) => {
    const [selectedBatsmen, setSelectedBatsmen] = useState([]);
    const [selectedBowler, setSelectedBowler] = useState('');
    const { showToast } = useScoringAdapters();

    const superOverNumber = useMemo(() => {
        const totalInnings = selectedMatch?.innings?.length || 0;
        return Math.floor((totalInnings - 2) / 2) + 1;
    }, [selectedMatch]);

    const prevBowlers = useMemo(() => {
        if (!selectedMatch?.superOvers) return [];
        return selectedMatch.superOvers
            .map(so => so.bowlers.find(b => String(b.team) === String(bowlingTeam?._id))?.bowler)
            .filter(Boolean)
            .map(id => String(id));
    }, [selectedMatch, bowlingTeam]);

    if (!isOpen) return null;

    const toggleBatsman = (id) => {
        if (selectedBatsmen.includes(id)) {
            setSelectedBatsmen(prev => prev.filter(bid => bid !== id));
        } else if (selectedBatsmen.length < 3) {
            setSelectedBatsmen(prev => [...prev, id]);
        }
    };

    const handleStart = () => {
        if (selectedBatsmen.length < 2) {
            showToast("Select at least 2 batsmen (max 3)", "warning");
            return;
        }
        if (!selectedBowler) {
            showToast("Select a bowler", "warning");
            return;
        }
        onStart({ batsmenIds: selectedBatsmen, bowlerId: selectedBowler });
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/90 backdrop-blur-xl animate-fadeIn overflow-y-auto">
            <div className="bg-card rounded-[3rem] p-10 max-w-4xl w-full shadow-2xl border border-white/10 my-8">
                <div className="flex justify-between items-start mb-8">
                    <div>
                        <h2 className="text-4xl font-black text-foreground capitalize tracking-tighter">Super Over {superOverNumber} Setup</h2>
                        <p className="text-muted-foreground font-bold mt-2 capitalize text-sm">
                            {battingTeam?.name} vs {bowlingTeam?.name}
                        </p>
                    </div>
                    <div className="bg-primary text-primary-foreground px-4 py-2 rounded-full font-black text-sm capitalize">
                        {battingTeam?.shortName} Batting First
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
                    {/* Batsmen Selection */}
                    <div className="space-y-6">
                        <div className="flex justify-between items-end">
                            <h3 className="text-sm font-black text-muted-foreground capitalize">Select 3 Batsmen ({battingTeam?.shortName})</h3>
                            <span className="text-sm font-bold text-link">{selectedBatsmen.length}/3 Selected</span>
                        </div>
                        <div className="grid grid-cols-1 gap-2 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                            {battingXI.map(player => (
                                <button
                                    key={player._id}
                                    onClick={() => toggleBatsman(player._id)}
                                    className={`flex items-center justify-between p-4 rounded-2xl border-2 transition-all ${
                                        selectedBatsmen.includes(player._id)
                                            ? 'bg-link border-link text-link-foreground shadow-lg shadow-indigo-600/20'
                                            : 'bg-muted border-transparent text-muted-foreground hover:border-border'
                                    }`}
                                >
                                    <span className="font-bold">{player.name}</span>
                                    {selectedBatsmen.includes(player._id) && (
                                        <div className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center text-sm">
                                            {selectedBatsmen.indexOf(player._id) + 1}
                                        </div>
                                    )}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Bowler Selection */}
                    <div className="space-y-6">
                        <h3 className="text-sm font-black text-muted-foreground capitalize">Select 1 Bowler ({bowlingTeam?.shortName})</h3>
                        <div className="grid grid-cols-1 gap-2 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                            {bowlingXI.map(player => {
                                const isDisabled = prevBowlers.includes(String(player._id));
                                return (
                                    <button
                                        key={player._id}
                                        disabled={isDisabled}
                                        onClick={() => setSelectedBowler(player._id)}
                                        className={`flex items-center justify-between p-4 rounded-2xl border-2 transition-all ${
                                            selectedBowler === player._id
                                                ? 'bg-link border-link text-link-foreground shadow-lg shadow-blue-600/20'
                                                : isDisabled
                                                ? 'bg-muted border-transparent text-muted-foreground cursor-not-allowed'
                                                : 'bg-muted border-transparent text-muted-foreground hover:border-border'
                                        }`}
                                    >
                                        <div className="flex flex-col items-start">
                                            <span className="font-bold">{player.name}</span>
                                            {isDisabled && <span className="text-sm font-black text-red-500/60 mt-0.5">Cannot bowl consecutive SO</span>}
                                        </div>
                                        {selectedBowler === player._id && (
                                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                                                <path d="M20 6L9 17l-5-5" />
                                            </svg>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>

                <div className="flex gap-4 mt-12 pt-8 border-t border-border">
                    <button
                        onClick={handleStart}
                        className="flex-1 bg-cric-blue hover:bg-cric-blue/90 text-white p-6 rounded-3xl font-black capitalize transition-all shadow-xl shadow-blue-600/20 flex items-center justify-center gap-3"
                    >
                        <Icon name="zap" /> Start Super Over
                    </button>
                </div>
            </div>
        </div>
    );
};

export default SuperOverSetupModal;
