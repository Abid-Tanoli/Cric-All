import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import SafeImage from '../../../Shared/components/SafeImage.jsx';
import { Icon } from "@shared/ui/icons";

export default function GlobalSearch() {
    const [query, setQuery] = useState('');
    const [results, setResults] = useState({ events: [], teams: [], players: [] });
    const [loading, setLoading] = useState(false);
    const [isOpen, setIsOpen] = useState(false);
    const navigate = useNavigate();
    const dropdownRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        if (query.length < 2) {
            setResults({ events: [], teams: [], players: [] });
            return;
        }

        const timer = setTimeout(async () => {
            setLoading(true);
            try {
                const [eventsRes, teamsRes, playersRes] = await Promise.all([
                    api.get(`/events?search=${query}`),
                    api.get(`/teams?search=${query}`),
                    api.get(`/players?search=${query}&limit=5`)
                ]);

                setResults({
                    events: eventsRes.data.slice(0, 5),
                    teams: teamsRes.data.slice(0, 5),
                    players: playersRes.data.players?.slice(0, 5) || []
                });
                setIsOpen(true);
            } catch (err) {
                console.error(err);
            } finally {
                setLoading(false);
            }
        }, 300);

        return () => clearTimeout(timer);
    }, [query]);

    const handleSelect = (type, item) => {
        setIsOpen(false);
        setQuery('');
        if (type === 'event') navigate(`/admin/events/${item._id}`);
        if (type === 'team') navigate(`/admin/teams`); // Assuming teams page handles selection or has individual views
        if (type === 'player') navigate(`/admin/players`); // Adjust path as needed
    };

    return (
        <div className="relative w-full max-w-2xl" ref={dropdownRef}>
            <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <span className="text-xl text-muted-foreground"><Icon name="search" /></span>
                </div>
                <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    aria-label="Search matches, teams and players"
                    placeholder="Search matches, teams, players"
                    className="min-h-12 w-full rounded-lg border border-input bg-card py-3 pl-12 pr-4 text-base text-foreground outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring"
                    onFocus={() => query.length >= 2 && setIsOpen(true)}
                />
                {loading && (
                    <div className="absolute inset-y-0 right-0 pr-4 flex items-center">
                        <div className="w-5 h-5 border-2 border-link border-t-transparent rounded-full animate-spin"></div>
                    </div>
                )}
            </div>

            {isOpen && (results.events.length > 0 || results.teams.length > 0 || results.players.length > 0) && (
                <div className="absolute z-[100] mt-2 max-h-[70vh] w-full overflow-hidden overflow-y-auto rounded-xl border border-border bg-popover text-popover-foreground shadow-md">
                    {results.events.length > 0 && (
                        <div>
                            <div className="bg-muted px-4 py-2 border-b border-border">
                                <span className="text-sm font-semibold text-muted-foreground">Matches and events</span>
                            </div>
                            {results.events.map(ev => (
                                <button type="button" key={ev._id} onClick={() => handleSelect('event', ev)} className="flex min-h-12 w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none">
                                    <span aria-hidden="true" className="w-8 h-8 rounded bg-link/10 flex items-center justify-center text-link text-sm shrink-0"><Icon name="bat" /></span>
                                    <span className="block min-w-0">
                                        <span className="block font-semibold text-foreground">{ev.name}</span>
                                        <span className="block text-sm text-muted-foreground">{ev.category} | {ev.organization?.name || 'No institution'}</span>
                                    </span>
                                </button>
                            ))}
                        </div>
                    )}

                    {results.teams.length > 0 && (
                        <div>
                            <div className="bg-muted px-4 py-2 border-b border-border">
                                <span className="text-sm font-semibold text-muted-foreground">Teams and schools</span>
                            </div>
                            {results.teams.map(team => (
                                <button type="button" key={team._id} onClick={() => handleSelect('team', team)} className="flex min-h-12 w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none">
                                    {team.logo ? (
                                        <img src={team.logo} alt="" className="w-8 h-8 rounded object-cover" />
                                    ) : (
                                        <span aria-hidden="true" className="w-8 h-8 rounded bg-link/10 flex items-center justify-center text-link text-sm font-bold shrink-0">{team.shortName}</span>
                                    )}
                                    <span className="block min-w-0">
                                        <span className="block font-semibold text-foreground">{team.name}</span>
                                        <span className="block text-sm text-muted-foreground">{team.category} | {team.organization || 'Independent'}</span>
                                    </span>
                                </button>
                            ))}
                        </div>
                    )}

                    {results.players.length > 0 && (
                        <div>
                            <div className="bg-muted px-4 py-2 border-b border-border">
                                <span className="text-sm font-semibold text-muted-foreground">Players</span>
                            </div>
                            {results.players.map(player => (
                                <button type="button" key={player._id} onClick={() => handleSelect('player', player)} className="flex min-h-12 w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none">
                                    {player.imageUrl ? (
                                        <SafeImage src={player.imageUrl} alt={player.name} className="w-8 h-8 rounded-full object-cover" />
                                    ) : (
                                        <span aria-hidden="true" className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-muted-foreground text-sm font-bold shrink-0">{player.name.substring(0, 2)}</span>
                                    )}
                                    <span className="block min-w-0">
                                        <span className="block font-semibold text-foreground">{player.name}</span>
                                        <span className="block text-sm text-muted-foreground">{player.playingRole} | {player.team?.name || 'Free agent'}</span>
                                    </span>
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
