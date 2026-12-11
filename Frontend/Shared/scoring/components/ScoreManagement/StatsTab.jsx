import React from 'react';
import { Icon } from "../../../ui/icons";

const formatOvers = (balls = 0) => `${Math.floor(balls / 6)}.${balls % 6}`;
const sum = (arr, fn) => arr.reduce((s, i) => s + (fn(i) || 0), 0);

export default React.memo(function StatsTab({ innings, strikerStats, nonStrikerStats, activeBowlerStats, totalOvers }) {
    if (!innings) {
        return (
            <div className="flex items-center justify-center min-h-[300px] bg-black/10 dark:bg-white/5 rounded-[2.5rem] border border-white/5">
                <div className="text-center p-8">
                    <div className="text-4xl mb-4 opacity-30"><Icon name="chart" /></div>
                    <p className="text-sm font-bold text-muted-foreground">No innings data yet</p>
                    <p className="text-sm text-muted-foreground mt-2">Statistics will appear once the match starts.</p>
                </div>
            </div>
        );
    }

    const allBalls = (innings.oversHistory || []).flatMap(o => o.balls || []);
    const legalBalls = allBalls.filter(b => !b.isWide && !b.isNoBall);
    const dotBalls = legalBalls.filter(b => !b.runs && !b.isWicket);
    const fours = legalBalls.filter(b => b.runs === 4);
    const sixes = legalBalls.filter(b => b.runs === 6);
    const dots = legalBalls.filter(b => b.runs === 0 && !b.isWicket).length;
    const dotBallPct = legalBalls.length > 0 ? ((dots / legalBalls.length) * 100).toFixed(1) : '0.0';
    const boundaries = fours.length + sixes.length;
    const boundaryPct = legalBalls.length > 0 ? ((boundaries / legalBalls.length) * 100).toFixed(1) : '0.0';
    const runsInBoundaries = (fours.length * 4) + (sixes.length * 6);
    const runsInSingles = legalBalls.filter(b => b.runs === 1).length;
    const runsInTwos = legalBalls.filter(b => b.runs === 2).length * 2;
    const runsInThrees = legalBalls.filter(b => b.runs === 3).length * 3;
    const runsFromRunning = runsInSingles + runsInTwos + runsInThrees;

    const topBatsman = [...(innings.batting || [])]
        .sort((a, b) => (b.runs || 0) - (a.runs || 0))
        .slice(0, 3);

    const topBowlers = [...(innings.bowling || [])]
        .sort((a, b) => (b.wickets || 0) - (a.wickets || 0))
        .slice(0, 3);

    const projectedScore = innings.runRate > 0 && totalOvers
        ? Math.round(innings.runRate * totalOvers)
        : null;

    const runRate = innings.runRate || 0;
    const reqRunRate = innings.requiredRunRate || 0;
    const remainingOvers = totalOvers ? Math.max(0, totalOvers - (innings.balls / 6)) : 0;

    return (
        <div className="space-y-6 animate-fadeIn">
            <h3 className="text-xl font-bold font-raj text-link">Live Match Statistics</h3>

            {/* Key Stats Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-black/[0.03] dark:bg-white/[0.03] rounded-xl p-5 border border-border/50">
                    <p className="text-sm font-bold text-muted-foreground mb-1">Current RR</p>
                    <p className="text-3xl font-bold text-foreground">{runRate.toFixed(2)}</p>
                </div>
                <div className="bg-black/[0.03] dark:bg-white/[0.03] rounded-xl p-5 border border-border/50">
                    <p className="text-sm font-bold text-muted-foreground mb-1">Required RR</p>
                    <p className={`text-3xl font-bold ${innings.target && reqRunRate > 0 ? 'text-link' : 'text-muted-foreground'}`}>
                        {innings.target && reqRunRate > 0 ? reqRunRate.toFixed(2) : '—'}
                    </p>
                </div>
                <div className="bg-black/[0.03] dark:bg-white/[0.03] rounded-xl p-5 border border-border/50">
                    <p className="text-sm font-bold text-muted-foreground mb-1">Projected</p>
                    <p className="text-3xl font-bold text-foreground">
                        {projectedScore ? `${projectedScore}` : '—'}
                    </p>
                </div>
                <div className="bg-black/[0.03] dark:bg-white/[0.03] rounded-xl p-5 border border-border/50">
                    <p className="text-sm font-bold text-muted-foreground mb-1">Remaining Overs</p>
                    <p className="text-3xl font-bold text-foreground">
                        {innings.target && totalOvers ? formatOvers(remainingOvers * 6) : formatOvers(innings.balls)}
                    </p>
                </div>
            </div>

            {/* Batting & Bowling Breakdown */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Batting Breakdown */}
                <div className="bg-black/[0.03] dark:bg-white/[0.03] rounded-xl p-6 border border-border/50">
                    <h4 className="text-sm font-bold text-muted-foreground mb-4">Batting Breakdown</h4>
                    <div className="space-y-4">
                        <div className="flex justify-between items-center">
                            <span className="text-sm font-semibold text-muted-foreground">Dot Balls</span>
                            <span className="text-lg font-bold text-foreground">{dots} ({dotBallPct}%)</span>
                        </div>
                        <div className="w-full h-2 bg-black/10 dark:bg-white/5 rounded-full overflow-hidden">
                            <div className="h-full bg-muted-foreground rounded-full" style={{ width: `${dotBallPct}%` }} />
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="text-sm font-semibold text-muted-foreground">Boundaries</span>
                            <span className="text-lg font-bold text-foreground">{boundaries} ({boundaryPct}%)</span>
                        </div>
                        <div className="w-full h-2 bg-black/10 dark:bg-white/5 rounded-full overflow-hidden">
                            <div className="h-full bg-link rounded-full" style={{ width: `${boundaryPct}%` }} />
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="text-sm font-semibold text-muted-foreground">Runs from Boundaries</span>
                            <span className="text-lg font-bold text-foreground">{runsInBoundaries}</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="text-sm font-semibold text-muted-foreground">Runs from Running</span>
                            <span className="text-lg font-bold text-foreground">{runsFromRunning}</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="text-sm font-semibold text-muted-foreground">Extras</span>
                            <span className="text-lg font-bold text-foreground">{innings.extras?.total || 0}</span>
                        </div>
                    </div>
                </div>

                {/* Current Batters */}
                <div className="bg-black/[0.03] dark:bg-white/[0.03] rounded-xl p-6 border border-border/50">
                    <h4 className="text-sm font-bold text-muted-foreground mb-4">Current Batters</h4>
                    <div className="space-y-4">
                        {strikerStats && (
                            <div className="bg-link/5 rounded-xl p-4 border border-link/20">
                                <div className="flex justify-between items-center mb-2">
                                    <span className="text-sm font-bold text-foreground">{strikerStats.player?.name || 'Striker'} <span className="text-link">*</span></span>
                                    <span className="text-xl font-bold text-foreground">{strikerStats.runs || 0}</span>
                                </div>
                                <div className="text-sm text-muted-foreground">
                                    {strikerStats.balls || 0} balls • {strikerStats.fours || 0} fours • {strikerStats.sixes || 0} sixes • SR: {((strikerStats.runs || 0) / Math.max(strikerStats.balls || 0, 1) * 100).toFixed(1)}
                                </div>
                            </div>
                        )}
                        {nonStrikerStats && (
                            <div className="bg-black/[0.03] dark:bg-white/[0.03] rounded-xl p-4 border border-border/40">
                                <div className="flex justify-between items-center mb-2">
                                    <span className="text-sm font-bold text-foreground">{nonStrikerStats.player?.name || 'Non-Striker'}</span>
                                    <span className="text-xl font-bold text-foreground">{nonStrikerStats.runs || 0}</span>
                                </div>
                                <div className="text-sm text-muted-foreground">
                                    {nonStrikerStats.balls || 0} balls • {nonStrikerStats.fours || 0} fours • {nonStrikerStats.sixes || 0} sixes • SR: {((nonStrikerStats.runs || 0) / Math.max(nonStrikerStats.balls || 0, 1) * 100).toFixed(1)}
                                </div>
                            </div>
                        )}
                        {!strikerStats && !nonStrikerStats && (
                            <p className="text-sm text-muted-foreground">No batting data yet</p>
                        )}
                    </div>
                </div>
            </div>

            {/* Top Batters & Bowlers */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-black/[0.03] dark:bg-white/[0.03] rounded-xl p-6 border border-border/50">
                    <h4 className="text-sm font-bold text-muted-foreground mb-4">Top Batters</h4>
                    {topBatsman.length > 0 ? (
                        <div className="space-y-3">
                            {topBatsman.map((b, i) => (
                                <div key={i} className="flex items-center justify-between py-2 border-b border-border/30 last:border-0">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <span className="text-sm font-bold text-muted-foreground w-5">{i + 1}.</span>
                                        <span className="text-sm font-bold text-foreground truncate">{b.player?.name || 'Player'}</span>
                                    </div>
                                    <span className="text-sm font-bold text-foreground shrink-0">{b.runs || 0} ({b.balls || 0})</span>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="text-sm text-muted-foreground">No batting data yet</p>
                    )}
                </div>
                <div className="bg-black/[0.03] dark:bg-white/[0.03] rounded-xl p-6 border border-border/50">
                    <h4 className="text-sm font-bold text-muted-foreground mb-4">Top Bowlers</h4>
                    {topBowlers.length > 0 ? (
                        <div className="space-y-3">
                            {topBowlers.map((b, i) => (
                                <div key={i} className="flex items-center justify-between py-2 border-b border-border/30 last:border-0">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <span className="text-sm font-bold text-muted-foreground w-5">{i + 1}.</span>
                                        <span className="text-sm font-bold text-foreground truncate">{b.player?.name || 'Player'}</span>
                                    </div>
                                    <span className="text-sm font-bold text-foreground shrink-0">{b.wickets || 0}/{b.runs || 0} ({formatOvers(b.balls || 0)})</span>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="text-sm text-muted-foreground">No bowling data yet</p>
                    )}
                </div>
            </div>

            {/* Extras Breakdown */}
            <div className="bg-black/[0.03] dark:bg-white/[0.03] rounded-xl p-6 border border-border/50">
                <h4 className="text-sm font-bold text-muted-foreground mb-4">Extras Breakdown</h4>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                    {[
                        { label: 'Wides', value: innings.extras?.wides || 0 },
                        { label: 'No Balls', value: innings.extras?.noBalls || 0 },
                        { label: 'Byes', value: innings.extras?.byes || 0 },
                        { label: 'Leg Byes', value: innings.extras?.legByes || 0 },
                        { label: 'Penalties', value: innings.extras?.penalties || 0 },
                    ].map(ext => (
                        <div key={ext.label} className="bg-black/[0.02] dark:bg-white/[0.02] rounded-xl p-4 text-center border border-border/30">
                            <p className="text-sm font-bold capitalize text-muted-foreground mb-1">{ext.label}</p>
                            <p className="text-2xl font-bold text-foreground">{ext.value}</p>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
});