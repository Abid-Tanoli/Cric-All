import React from 'react';
import { Icon } from "../../../ui/icons";

const TieResolutionModal = ({ isOpen, onResolve, matchResult }) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md animate-fadeIn">
            <div className="bg-card rounded-[3rem] p-10 max-w-md w-full shadow-2xl border border-white/20 animate-scaleUp">
                <div className="text-center space-y-6">
                    <div className="w-20 h-20 bg-warning/10 rounded-full flex items-center justify-center mx-auto mb-6">
                        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2.5">
                            <path d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                    </div>

                    <h2 className="text-4xl font-black text-foreground tracking-tighter">Match Tied!</h2>
                    <p className="text-muted-foreground font-medium">
                        Both teams have finished their innings with equal runs. How would you like to resolve this?
                    </p>

                    <div className="grid grid-cols-1 gap-4 pt-6">
                        <button
                            onClick={() => onResolve('super_over')}
                            className="group relative bg-link hover:bg-link/90 text-link-foreground p-6 rounded-3xl font-black capitalize transition-all hover:scale-[1.02] active:scale-[0.98] shadow-xl shadow-indigo-600/20"
                        >
                            <span className="relative z-10 flex items-center justify-center gap-3">
                                <span className="text-2xl"><Icon name="zap" /></span> Super Over
                            </span>
                        </button>

                        <button
                            onClick={() => onResolve('declared_tie')}
                            className="bg-muted hover:bg-accent text-muted-foreground p-6 rounded-3xl font-black capitalize transition-all"
                        >
                            <Icon name="check" /> Declare Tie
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default TieResolutionModal;
