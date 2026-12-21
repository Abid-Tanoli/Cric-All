import React from 'react';
import { Icon } from "@shared/ui/icons";

const BoundaryMeter = ({ stats }) => {
    const { sixes = 0, fours = 0, mostSixes = [], mostFours = [] } = stats;

    return (
        <div className="bg-card rounded-2xl shadow-sm border border-border overflow-hidden">
            <div className="bg-link text-link-foreground p-4">
                <h3 className="text-lg font-black tracking-tight">Boundary Meter</h3>
            </div>

            <div className="grid grid-cols-2 border-b border-border">
                <div className="p-4 text-center border-r border-border">
                    <div className="flex items-center justify-center gap-2 mb-2">
                        <span className="text-2xl"><Icon name="six" /></span>
                        <span className="text-sm font-bold text-muted-foreground">6s</span>
                    </div>
                    <p className="text-4xl font-black text-ball-six-text">{sixes}</p>
                </div>
                <div className="p-4 text-center">
                    <div className="flex items-center justify-center gap-2 mb-2">
                        <span className="text-2xl"><Icon name="bat" /></span>
                        <span className="text-sm font-bold text-muted-foreground">4s</span>
                    </div>
                    <p className="text-4xl font-black text-link">{fours}</p>
                </div>
            </div>

            {sixes === 0 && fours === 0 && mostSixes.length === 0 && mostFours.length === 0 && (
                <div className="p-6 text-center">
                    <p className="text-sm font-bold text-muted-foreground">No boundaries recorded yet</p>
                </div>
            )}

            {mostSixes.length > 0 && (
                <div className="p-4 border-b border-border">
                    <h4 className="text-sm font-black text-muted-foreground mb-3">Most 6s</h4>
                    <div className="space-y-2">
                        {mostSixes.slice(0, 5).map((player, idx) => (
                            <div key={player.playerId} className="flex items-center justify-between p-2 bg-background rounded-lg">
                                <div className="flex items-center gap-3">
                                    <span className="text-sm font-bold text-muted-foreground w-6">#{idx + 1}</span>
                                    <div>
                                        <p className="text-sm font-bold text-foreground">{player.name}</p>
                                        <p className="text-sm text-muted-foreground">{player.team}</p>
                                    </div>
                                </div>
                                <span className="text-lg font-black text-link">{player.count}</span>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {mostFours.length > 0 && (
                <div className="p-4">
                    <h4 className="text-sm font-black text-muted-foreground mb-3">Most 4s</h4>
                    <div className="space-y-2">
                        {mostFours.slice(0, 5).map((player, idx) => (
                            <div key={player.playerId} className="flex items-center justify-between p-2 bg-background rounded-lg">
                                <div className="flex items-center gap-3">
                                    <span className="text-sm font-bold text-muted-foreground w-6">#{idx + 1}</span>
                                    <div>
                                        <p className="text-sm font-bold text-foreground">{player.name}</p>
                                        <p className="text-sm text-muted-foreground">{player.team}</p>
                                    </div>
                                </div>
                                <span className="text-lg font-black text-link">{player.count}</span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

export default BoundaryMeter;
