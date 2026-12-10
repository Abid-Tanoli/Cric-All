import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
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
        if (type === 'event') navigate(`/series/${item.slug || item._id}`);
        if (type === 'team') navigate(`/teams/${item._id}`); 
        if (type === 'player') navigate(`/player/${item._id}`);
    };

    return (
        <div className="relative w-full max-w-2xl mx-auto" ref={dropdownRef}>
            <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <span className="text-xl text-muted-foreground"><Icon name="search" /></span>
                </div>
                {/* D3: a light field like every other input. It used white text made for a dark band, so on Home's light page it could not be read. */}
                <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search schools, universities, teams or matches..."
                    aria-label="Search schools, universities, teams or matches"
                    className="w-full min-h-14 rounded-xl border border-input bg-card pl-12 pr-4 text-base text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring"
                    onFocus={() => query.length >= 2 && setIsOpen(true)}
                />
                {loading && (
                    <div className="absolute inset-y-0 right-0 pr-4 flex items-center">
                        <div className="w-5 h-5 border-2 border-link border-t-transparent rounded-full animate-spin"></div>
                    </div>
                )}
            </div>

            {isOpen && (results.events.length > 0 || results.teams.length > 0 || results.players.length > 0) && (
                <div className="absolute z-[100] mt-2 max-h-[70vh] w-full overflow-hidden overflow-y-auto rounded-xl border border-border bg-card text-card-foreground shadow-lg">
                    {results.events.length > 0 && (
                        <div>
                            <div className="bg-muted px-4 py-2 border-b border-border">
                                <span className="text-sm font-semibold text-muted-foreground">Events and tournaments</span>
                            </div>
                            {results.events.map(ev => (
                                <div key={ev._id} onClick={() => handleSelect('event', ev)} className="px-4 py-3 hover:bg-link/10 cursor-pointer flex items-center gap-3 transition-colors border-b border-border last:border-0">
                                    <div className="w-10 h-10 rounded-xl bg-link/10 flex items-center justify-center text-link text-lg"><Icon name="trophy" /></div>
                                    <div className="flex-1">
                                        <p className="text-sm font-semibold text-foreground capitalize">{ev.name}</p>
                                        <div className="flex items-center gap-2 mt-0.5">
                                            <span className="text-sm font-bold bg-link/10 text-link px-1.5 py-0.5 rounded capitalize">{ev.category}</span>
                                            <span className="text-sm font-medium text-muted-foreground capitalize truncate">{ev.organization?.name || 'Independent'}</span>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {results.teams.length > 0 && (
                        <div>
                            <div className="bg-muted px-4 py-2 border-b border-border mt-2">
                                <span className="text-sm font-semibold text-muted-foreground">Teams and institutions</span>
                            </div>
                            {results.teams.map(team => (
                                <div key={team._id} onClick={() => handleSelect('team', team)} className="px-4 py-3 hover:bg-link/10 cursor-pointer flex items-center gap-3 transition-colors border-b border-border last:border-0">
                                    {team.logo ? (
                                        <img src={team.logo} className="w-10 h-10 rounded-xl object-cover" />
                                    ) : (
                                        <div className="w-10 h-10 rounded-xl bg-link/10 flex items-center justify-center text-link text-sm font-semibold">{team.shortName}</div>
                                    )}
                                    <div className="flex-1">
                                        <p className="text-sm font-semibold text-foreground capitalize">{team.name}</p>
                                        <div className="flex items-center gap-2 mt-0.5">
                                            <span className="text-sm font-bold bg-link/10 text-link px-1.5 py-0.5 rounded capitalize">{team.category}</span>
                                            <span className="text-sm font-medium text-muted-foreground capitalize truncate">{team.organization || team.address?.city || 'Team'}</span>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {results.players.length > 0 && (
                        <div>
                            <div className="bg-muted px-4 py-2 border-b border-border mt-2">
                                <span className="text-sm font-semibold text-muted-foreground">Players</span>
                            </div>
                            {results.players.map(player => (
                                <div key={player._id} onClick={() => handleSelect('player', player)} className="px-4 py-3 hover:bg-link/10 cursor-pointer flex items-center gap-3 transition-colors border-b border-border last:border-0">
                                    {player.imageUrl ? (
                                        <SafeImage src={player.imageUrl} alt={player.name} className="w-10 h-10 rounded-full object-cover" />
                                    ) : (
                                        <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center text-muted-foreground text-sm font-semibold">{player.name.substring(0, 2)}</div>
                                    )}
                                    <div className="flex-1">
                                        <p className="text-sm font-semibold text-foreground capitalize">{player.name}</p>
                                        <p className="text-sm font-bold text-muted-foreground capitalize mt-0.5">{player.playingRole} | {player.team?.name || 'Free Agent'}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
