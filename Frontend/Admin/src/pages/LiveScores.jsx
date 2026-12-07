import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchMatches } from '../store/slices/matchesSlice';
import { initSocket } from '../store/socket';
import { Link, useNavigate } from 'react-router-dom';
import { formatMatchDate, formatMatchTime, teamShortName } from '../utils/teamDisplay';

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
            className="bg-white rounded-xl shadow-md border border-border hover:shadow-lg transition-all cursor-pointer"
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
                                <span className="font-black text-sm text-foreground">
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
            className="bg-white rounded-xl shadow-md border border-border hover:shadow-lg transition-all"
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
                    <span className="text-2xl font-black text-muted-foreground">VS</span>
                </div>
                <p className="text-center text-sm text-muted-foreground font-bold mt-1">
                    {match.venue || 'Venue TBA'} &bull; {match.matchType}
                </p>
                <div className="mt-3 flex gap-2">
                    <button
                        onClick={() => navigate(`/admin/score/${match._id}`)}
                        className="flex-1 bg-night hover:bg-night/90 text-night-foreground py-2 rounded-lg font-black text-sm capitalize"
                    >
                        Manage Match
                    </button>
                    <button
                        onClick={() => navigate(`/admin/score/${match._id}`)}
                        className="px-4 bg-link hover:bg-link/90 text-link-foreground py-2 rounded-lg font-black text-sm capitalize"
                    >
                        Setup
                    </button>
                </div>
            </div>
        </div>
    );

    // MAIN LIVE SCORES DASHBOARD (professional match-center layout)
    return (
        <div className="min-h-screen bg-muted">
            {/* Header */}
            <div className="bg-night text-white p-6 lg:p-10">
                <h1 className="text-4xl lg:text-5xl font-black tracking-tight">Live cricket scores</h1>
                <p className="text-night-muted mt-2 font-medium">Real-time match updates and scoring</p>
            </div>

            {/* Tabs */}
            <div className="bg-white border-b border-border sticky top-0 z-40">
                <div className="max-w-7xl mx-auto px-6 flex gap-2 overflow-x-auto">
                    {[
                        { key: 'all', label: 'All Matches' },
                        { key: 'result', label: 'Results' },
                        { key: 'live', label: 'Live' },
                        { key: 'upcoming', label: 'Upcoming' }
                    ].map(tab => (
                        <button
                            key={tab.key}
                            onClick={() => setView(tab.key)}
                            className={`px-6 py-4 text-sm font-black capitalize transition-all relative whitespace-nowrap ${view === tab.key ? 'text-foreground' : 'text-muted-foreground hover:text-muted-foreground'}`}
                        >
                            {tab.label}
                            {view === tab.key && <div className="absolute bottom-0 left-0 right-0 h-1 bg-link rounded-t" />}
                        </button>
                    ))}
                </div>
            </div>

            {/* Content */}
            <div className="max-w-7xl mx-auto px-6 py-8">
                {matchesLoading ? (
                    <div className="text-center py-20">
                        <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-foreground border-t-transparent"></div>
                        <p className="mt-4 text-sm font-black text-muted-foreground">Loading matches...</p>
                    </div>
                ) : (
                    <>
                        {/* RECENT - RESULTS (today and yesterday) */}
                        {(view === 'all' || view === 'result') && recentCompletedMatches.length > 0 && (
                            <div className="mb-10">
                                <h2 className="text-xl font-black text-foreground capitalize tracking-tight mb-4 flex items-center gap-2">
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
                                <h2 className="text-xl font-black text-foreground capitalize tracking-tight mb-4 flex items-center gap-2">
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
                                <h2 className="text-xl font-black text-foreground capitalize tracking-tight mb-4 flex items-center gap-2">
                                    <span className="w-2 h-6 bg-destructive rounded-full animate-pulse"></span>
                                    Live Now
                                </h2>
                                <div className="space-y-3">
                                    {todayMatches.filter(m => m.status === 'live').map(match => (
                                        <div
                                            key={match._id}
                                            className="bg-white rounded-xl shadow-md border-2 border-destructive hover:shadow-lg transition-all cursor-pointer"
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
                                                                <span className="font-black text-sm text-foreground">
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
                                                        className="flex-1 bg-night hover:bg-night/90 text-night-foreground py-2 rounded-lg font-black text-sm capitalize"
                                                    >
                                                        Score Match
                                                    </button>
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            navigate(`/admin/live/${match._id}`);
                                                        }}
                                                        className="px-4 bg-link hover:bg-link/90 text-link-foreground py-2 rounded-lg font-black text-sm capitalize"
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
                                <h2 className="text-xl font-black text-foreground capitalize tracking-tight mb-4 flex items-center gap-2">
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
                                <h2 className="text-xl font-black text-foreground capitalize tracking-tight mb-4 flex items-center gap-2">
                                    <span className="w-2 h-6 bg-muted-foreground rounded-full"></span>
                                    Tomorrow
                                </h2>
                                <div className="space-y-3">
                                    {tomorrowMatches.map(match => (
                                        <div
                                            key={match._id}
                                            className="bg-white rounded-xl shadow-md border border-border p-4"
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
                                                    className="flex-1 bg-night hover:bg-night/90 text-night-foreground py-2 rounded-lg font-black text-sm capitalize"
                                                >
                                                    Manage Match
                                                </button>
                                                <button
                                                    onClick={() => navigate(`/admin/score/${match._id}`)}
                                                    className="px-4 bg-muted hover:bg-accent text-muted-foreground py-2 rounded-lg font-black text-sm capitalize"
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
                                <h2 className="text-xl font-black text-foreground capitalize tracking-tight mb-4 flex items-center gap-2">
                                    <span className="w-2 h-6 bg-primary rounded-full"></span>
                                    Other Upcoming
                                </h2>
                                <div className="space-y-3">
                                    {otherUpcomingMatches.map(match => (
                                        <div
                                            key={match._id}
                                            className="bg-white rounded-xl shadow-md border border-warning/40 p-4"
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
                                                    className="flex-1 bg-night hover:bg-night/90 text-night-foreground py-2 rounded-lg font-black text-sm capitalize"
                                                >
                                                    Manage Match
                                                </button>
                                                <button
                                                    onClick={() => navigate(`/admin/score/${match._id}`)}
                                                    className="px-4 bg-muted hover:bg-accent text-muted-foreground py-2 rounded-lg font-black text-sm capitalize"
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
                                <h2 className="text-xl font-black text-foreground capitalize tracking-tight mb-4 flex items-center gap-2">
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
                            <div className="text-center py-20 bg-white rounded-2xl border border-border">
                                <p className="text-sm font-black text-muted-foreground">No matches available</p>
                                <Link to="/admin/events" className="mt-4 inline-block px-6 py-3 bg-night hover:bg-night/90 text-night-foreground rounded-xl font-black text-sm capitalize">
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
