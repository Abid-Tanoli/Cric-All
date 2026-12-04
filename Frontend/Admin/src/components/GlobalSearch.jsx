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
        <div className="relative w-full max-w-2xl mx-auto" ref={dropdownRef}>
            <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <span className="text-xl"><Icon name="search" /></span>
                </div>
                <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search Events, Schools, Teams or Players..."
                    className="w-full pl-12 pr-4 py-4 bg-white border border-border rounded-2xl shadow-xl focus:ring-4 focus:ring-ring focus:border-ring outline-none font-bold text-foreground transition-all placeholder:text-muted-foreground"
                    onFocus={() => query.length >= 2 && setIsOpen(true)}
                />
                {loading && (
                    <div className="absolute inset-y-0 right-0 pr-4 flex items-center">
                        <div className="w-5 h-5 border-2 border-link border-t-transparent rounded-full animate-spin"></div>
                    </div>
                )}
            </div>

            {isOpen && (results.events.length > 0 || results.teams.length > 0 || results.players.length > 0) && (
                <div className="absolute w-full mt-2 bg-white rounded-2xl shadow-2xl border border-border overflow-hidden z-[100] max-h-[70vh] overflow-y-auto">
                    {results.events.length > 0 && (
                        <div>
                            <div className="bg-muted px-4 py-2 border-b border-border">
                                <span className="text-sm font-black text-muted-foreground">Matches & Events</span>
                            </div>
                            {results.events.map(ev => (
                                <div key={ev._id} onClick={() => handleSelect('event', ev)} className="px-4 py-3 hover:bg-link/10 cursor-pointer flex items-center gap-3 transition-colors">
                                    <div className="w-8 h-8 rounded bg-link/10 flex items-center justify-center text-link text-sm"><Icon name="bat" /></div>
                                    <div>
                                        <p className="text-sm font-black text-foreground capitalize tracking-tight">{ev.name}</p>
                                        <p className="text-sm font-bold text-muted-foreground capitalize">{ev.category} | {ev.organization?.name || 'No Institution'}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {results.teams.length > 0 && (
                        <div>
                            <div className="bg-muted px-4 py-2 border-b border-border">
                                <span className="text-sm font-black text-muted-foreground">Teams & Schools</span>
                            </div>
                            {results.teams.map(team => (
                                <div key={team._id} onClick={() => handleSelect('team', team)} className="px-4 py-3 hover:bg-link/10 cursor-pointer flex items-center gap-3 transition-colors">
                                    {team.logo ? (
                                        <img src={team.logo} className="w-8 h-8 rounded object-cover" />
                                    ) : (
                                        <div className="w-8 h-8 rounded bg-purple-100 flex items-center justify-center text-purple-600 text-sm font-black">{team.shortName}</div>
                                    )}
                                    <div>
                                        <p className="text-sm font-black text-foreground capitalize tracking-tight">{team.name}</p>
                                        <p className="text-sm font-bold text-muted-foreground capitalize">{team.category} | {team.organization || 'Independent'}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {results.players.length > 0 && (
                        <div>
                            <div className="bg-muted px-4 py-2 border-b border-border">
                                <span className="text-sm font-black text-muted-foreground">Players</span>
                            </div>
                            {results.players.map(player => (
                                <div key={player._id} onClick={() => handleSelect('player', player)} className="px-4 py-3 hover:bg-link/10 cursor-pointer flex items-center gap-3 transition-colors">
                                    {player.imageUrl ? (
                                        <SafeImage src={player.imageUrl} alt={player.name} className="w-8 h-8 rounded-full object-cover" />
                                    ) : (
                                        <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-muted-foreground text-sm font-black">{player.name.substring(0, 2)}</div>
                                    )}
                                    <div>
                                        <p className="text-sm font-black text-foreground capitalize tracking-tight">{player.name}</p>
                                        <p className="text-sm font-bold text-muted-foreground capitalize">{player.playingRole} | {player.team?.name || 'Free Agent'}</p>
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
