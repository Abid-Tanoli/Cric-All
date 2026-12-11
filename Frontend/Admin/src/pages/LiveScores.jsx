import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchMatches } from '../store/slices/matchesSlice';
import { initSocket } from '../store/socket';
import { Link, useNavigate } from 'react-router-dom';
import { formatMatchDate, formatMatchTime, teamShortName } from '../utils/teamDisplay';
import { PageHeader, Segmented } from '@shared/ui/patterns';

export default function LiveScores() {
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const { matches, loading: matchesLoading } = useSelector((state) => state.matches);

    const [view, setView] = useState('all');

    // Filter matches by date
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const matchStart = (match) => {
        const time = new Date(match.startAt).getTime();
        return Number.isNaN(time) ? 0 : time;
    };

    const todayMatches = matches.filter(m => {
        const matchDate = new Date(m.startAt);
        return matchDate >= today && matchDate < tomorrow;
    });

    const tomorrowMatches = matches.filter(m => {
        const matchDate = new Date(m.startAt);
        return matchDate >= tomorrow && matchDate < new Date(tomorrow.getTime() + 86400000);
    });

    // Completed results are not limited to yesterday: "All" and "Results"
    // must still show older scorecards after the live board moves on.
    const completedMatches = matches
        .filter(m => m.status === 'completed')
        .slice()
        .sort((a, b) => matchStart(b) - matchStart(a));
    const recentCompletedMatches = completedMatches.filter(m => new Date(m.startAt) >= yesterday);
    const earlierCompletedMatches = completedMatches.filter(m => !(new Date(m.startAt) >= yesterday));

    // Every upcoming fixture, regardless of date, soonest first. This includes
    // an overdue fixture whose date has passed but which has not started yet.
    const allUpcomingMatches = matches
        .filter(m => m.status === 'upcoming' || m.status === 'scheduled')
        .slice()
        .sort((a, b) => {
            const aTime = matchStart(a);
            const bTime = matchStart(b);
            if (!aTime && !bTime) return 0;
            if (!aTime) return 1;
            if (!bTime) return -1;
            return aTime - bTime;
        });

    // Anything still upcoming that is not covered by "today" or "tomorrow"
    // stays reachable in the All Matches tab.
    const otherUpcomingMatches = allUpcomingMatches.filter(m => !todayMatches.includes(m) && !tomorrowMatches.includes(m));

    useEffect(() => {
        dispatch(fetchMatches());
        const socket = initSocket();
        const refreshMatches = () => dispatch(fetchMatches());
        socket.on('match:scoreUpdate', refreshMatches);
        socket.on('match:updated', refreshMatches);
        return () => {
            socket.off('match:scoreUpdate', refreshMatches);
            socket.off('match:updated', refreshMatches);
        };
    }, [dispatch]);

    const handleSelectMatch = (match) => {
        navigate('/admin/score/' + match._id);
    };

    const formatDate = (date) => formatMatchDate(date);

    const formatTime = (date) => formatMatchTime(date);

    const renderCompletedCard = (match) => (
        <div
            key={match._id}
            className="bg-card rounded-xl border border-border transition-colors cursor-pointer"
            onClick={() => handleSelectMatch(match)}
        >
            <div className="p-4">
                <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-bold text-muted-foreground capitalize">
                        {match.matchSubcategory || match.series} &bull; {formatDate(match.startAt)}
                    </span>
                    <span className="px-2 py-0.5 bg-success/5 text-success rounded-full text-sm font-bold capitalize">
                        Complete
                    </span>
                </div>
                <div className="space-y-2">
                    {match.innings?.map((inn, idx) => {
                        const team = match.teams?.[idx] || {};
                        return (
                            <div key={idx} className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    {team.logo && <img src={team.logo} alt={team.name} className="w-6 h-6 rounded-full object-cover" />}
                                    <span className="font-bold text-sm text-foreground capitalize">{teamShortName(team)}</span>
                                </div>
                                <span className="font-bold text-sm text-foreground">
                                    {inn.runs || 0}/{inn.wickets || 0} <span className="text-sm text-muted-foreground font-bold">({inn.overs || 0}.{(inn.balls || 0) % 6})</span>
                                </span>
                            </div>
                        );
                    })}
                </div>
                {match.result?.description && (
                    <div className="mt-3 pt-3 border-t border-border">
                        <p className="text-sm font-bold text-success">{match.result.description}</p>
                    </div>
                )}
            </div>
        </div>
    );

    const renderUpcomingCard = (match) => (
        <div
            key={match._id}
            className="bg-card rounded-xl border border-border transition-colors"
        >
            <div className="p-4">
                <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-bold text-muted-foreground capitalize">
                        {match.matchSubcategory || match.series}
                    </span>
                    <span className="px-2 py-0.5 bg-link/10 text-link rounded-full text-sm font-bold capitalize">
                        {formatTime(match.startAt)}
                    </span>
                </div>
                <div className="flex items-center justify-center gap-6 py-3">
                    {match.teams?.map((team, idx) => (
                        <div key={idx} className="flex flex-col items-center flex-1">
                            {team.logo && <img src={team.logo} alt={team.name} className="w-12 h-12 rounded-full object-cover mb-2" />}
                            <span className="font-bold text-sm text-foreground capitalize text-center">{teamShortName(team)}</span>
                        </div>
                    ))}
                    <span className="text-2xl font-bold text-muted-foreground">VS</span>
                </div>
                <p className="text-center text-sm text-muted-foreground font-bold mt-1">
                    {match.venue || 'Venue TBA'} &bull; {match.matchType}
                </p>
                <div className="mt-3 flex gap-2">
                    <button
                        onClick={() => navigate(`/admin/score/${match._id}`)}
                        className="flex-1 py-2 rounded-lg font-semibold text-sm inline-flex items-center justify-center gap-2 min-h-11 border border-border bg-card text-foreground hover:bg-accent"
                    >
                        Manage Match
                    </button>
                    <button
                        onClick={() => navigate(`/admin/score/${match._id}`)}
                        className="px-4 py-2 rounded-lg font-semibold text-sm transition-colors inline-flex items-center justify-center gap-2 min-h-11 border border-border bg-card text-foreground hover:bg-accent"
                    >
                        Setup
                    </button>
                </div>
            </div>
        </div>
    );

    // MAIN LIVE SCORES DASHBOARD (professional match-center layout)
    return (
        <div className="min-w-0">
            <PageHeader title="Live scores" description="Match updates and scoring as they happen." />

            {/* Status switch: neutral segmented control (skill: filters). */}
            <Segmented
                className="mt-4"
                label="Show matches"
                value={view}
                onChange={setView}
                options={[
                    { value: 'all', label: 'All' },
                    { value: 'live', label: 'Live' },
                    { value: 'upcoming', label: 'Upcoming' },
                    { value: 'result', label: 'Results' },
                ]}
            />

            {/* Content */}
            <div className="py-6">
                {matchesLoading ? (
                    <div className="text-center py-20">
                        <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-foreground border-t-transparent"></div>
                        <p className="mt-4 text-sm font-bold text-muted-foreground">Loading matches...</p>
                    </div>
                ) : (
                    <>
                        {/* RECENT - RESULTS (today and yesterday) */}
                        {(view === 'all' || view === 'result') && recentCompletedMatches.length > 0 && (
                            <div className="mb-10">
                                <h2 className="text-xl font-bold text-foreground capitalize mb-4 flex items-center gap-2">
                                    <span className="w-2 h-6 bg-success rounded-full"></span>
                                    Recent Results
                                </h2>
                                <div className="space-y-3">
                                    {recentCompletedMatches.map(renderCompletedCard)}
                                </div>
                            </div>
                        )}

                        {/* EARLIER - RESULTS */}
                        {(view === 'all' || view === 'result') && earlierCompletedMatches.length > 0 && (
                            <div className="mb-10">
                                <h2 className="text-xl font-bold text-foreground capitalize mb-4 flex items-center gap-2">
                                    <span className="w-2 h-6 bg-muted-foreground rounded-full"></span>
                                    Earlier results
                                </h2>
                                <div className="space-y-3">
                                    {earlierCompletedMatches.map(renderCompletedCard)}
                                </div>
                            </div>
                        )}

                        {/* TODAY - LIVE MATCHES */}
                        {(view === 'all' || view === 'live') && todayMatches.filter(m => m.status === 'live').length > 0 && (
                            <div className="mb-10">
                                <h2 className="text-xl font-bold text-foreground capitalize mb-4 flex items-center gap-2">
                                    <span className="w-2 h-6 bg-destructive rounded-full animate-pulse"></span>
                                    Live Now
                                </h2>
                                <div className="space-y-3">
                                    {todayMatches.filter(m => m.status === 'live').map(match => (
                                        <div
                                            key={match._id}
                                            className="bg-card rounded-xl border-2 border-destructive transition-colors cursor-pointer"
                                            onClick={() => handleSelectMatch(match)}
                                        >
                                            <div className="p-4">
                                                <div className="flex items-center justify-between mb-3">
                                                    <span className="text-sm font-bold text-muted-foreground capitalize">
                                                        {match.matchSubcategory || match.series}
                                                    </span>
                                                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-destructive text-destructive-foreground rounded-full text-sm font-bold">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-current motion-safe:animate-pulse" aria-hidden="true" />
                                                        Live
                                                    </span>
                                                </div>
                                                <div className="space-y-2">
                                                    {match.innings?.map((inn, idx) => {
                                                        const team = match.teams?.[idx] || {};
                                                        return (
                                                            <div key={idx} className="flex items-center justify-between">
                                                                <div className="flex items-center gap-3">
                                                                    {team.logo && <img src={team.logo} alt={team.name} className="w-6 h-6 rounded-full object-cover" />}
                                                                    <span className="font-bold text-sm text-foreground capitalize">{teamShortName(team)}</span>
                                                                    {match.innings?.[idx]?.batting?.filter(b => !b.isOut).length > 0 && (
                                                                        <span className="text-sm text-link font-bold">*</span>
                                                                    )}
                                                                </div>
                                                                <span className="font-bold text-sm text-foreground">
                                                                    {inn.runs || 0}/{inn.wickets || 0} <span className="text-sm text-muted-foreground font-bold">({inn.overs || 0}.{(inn.balls || 0) % 6})</span>
                                                                </span>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                                {match.tossWinner && (
                                                    <p className="mt-2 text-sm text-muted-foreground font-bold">
                                                        Toss: {teamShortName(match.teams?.find(t => String(t._id) === String(match.tossWinner?._id || match.tossWinner)))} elected to {match.tossDecision}
                                                    </p>
                                                )}
                                                <div className="mt-3 flex gap-2">
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            navigate('/admin/score/' + match._id);
                                                        }}
                                                        className="flex-1 py-2 rounded-lg font-semibold text-sm inline-flex items-center justify-center gap-2 min-h-11 border border-border bg-card text-foreground hover:bg-accent"
                                                    >
                                                        Score Match
                                                    </button>
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            navigate(`/admin/live/${match._id}`);
                                                        }}
                                                        className="px-4 py-2 rounded-lg font-semibold text-sm transition-colors inline-flex items-center justify-center gap-2 min-h-11 border border-border bg-card text-foreground hover:bg-accent"
                                                    >
                                                        View
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* TODAY - UPCOMING */}
                        {view === 'all' && todayMatches.filter(m => m.status === 'upcoming' || m.status === 'scheduled').length > 0 && (
                            <div className="mb-10">
                                <h2 className="text-xl font-bold text-foreground capitalize mb-4 flex items-center gap-2">
                                    <span className="w-2 h-6 bg-link rounded-full"></span>
                                    Today's Upcoming
                                </h2>
                                <div className="space-y-3">
                                    {todayMatches.filter(m => m.status === 'upcoming' || m.status === 'scheduled').map(renderUpcomingCard)}
                                </div>
                            </div>
                        )}

                        {/* TOMORROW */}
                        {view === 'all' && tomorrowMatches.length > 0 && (
                            <div className="mb-10">
                                <h2 className="text-xl font-bold text-foreground capitalize mb-4 flex items-center gap-2">
                                    <span className="w-2 h-6 bg-muted-foreground rounded-full"></span>
                                    Tomorrow
                                </h2>
                                <div className="space-y-3">
                                    {tomorrowMatches.map(match => (
                                        <div
                                            key={match._id}
                                            className="bg-card rounded-xl border border-border p-4"
                                        >
                                            <div className="flex items-center justify-between mb-3">
                                                <div>
                                                    <p className="font-bold text-sm text-foreground">
                                                        {teamShortName(match.teams?.[0])} vs {teamShortName(match.teams?.[1])}
                                                    </p>
                                                    <p className="text-sm text-muted-foreground">{match.matchSubcategory || match.series}</p>
                                                </div>
                                                <span className="text-sm font-bold text-muted-foreground">{formatTime(match.startAt)}</span>
                                            </div>
                                            <div className="flex gap-2">
                                                <button
                                                    onClick={() => navigate(`/admin/score/${match._id}`)}
                                                    className="flex-1 py-2 rounded-lg font-semibold text-sm inline-flex items-center justify-center gap-2 min-h-11 border border-border bg-card text-foreground hover:bg-accent"
                                                >
                                                    Manage Match
                                                </button>
                                                <button
                                                    onClick={() => navigate(`/admin/score/${match._id}`)}
                                                    className="px-4 bg-muted hover:bg-accent text-muted-foreground py-2 rounded-lg font-bold text-sm capitalize"
                                                >
                                                    Setup
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* OTHER UPCOMING (past-date or further out) */}
                        {view === 'all' && otherUpcomingMatches.length > 0 && (
                            <div className="mb-10">
                                <h2 className="text-xl font-bold text-foreground capitalize mb-4 flex items-center gap-2">
                                    <span className="w-2 h-6 bg-primary rounded-full"></span>
                                    Other Upcoming
                                </h2>
                                <div className="space-y-3">
                                    {otherUpcomingMatches.map(match => (
                                        <div
                                            key={match._id}
                                            className="bg-card rounded-xl border border-warning/40 p-4"
                                        >
                                            <div className="flex items-center justify-between mb-3 gap-3">
                                                <div className="min-w-0">
                                                    <p className="font-bold text-sm text-foreground">
                                                        {teamShortName(match.teams?.[0])} vs {teamShortName(match.teams?.[1])}
                                                    </p>
                                                    <p className="text-sm text-muted-foreground">{formatDate(match.startAt)} &bull; {formatTime(match.startAt)}</p>
                                                </div>
                                                <span className="shrink-0 px-2 py-0.5 bg-warning-soft text-warning rounded-full text-sm font-bold capitalize">
                                                    Awaiting start
                                                </span>
                                            </div>
                                            <div className="flex gap-2">
                                                <button
                                                    onClick={() => navigate(`/admin/score/${match._id}`)}
                                                    className="flex-1 py-2 rounded-lg font-semibold text-sm inline-flex items-center justify-center gap-2 min-h-11 border border-border bg-card text-foreground hover:bg-accent"
                                                >
                                                    Manage Match
                                                </button>
                                                <button
                                                    onClick={() => navigate(`/admin/score/${match._id}`)}
                                                    className="px-4 bg-muted hover:bg-accent text-muted-foreground py-2 rounded-lg font-bold text-sm capitalize"
                                                >
                                                    Setup
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* UPCOMING - EVERY FIXTURE, SOONEST FIRST */}
                        {view === 'upcoming' && allUpcomingMatches.length > 0 && (
                            <div className="mb-10">
                                <h2 className="text-xl font-bold text-foreground capitalize mb-4 flex items-center gap-2">
                                    <span className="w-2 h-6 bg-link rounded-full"></span>
                                    Upcoming Matches
                                </h2>
                                <div className="space-y-3">
                                    {allUpcomingMatches.map(renderUpcomingCard)}
                                </div>
                            </div>
                        )}

                        {/* NO MATCHES */}
                        {matches.length === 0 && (
                            <div className="text-center py-20 bg-card rounded-xl border border-border">
                                <p className="text-sm font-bold text-muted-foreground">No matches available</p>
                                <Link to="/admin/events" className="mt-4 px-6 py-3 rounded-lg font-semibold text-sm inline-flex items-center justify-center gap-2 min-h-12 bg-primary text-primary-foreground hover:bg-primary/90">
                                    Create Match
                                </Link>
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>

    );
}
