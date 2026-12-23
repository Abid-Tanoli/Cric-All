import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { useToast } from '../components/Toast';

const TYPES = ['league', 'knockout', 'group-stage', 'mixed'];
const FORMATS = ['6 Overs', '8 Overs', 'T10', 'T20', 'ODI', 'Test'];
const FIXTURE_FORMATS = [
    { value: 'round-robin', label: 'Round Robin (league)' },
    { value: 'group', label: 'Group Stage' },
    { value: 'knockout', label: 'Knockout' },
];

const inputCls = 'border border-border rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-ring w-full';
const btnPrimary = 'font-semibold text-sm rounded-lg px-4 py-2 disabled:opacity-50 inline-flex items-center justify-center gap-2 min-h-12 bg-primary text-primary-foreground hover:bg-primary/90';
const btnGhost = 'bg-muted hover:bg-accent text-foreground font-bold text-sm capitalize rounded-xl px-4 py-2';

const emptyForm = {
    name: '',
    shortName: '',
    type: 'league',
    format: 'T20',
    startDate: '',
    endDate: '',
    venue: '',
    teams: [],
    pointsConfig: { win: 2, tie: 1, noResult: 1 },
    rules: { twelfthManEnabled: false },
};

const fmtDate = (value) => {
    if (!value) return 'TBD';
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? 'TBD' : d.toLocaleString();
};

const teamName = (t) => t?.name || t?.shortName || 'TBD';

// The award forms before anything is saved. Every update copies the form, so
// these are never changed in place.
const AWARDS_FORM_BLANK = { winner: '', runnerUp: '', playerOfTournament: '', bestBatsman: '', bestBowler: '' };
const OFFICIAL_AWARDS_FORM_BLANK = {
    topPlayers: ['', '', ''],
    bestBatsman: '',
    bestBowler: '',
    bestFielder: '',
    emergingPlayer: '',
    citations: { playerOfTournament: '', bestBatsman: '', bestBowler: '', bestFielder: '', emergingPlayer: '' },
    customAwards: [],
    note: '',
    published: false,
};

export default function TournamentManagement() {
    const { showToast } = useToast();
    const [tournaments, setTournaments] = useState([]);
    const [allTeams, setAllTeams] = useState([]);
    const [loading, setLoading] = useState(false);
    const [form, setForm] = useState(emptyForm);
    const [editId, setEditId] = useState(null);

    const [selectedId, setSelectedId] = useState(null);
    const [detail, setDetail] = useState(null);
    const [fixtures, setFixtures] = useState([]);
    const [tab, setTab] = useState('fixtures');

    const [fixtureOpts, setFixtureOpts] = useState({ format: 'round-robin', startAt: '', gapHours: 2, venue: '' });
    const [preview, setPreview] = useState(null);
    const [manual, setManual] = useState({ team1: '', team2: '', startTime: '', round: '', group: '', stage: '', stageLabel: '' });
    const [groupAssign, setGroupAssign] = useState({});
    const [filters, setFilters] = useState({ status: '', team: '' });
    const [awardsForm, setAwardsForm] = useState(AWARDS_FORM_BLANK);
    const [officialAwardsForm, setOfficialAwardsForm] = useState(OFFICIAL_AWARDS_FORM_BLANK);
    const [awardSquads, setAwardSquads] = useState([]);
    const [awardStats, setAwardStats] = useState(null);

    const fetchTournaments = useCallback(async () => {
        setLoading(true);
        try {
            const res = await api.get('/tournaments');
            setTournaments(Array.isArray(res.data) ? res.data : res.data.data || []);
        } catch (err) {
            console.error(err);
            showToast('Failed to load tournaments', 'error');
        }
        setLoading(false);
    }, [showToast]);

    const fetchTeams = useCallback(async () => {
        try {
            const res = await api.get('/teams');
            setAllTeams(Array.isArray(res.data) ? res.data : res.data.data || []);
        } catch (err) {
            console.error(err);
        }
    }, []);

    useEffect(() => {
        fetchTournaments();
        fetchTeams();
    }, [fetchTournaments, fetchTeams]);

    const loadDetail = useCallback(async (id) => {
        try {
            const [detailRes, fixturesRes] = await Promise.all([
                api.get(`/tournaments/${id}`),
                api.get(`/tournaments/${id}/fixtures`),
            ]);
            setDetail(detailRes.data);
            setFixtures(Array.isArray(fixturesRes.data) ? fixturesRes.data : []);
            const assigns = {};
            (detailRes.data.groups || []).forEach((g) => {
                (g.teams || []).forEach((t) => {
                    assigns[String(t?._id || t)] = g.name;
                });
            });
            setGroupAssign(assigns);
        } catch (err) {
            console.error(err);
            showToast('Failed to load tournament detail', 'error');
        }
    }, [showToast]);

    useEffect(() => {
        if (selectedId) loadDetail(selectedId);
    }, [selectedId, loadDetail]);

    // P4: seed the awards form from whatever the tournament already has, so the
    // admin sees the current honours rather than a blank slate.
    useEffect(() => {
        if (!detail) return;
        setAwardsForm({
            winner: detail.winner?._id || '',
            runnerUp: detail.runnerUp?._id || '',
            playerOfTournament: detail.awards?.playerOfTournament?._id || '',
            bestBatsman: detail.awards?.bestBatsman?._id || '',
            bestBowler: detail.awards?.bestBowler?._id || '',
        });
        const savedTop = Array.isArray(detail.officialAwards?.topPlayers)
            ? detail.officialAwards.topPlayers.map((p) => p?._id || p || '')
            : [];
        if (!savedTop.length && detail.officialAwards?.playerOfTournament) {
            // Legacy documents only carry the alias: it is the 1st-place pick.
            savedTop.push(
                detail.officialAwards.playerOfTournament?._id || detail.officialAwards.playerOfTournament,
            );
        }
        setOfficialAwardsForm({
            topPlayers: [savedTop[0] || '', savedTop[1] || '', savedTop[2] || ''],
            bestBatsman: detail.officialAwards?.bestBatsman?._id || '',
            bestBowler: detail.officialAwards?.bestBowler?._id || '',
            bestFielder: detail.officialAwards?.bestFielder?._id || '',
            emergingPlayer: detail.officialAwards?.emergingPlayer?._id || '',
            citations: {
                ...OFFICIAL_AWARDS_FORM_BLANK.citations,
                ...(detail.officialAwards?.citations || {}),
            },
            customAwards: (detail.officialAwards?.customAwards || []).map((award) => ({
                title: award?.title || '',
                player: award?.player?._id || award?.player || '',
                citation: award?.citation || '',
            })),
            note: detail.officialAwards?.note || '',
            published: detail.officialAwards?.published === true,
        });
    }, [detail]);

    // P4: the player dropdowns need names, which only the squad endpoint
    // populates. Fetch it lazily when the Awards tab is opened.
    useEffect(() => {
        if (tab !== 'awards' || !selectedId) return undefined;
        let cancelled = false;
        (async () => {
            try {
                const [squadRes, statsRes] = await Promise.all([
                    api.get(`/tournaments/${selectedId}/squad`),
                    api.get(`/tournaments/${selectedId}/stats`),
                ]);
                if (cancelled) return;
                setAwardSquads(Array.isArray(squadRes.data) ? squadRes.data : []);
                const stats = statsRes.data || {};
                setAwardStats(stats);
                // Suggestions only fill empty picks. The organiser still has to
                // confirm them by saving, and they are labelled "Official".
                const leader = stats.playerOfTournament?.leader?.playerId || stats.playerOfTournament?.rows?.[0]?.playerId || '';
                const used = new Set([leader].filter(Boolean));
                const pick = (id) => {
                    if (!id || used.has(id)) return '';
                    used.add(id);
                    return id;
                };
                const batter = pick(stats.topRunScorers?.[0]?.playerId);
                const bowler = pick(stats.topWicketTakers?.[0]?.playerId);
                const fielder = pick(stats.topFielders?.[0]?.playerId);
                const emerging = pick(
                    (stats.playerOfTournament?.rows || []).find((row) => !used.has(row.playerId))?.playerId,
                );
                setOfficialAwardsForm((prev) => {
                    const next = { ...prev, topPlayers: [...prev.topPlayers] };
                    if (!next.topPlayers[0] && leader) next.topPlayers[0] = leader;
                    if (!next.bestBatsman && batter) next.bestBatsman = batter;
                    if (!next.bestBowler && bowler) next.bestBowler = bowler;
                    if (!next.bestFielder && fielder) next.bestFielder = fielder;
                    if (!next.emergingPlayer && emerging) next.emergingPlayer = emerging;
                    return next;
                });
            } catch {
                if (!cancelled) setAwardSquads([]);
            }
        })();
        return () => { cancelled = true; };
    }, [tab, selectedId]);

    const awardPlayerOptions = useMemo(() => {
        const options = new Map();
        (awardSquads || []).forEach((squad) => {
            (squad?.players || []).forEach((player) => {
                if (player?._id && !options.has(String(player._id))) {
                    options.set(String(player._id), {
                        id: String(player._id),
                        name: player.name || 'Unnamed player',
                        team: squad?.team?.name || squad?.team?.shortName || 'Squad',
                    });
                }
            });
        });
        return [...options.values()];
    }, [awardSquads]);

    const tournamentTeams = useMemo(() => detail?.teams || [], [detail]);
    const awardPlayerName = (id) => awardPlayerOptions.find((p) => p.id === id)?.name || id;

    const statusOptions = useMemo(
        () => Array.from(new Set(fixtures.map((f) => f.status).filter(Boolean))),
        [fixtures],
    );

    const filteredFixtures = useMemo(
        () => fixtures.filter((f) => {
            if (filters.status && f.status !== filters.status) return false;
            if (filters.team) {
                const ids = (f.teams || []).map((t) => String(t?._id || t));
                if (!ids.includes(filters.team)) return false;
            }
            return true;
        }),
        [fixtures, filters],
    );

    const groupedFixtures = useMemo(() => {
        const groups = new Map();
        for (const f of filteredFixtures) {
            const round = f.round != null ? f.round : 1;
            const key = `${f.group || ''}::${round}`;
            if (!groups.has(key)) groups.set(key, { group: f.group || '', round, matches: [] });
            groups.get(key).matches.push(f);
        }
        return Array.from(groups.values()).sort(
            (a, b) => (a.group || '').localeCompare(b.group || '') || a.round - b.round,
        );
    }, [filteredFixtures]);

    const toggleTeam = (id) => {
        setForm((prev) => {
            const has = prev.teams.includes(id);
            return { ...prev, teams: has ? prev.teams.filter((t) => t !== id) : [...prev.teams, id] };
        });
    };

    const submitForm = async (e) => {
        e.preventDefault();
        try {
            const payload = {
                ...form,
                shortName: form.shortName || form.name.substring(0, 10).toUpperCase(),
            };
            if (editId) {
                await api.put(`/tournaments/${editId}`, payload);
                showToast('Tournament updated', 'success');
            } else {
                await api.post('/tournaments', payload);
                showToast('Tournament created', 'success');
            }
            setForm(emptyForm);
            setEditId(null);
            fetchTournaments();
        } catch (err) {
            showToast(err.response?.data?.message || 'Failed to save tournament', 'error');
        }
    };

    const startEdit = (t) => {
        setEditId(t._id);
        setForm({
            name: t.name || '',
            shortName: t.shortName || '',
            type: t.type || 'league',
            format: t.format || 'T20',
            startDate: t.startDate ? String(t.startDate).slice(0, 10) : '',
            endDate: t.endDate ? String(t.endDate).slice(0, 10) : '',
            venue: t.venue || '',
            teams: (t.teams || []).map((x) => String(x?._id || x)),
            pointsConfig: t.pointsConfig || { win: 2, tie: 1, noResult: 1 },
            rules: { twelfthManEnabled: t.rules?.twelfthManEnabled === true },
        });
    };

    const removeTournament = async (id) => {
        if (!window.confirm('Delete this tournament, its fixtures, and all of its photos and articles?')) return;
        try {
            await api.delete(`/tournaments/${id}`);
            showToast('Tournament deleted', 'success');
            if (selectedId === id) setSelectedId(null);
            fetchTournaments();
        } catch (err) {
            showToast(err.response?.data?.message || 'Failed to delete', 'error');
        }
    };

    const previewFixtures = async () => {
        try {
            const res = await api.post(`/tournaments/${selectedId}/fixtures/preview`, fixtureOpts);
            setPreview(res.data.preview || null);
            showToast('Preview ready', 'success');
        } catch (err) {
            showToast(err.response?.data?.message || 'Preview failed', 'error');
        }
    };

    const applyFixtures = async () => {
        try {
            const res = await api.post(`/tournaments/${selectedId}/fixtures/apply`, fixtureOpts);
            showToast(res.data.message || 'Fixtures applied', 'success');
            setPreview(null);
            loadDetail(selectedId);
        } catch (err) {
            showToast(err.response?.data?.message || 'Apply failed', 'error');
        }
    };

    const createManualFixture = async () => {
        try {
            const payload = { ...manual };
            // Round is optional for a knockout fixture — let the server derive it
            // from the stage instead of forcing every fixture to "round 1".
            if (manual.round === '' || manual.round == null) delete payload.round;
            else payload.round = Number(manual.round);
            await api.post(`/tournaments/${selectedId}/matches`, payload);
            showToast('Fixture added', 'success');
            setManual({ team1: '', team2: '', startTime: '', round: '', group: '', stage: '', stageLabel: '' });
            loadDetail(selectedId);
        } catch (err) {
            showToast(err.response?.data?.message || 'Failed to add fixture', 'error');
        }
    };

    const saveGroups = async () => {
        const byName = {};
        Object.entries(groupAssign).forEach(([teamId, name]) => {
            const key = (name || '').trim();
            if (!key) return;
            byName[key] = byName[key] || [];
            byName[key].push(teamId);
        });
        const groups = Object.entries(byName).map(([name, teams]) => ({ name, teams }));
        if (!groups.length) {
            showToast('Assign at least one team to a group', 'error');
            return;
        }
        try {
            await api.post(`/tournaments/${selectedId}/groups`, { groups });
            showToast('Groups saved', 'success');
            loadDetail(selectedId);
        } catch (err) {
            showToast(err.response?.data?.message || 'Failed to save groups', 'error');
        }
    };

    const recomputePoints = async () => {
        try {
            await api.post('/tournaments/update-points', { tournamentId: selectedId });
            showToast('Points table recomputed', 'success');
            loadDetail(selectedId);
        } catch (err) {
            showToast(err.response?.data?.message || 'Recompute failed', 'error');
        }
    };

    const saveAwards = async () => {
        try {
            const res = await api.put(`/tournaments/${selectedId}/awards`, awardsForm);
            showToast(res.data?.message || 'Awards saved', 'success');
            loadDetail(selectedId);
        } catch (err) {
            const errors = err.response?.data?.errors;
            const firstFieldError = errors && Object.values(errors)[0];
            showToast(firstFieldError || err.response?.data?.message || 'Failed to save awards', 'error');
        }
    };

    const setPodiumPlace = (index, value) => {
        setOfficialAwardsForm((form) => {
            const next = [...form.topPlayers];
            if (value) {
                next[index] = value;
            } else {
                // Clearing a place closes the gap: 2nd becomes 1st, 3rd becomes
                // 2nd. The server also refuses a podium with a skipped place.
                next.splice(index, 1);
                next.push('');
            }
            return { ...form, topPlayers: next.slice(0, 3) };
        });
    };

    const setOfficialCitation = (key, value) => {
        setOfficialAwardsForm((form) => ({
            ...form,
            citations: { ...form.citations, [key]: value },
        }));
    };

    const setCustomAward = (index, field, value) => {
        setOfficialAwardsForm((form) => {
            const customAwards = [...form.customAwards];
            customAwards[index] = { ...customAwards[index], [field]: value };
            return { ...form, customAwards };
        });
    };

    const addCustomAward = () => {
        setOfficialAwardsForm((form) => {
            if (form.customAwards.length >= 10) return form;
            return { ...form, customAwards: [...form.customAwards, { title: '', player: '', citation: '' }] };
        });
    };

    const removeCustomAward = (index) => {
        setOfficialAwardsForm((form) => ({
            ...form,
            customAwards: form.customAwards.filter((_, i) => i !== index),
        }));
    };

    const saveOfficialAwards = async () => {
        try {
            const res = await api.put(`/tournaments/${selectedId}/official-awards`, officialAwardsForm);
            showToast(res.data?.message || 'Official awards saved', 'success');
            loadDetail(selectedId);
        } catch (err) {
            const errors = err.response?.data?.errors;
            const firstFieldError = errors && Object.values(errors)[0];
            showToast(firstFieldError || err.response?.data?.message || 'Failed to save official awards', 'error');
        }
    };

    const matchAction = async (matchId, action) => {
        try {
            if (action === 'abandon') {
                if (!window.confirm('Abandon this match?')) return;
                await api.post(`/matches/${matchId}/abandon`, {});
            } else if (action === 'postpone') {
                const reason = window.prompt('Reason for postponing?') || '';
                await api.post(`/matches/${matchId}/postpone`, { reason });
            } else if (action === 'reschedule') {
                const when = window.prompt('New date-time (ISO, e.g. 2026-10-11T09:00)');
                if (!when) return;
                await api.post(`/matches/${matchId}/reschedule`, { startAt: when });
            }
            showToast('Match updated', 'success');
            loadDetail(selectedId);
        } catch (err) {
            showToast(err.response?.data?.message || 'Action failed', 'error');
        }
    };

    const renderFixtures = () => (
        <div className="space-y-6">
            <div className="bg-muted rounded-xl p-4 border border-border">
                <h4 className="font-bold text-foreground mb-3">Auto-generate fixtures</h4>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-3">
                    <select
                        aria-label="Fixture format"
                        className={inputCls}
                        value={fixtureOpts.format}
                        onChange={(e) => setFixtureOpts({ ...fixtureOpts, format: e.target.value })}
                    >
                        {FIXTURE_FORMATS.map((f) => (
                            <option key={f.value} value={f.value}>{f.label}</option>
                        ))}
                    </select>
                    <input
                        type="datetime-local"
                        aria-label="First fixture starts"
                        className={inputCls}
                        value={fixtureOpts.startAt}
                        onChange={(e) => setFixtureOpts({ ...fixtureOpts, startAt: e.target.value })}
                    />
                    <input aria-label="Gap hours"
                        type="number"
                        min="1"
                        className={inputCls}
                        placeholder="Gap hours"
                        value={fixtureOpts.gapHours}
                        onChange={(e) => setFixtureOpts({ ...fixtureOpts, gapHours: e.target.value })}
                    />
                    <input
                        className={inputCls}
                        placeholder="Venue (optional)"
                        value={fixtureOpts.venue}
                        onChange={(e) => setFixtureOpts({ ...fixtureOpts, venue: e.target.value })}
                    />
                </div>
                <div className="flex gap-2">
                    <button className={btnGhost} onClick={previewFixtures}>Preview</button>
                    <button className={btnPrimary} onClick={applyFixtures}>Apply</button>
                </div>
                {preview && (
                    <p className="text-sm text-muted-foreground mt-3">
                        {preview.format}: {preview.totalMatches} concrete match(es), {preview.tbdMatches} TBD
                        {preview.warnings?.length ? ` — ${preview.warnings.join(' ')}` : ''}
                    </p>
                )}
            </div>

            <div className="bg-muted rounded-xl p-4 border border-border">
                <h4 className="font-bold text-foreground mb-3">Add a fixture manually</h4>
                <div className="grid grid-cols-1 md:grid-cols-5 gap-3 mb-3">
                    <select aria-label="Manual fixture team A" className={inputCls} value={manual.team1} onChange={(e) => setManual({ ...manual, team1: e.target.value })}>
                        <option value="">Team A</option>
                        {tournamentTeams.map((t) => (
                            <option key={t._id} value={t._id}>{teamName(t)}</option>
                        ))}
                    </select>
                    <select aria-label="Manual fixture team B" className={inputCls} value={manual.team2} onChange={(e) => setManual({ ...manual, team2: e.target.value })}>
                        <option value="">Team B</option>
                        {tournamentTeams.map((t) => (
                            <option key={t._id} value={t._id}>{teamName(t)}</option>
                        ))}
                    </select>
                    <input type="datetime-local" aria-label="Manual fixture date" className={inputCls} value={manual.startTime} onChange={(e) => setManual({ ...manual, startTime: e.target.value })} />
                    <input type="number" min="1" aria-label="Manual fixture round" className={inputCls} placeholder="Round" value={manual.round} onChange={(e) => setManual({ ...manual, round: e.target.value })} />
                    <input className={inputCls} aria-label="Manual fixture group" placeholder="Group (optional)" value={manual.group} onChange={(e) => setManual({ ...manual, group: e.target.value })} />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-5 gap-3 mb-3">
                    <select aria-label="Manual fixture stage" className={inputCls} value={manual.stage} onChange={(e) => setManual({ ...manual, stage: e.target.value })}>
                        <option value="">Stage (league / group)</option>
                        <option value="quarter_final">Quarter-final</option>
                        <option value="semi_final">Semi-final</option>
                        <option value="final">Final</option>
                        <option value="third_place">Third-place</option>
                    </select>
                    <input className={inputCls} aria-label="Manual fixture stage label" placeholder="Slot label (QF1, SF2, Final)" value={manual.stageLabel} onChange={(e) => setManual({ ...manual, stageLabel: e.target.value })} />
                </div>
                <p className="text-sm text-muted-foreground mb-3">
                    Leave the date empty for a TBD fixture. A semi-final may only be drawn from quarter-final winners and the final from semi-final winners.
                </p>
                <button className={btnPrimary} onClick={createManualFixture} disabled={!manual.team1 || !manual.team2}>Add fixture</button>
            </div>

            {fixtures.length === 0 ? (
                <p className="text-muted-foreground">No fixtures yet.</p>
            ) : (
                <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <select aria-label="Filter fixtures by status" className={inputCls} value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
                            <option value="">All statuses</option>
                            {statusOptions.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                        <select aria-label="Filter fixtures by team" className={inputCls} value={filters.team} onChange={(e) => setFilters({ ...filters, team: e.target.value })}>
                            <option value="">All teams</option>
                            {tournamentTeams.map((t) => <option key={t._id} value={t._id}>{teamName(t)}</option>)}
                        </select>
                        <button className={btnGhost} onClick={() => setFilters({ status: '', team: '' })}>Clear filters</button>
                    </div>

                    {groupedFixtures.length === 0 ? (
                        <p className="text-muted-foreground">No fixtures match these filters.</p>
                    ) : groupedFixtures.map((grp) => (
                        <div key={`${grp.group}-${grp.round}`}>
                            <h5 className="font-bold text-sm capitalize text-muted-foreground mb-2">
                                {grp.group ? `Group ${grp.group} · ` : ''}Round {grp.round}
                            </h5>
                            <div className="space-y-3">
                                {grp.matches.map((m) => (
                                    <div key={m._id} className="bg-card rounded-xl p-4 border border-border">
                                        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                                            <div>
                                                <p className="font-bold text-foreground">
                                                    {teamName(m.teams?.[0])} vs {teamName(m.teams?.[1])}
                                                </p>
                                                <p className="text-sm text-muted-foreground">{fmtDate(m.startAt)} · {m.venue || 'Venue TBD'}</p>
                                                <span className="inline-block mt-1 text-sm font-bold capitalize text-muted-foreground">{m.status}</span>
                                            </div>
                                            <div className="flex flex-wrap gap-2">
                                                <Link className={btnPrimary} to={`/admin/score/${m._id}`}>Open scoring</Link>
                                                <button className={btnGhost} onClick={() => matchAction(m._id, 'reschedule')}>Reschedule</button>
                                                <button className={btnGhost} onClick={() => matchAction(m._id, 'postpone')}>Postpone</button>
                                                <button className={btnGhost} onClick={() => matchAction(m._id, 'abandon')}>Abandon</button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );

    const renderPoints = () => (
        <div className="space-y-3">
            <button className={btnPrimary} onClick={recomputePoints}>Recompute points</button>
            <div className="overflow-x-auto">
                <table className="w-full text-sm">
                    <thead>
                        <tr className="bg-muted text-foreground">
                            <th className="px-4 py-3 text-left">Pos</th>
                            <th className="px-4 py-3 text-left">Team</th>
                            <th className="px-4 py-3 text-center">M</th>
                            <th className="px-4 py-3 text-center">W</th>
                            <th className="px-4 py-3 text-center">L</th>
                            <th className="px-4 py-3 text-center">T</th>
                            <th className="px-4 py-3 text-center">NRR</th>
                            <th className="px-4 py-3 text-center">PTS</th>
                        </tr>
                    </thead>
                    <tbody>
                        {(detail?.pointsTable || []).map((row, idx) => (
                            <tr key={String(row.team?._id || row.team || idx)} className="border-b border-border hover:bg-accent">
                                <td className="px-4 py-3 font-bold">{idx + 1}</td>
                                <td className="px-4 py-3 font-bold text-foreground">{teamName(row.team)}</td>
                                <td className="px-4 py-3 text-center">{row.matchesPlayed}</td>
                                <td className="px-4 py-3 text-center">{row.won}</td>
                                <td className="px-4 py-3 text-center">{row.lost}</td>
                                <td className="px-4 py-3 text-center">{row.tied}</td>
                                <td className="px-4 py-3 text-center">{Number(row.netRunRate || 0).toFixed(3)}</td>
                                <td className="px-4 py-3 text-center font-bold">{row.points}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );

    const renderGroups = () => (
        <div className="space-y-3">
            <p className="text-sm text-muted-foreground">Type a group name (A, B, ...) next to each team, then save.</p>
            {tournamentTeams.map((t) => (
                <div key={t._id} className="flex items-center gap-3">
                    <span className="flex-1 font-bold text-foreground">{teamName(t)}</span>
                    <input
                        className={`${inputCls} max-w-[140px]`}
                        placeholder="Group"
                        value={groupAssign[t._id] || ''}
                        onChange={(e) => setGroupAssign({ ...groupAssign, [t._id]: e.target.value })}
                    />
                </div>
            ))}
            <button className={btnPrimary} onClick={saveGroups}>Save groups</button>
        </div>
    );

    const renderAwards = () => (
        <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
                Set the end-of-tournament honours. Choose &ldquo;Not awarded&rdquo; to clear one.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1 text-sm font-bold text-muted-foreground">
                    Champion
                    <select
                        aria-label="Tournament champion"
                        className={inputCls}
                        value={awardsForm.winner}
                        onChange={(e) => setAwardsForm({ ...awardsForm, winner: e.target.value })}
                    >
                        <option value="">Not awarded</option>
                        {tournamentTeams.map((t) => <option key={t._id} value={t._id}>{teamName(t)}</option>)}
                    </select>
                </label>
                <label className="flex flex-col gap-1 text-sm font-bold text-muted-foreground">
                    Runner-up
                    <select
                        aria-label="Tournament runner-up"
                        className={inputCls}
                        value={awardsForm.runnerUp}
                        onChange={(e) => setAwardsForm({ ...awardsForm, runnerUp: e.target.value })}
                    >
                        <option value="">Not awarded</option>
                        {tournamentTeams.map((t) => <option key={t._id} value={t._id}>{teamName(t)}</option>)}
                    </select>
                </label>
                <label className="flex flex-col gap-1 text-sm font-bold text-muted-foreground">
                    Player of the Tournament
                    <select
                        aria-label="Player of the tournament"
                        className={inputCls}
                        value={awardsForm.playerOfTournament}
                        onChange={(e) => setAwardsForm({ ...awardsForm, playerOfTournament: e.target.value })}
                    >
                        <option value="">Not awarded</option>
                        {awardPlayerOptions.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.team})</option>)}
                    </select>
                </label>
                <label className="flex flex-col gap-1 text-sm font-bold text-muted-foreground">
                    Best Batsman
                    <select
                        aria-label="Best batsman"
                        className={inputCls}
                        value={awardsForm.bestBatsman}
                        onChange={(e) => setAwardsForm({ ...awardsForm, bestBatsman: e.target.value })}
                    >
                        <option value="">Not awarded</option>
                        {awardPlayerOptions.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.team})</option>)}
                    </select>
                </label>
                <label className="flex flex-col gap-1 text-sm font-bold text-muted-foreground">
                    Best Bowler
                    <select
                        aria-label="Best bowler"
                        className={inputCls}
                        value={awardsForm.bestBowler}
                        onChange={(e) => setAwardsForm({ ...awardsForm, bestBowler: e.target.value })}
                    >
                        <option value="">Not awarded</option>
                        {awardPlayerOptions.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.team})</option>)}
                    </select>
                </label>
            </div>
            {awardPlayerOptions.length === 0 && (
                <p className="text-sm text-muted-foreground">
                    No squads have been imported for this tournament, so the player awards will stay empty.
                </p>
            )}
            <button className={btnPrimary} onClick={saveAwards}>Save awards</button>

            <div className="border-t border-border pt-5 mt-2 space-y-4">
                <div>
                    <h3 className="text-sm font-bold text-foreground">Official awards</h3>
                    <p className="text-sm text-muted-foreground mt-1">
                        Organiser-confirmed honours. Empty picks are suggested from the tournament stats, but the final choice is
                        yours and is labelled &ldquo;Official&rdquo; on the public page. They never change points or ranking order
                        and stay private until you publish them.
                    </p>
                </div>
                <div>
                    <p className="text-sm font-bold text-muted-foreground mb-2">Official Top 3 podium</p>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {['1st', '2nd', '3rd'].map((place, index) => (
                            <div key={place} className="flex flex-col gap-1 text-sm font-bold text-muted-foreground">
                                <label htmlFor={`official-place-${index}`}>{place} place</label>
                                <div className="flex gap-2">
                                    <select
                                        id={`official-place-${index}`}
                                        aria-label={`Official ${place} place`}
                                        className={`${inputCls} flex-1`}
                                        value={officialAwardsForm.topPlayers[index] || ''}
                                        onChange={(e) => setPodiumPlace(index, e.target.value)}
                                    >
                                        <option value="">Not awarded</option>
                                        {awardPlayerOptions.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.team})</option>)}
                                    </select>
                                    <button
                                        type="button"
                                        aria-label={`Clear official ${place} place`}
                                        className="px-3 py-2 rounded-lg border border-border text-sm font-bold text-muted-foreground hover:bg-accent"
                                        onClick={() => setPodiumPlace(index, '')}
                                    >
                                        Clear
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-3">
                        <p className="text-sm text-muted-foreground">
                            The 1st-place pick is the official Player of the Tournament. Leave 2nd and 3rd empty for a one-player podium.
                        </p>
                        <input
                            className={`${inputCls} max-w-xs`}
                            aria-label="Official player of the tournament citation"
                            maxLength={200}
                            placeholder="Citation (optional)"
                            value={officialAwardsForm.citations.playerOfTournament || ''}
                            onChange={(e) => setOfficialCitation('playerOfTournament', e.target.value)}
                        />
                    </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {[
                        ['bestBatsman', 'Official Best Batter', 'Official best batsman', 'bestBatsman'],
                        ['bestBowler', 'Official Best Bowler', 'Official best bowler', 'bestBowler'],
                        ['bestFielder', 'Official Best Fielder / Wicketkeeper', 'Official best fielder', 'bestFielder'],
                        ['emergingPlayer', 'Official Emerging Player', 'Official emerging player', 'emergingPlayer'],
                    ].map(([field, label, ariaLabel, citationKey]) => {
                        const suggestedId = awardStats?.officialAwards?.[field]?.playerId
                            || (field === 'bestBatsman' ? awardStats?.topRunScorers?.[0]?.playerId : null)
                            || (field === 'bestBowler' ? awardStats?.topWicketTakers?.[0]?.playerId : null)
                            || (field === 'bestFielder' ? awardStats?.topFielders?.[0]?.playerId : null)
                            || (field === 'emergingPlayer' ? awardStats?.playerOfTournament?.rows?.[0]?.playerId : null);
                        return (
                            <div key={field} className="rounded-lg border border-border p-3 space-y-2">
                                <label htmlFor={`official-${field}`} className="text-sm font-bold text-muted-foreground">{label}</label>
                                <div className="flex gap-2">
                                    <select
                                        id={`official-${field}`}
                                        aria-label={ariaLabel}
                                        className={`${inputCls} flex-1`}
                                        value={officialAwardsForm[field]}
                                        onChange={(e) => setOfficialAwardsForm({ ...officialAwardsForm, [field]: e.target.value })}
                                    >
                                        <option value="">Not awarded</option>
                                        {awardPlayerOptions.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.team})</option>)}
                                    </select>
                                    <button
                                        type="button"
                                        aria-label={`Clear ${label.toLowerCase()}`}
                                        className="px-3 py-2 rounded-lg border border-border text-sm font-bold text-muted-foreground hover:bg-accent"
                                        onClick={() => setOfficialAwardsForm({ ...officialAwardsForm, [field]: '' })}
                                    >
                                        Clear
                                    </button>
                                </div>
                                <input
                                    className={inputCls}
                                    aria-label={`${label} citation`}
                                    maxLength={200}
                                    placeholder="Short citation (optional)"
                                    value={officialAwardsForm.citations[citationKey] || ''}
                                    onChange={(e) => setOfficialCitation(citationKey, e.target.value)}
                                />
                                {suggestedId && suggestedId !== officialAwardsForm[field] ? (
                                    <button
                                        type="button"
                                        className="text-sm font-bold text-link hover:underline"
                                        aria-label={`Use stats suggestion for ${label}`}
                                        onClick={() => setOfficialAwardsForm({ ...officialAwardsForm, [field]: suggestedId })}
                                    >
                                        Suggested from stats: {awardPlayerName(suggestedId)} — use this
                                    </button>
                                ) : null}
                            </div>
                        );
                    })}
                    <label className="flex flex-col gap-1 text-sm font-bold text-muted-foreground md:col-span-2">
                        Note (optional)
                        <textarea
                            aria-label="Official awards note"
                            className={`${inputCls} min-h-[70px]`}
                            maxLength={500}
                            placeholder="e.g. Presented at the final ceremony"
                            value={officialAwardsForm.note}
                            onChange={(e) => setOfficialAwardsForm({ ...officialAwardsForm, note: e.target.value })}
                        />
                    </label>
                </div>
                <div className="rounded-lg border border-border p-3 space-y-3">
                    <p className="text-sm font-bold text-muted-foreground">Custom awards</p>
                    {officialAwardsForm.customAwards.map((award, index) => (
                        <div key={index} className="grid grid-cols-1 md:grid-cols-[1fr_1fr_1fr_auto] gap-2 items-end">
                            <input
                                className={inputCls}
                                aria-label={`Custom award ${index + 1} title`}
                                maxLength={60}
                                placeholder="Award title"
                                value={award.title}
                                onChange={(e) => setCustomAward(index, 'title', e.target.value)}
                            />
                            <select
                                className={inputCls}
                                aria-label={`Custom award ${index + 1} player`}
                                value={award.player}
                                onChange={(e) => setCustomAward(index, 'player', e.target.value)}
                            >
                                <option value="">Select player</option>
                                {awardPlayerOptions.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.team})</option>)}
                            </select>
                            <input
                                className={inputCls}
                                aria-label={`Custom award ${index + 1} citation`}
                                maxLength={200}
                                placeholder="Citation (optional)"
                                value={award.citation}
                                onChange={(e) => setCustomAward(index, 'citation', e.target.value)}
                            />
                            <button
                                type="button"
                                aria-label={`Remove custom award ${index + 1}`}
                                className="px-3 py-2 rounded-lg border border-destructive/40 text-sm font-bold text-destructive hover:bg-destructive/10"
                                onClick={() => removeCustomAward(index)}
                            >
                                Remove
                            </button>
                        </div>
                    ))}
                    <button
                        type="button"
                        className={btnGhost}
                        aria-label="Add custom award"
                        disabled={officialAwardsForm.customAwards.length >= 10}
                        onClick={addCustomAward}
                    >
                        Add custom award
                    </button>
                </div>
                <label className="flex items-start gap-2 text-sm text-muted-foreground">
                    <input
                        type="checkbox"
                        aria-label="Publish official awards"
                        className="mt-0.5"
                        disabled={detail?.status !== 'completed'}
                        checked={officialAwardsForm.published}
                        onChange={(e) => setOfficialAwardsForm({ ...officialAwardsForm, published: e.target.checked })}
                    />
                    <span>
                        Publish on the public tournament page. Only available when the tournament status is completed.
                    </span>
                </label>
                <button className={btnPrimary} onClick={saveOfficialAwards}>Save official awards</button>
            </div>
        </div>
    );

    return (
        <div className="min-w-0">
            <h1 className="text-4xl lg:text-5xl font-bold text-foreground mb-8">Tournament Management</h1>

            <div className="bg-card rounded-xl border border-border p-6 mb-8">
                <h2 className="text-2xl font-bold text-foreground mb-4">{editId ? 'Edit Tournament' : 'Create New Tournament'}</h2>
                <form onSubmit={submitForm} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <input className={inputCls} placeholder="Tournament Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                    <input className={inputCls} placeholder="Short Name" value={form.shortName} onChange={(e) => setForm({ ...form, shortName: e.target.value })} />
                    <select aria-label="Tournament type" className={inputCls} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                        {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                    <select aria-label="Tournament format" className={inputCls} value={form.format} onChange={(e) => setForm({ ...form, format: e.target.value })}>
                        {FORMATS.map((f) => <option key={f} value={f}>{f}</option>)}
                    </select>
                    <input type="date" aria-label="Start date" title="Start date" className={inputCls} value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} required />
                    <input type="date" aria-label="End date" title="End date" className={inputCls} value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} required />
                    <input className={inputCls} placeholder="Venue" value={form.venue} onChange={(e) => setForm({ ...form, venue: e.target.value })} />
                    <label className="flex items-center gap-2 text-sm font-bold text-muted-foreground">
                        <input
                            type="checkbox"
                            checked={form.rules?.twelfthManEnabled === true}
                            onChange={(e) => setForm({ ...form, rules: { twelfthManEnabled: e.target.checked } })}
                        />
                        12th Man (this tournament)
                    </label>
                    <div className="flex gap-2">
                        <button type="submit" className={btnPrimary}>{editId ? 'Update' : 'Create'}</button>
                        {editId && (
                            <button type="button" className={btnGhost} onClick={() => { setEditId(null); setForm(emptyForm); }}>Cancel</button>
                        )}
                    </div>
                    <div className="md:col-span-2 lg:col-span-4">
                        <p className="text-sm font-bold capitalize text-muted-foreground mb-2">Teams ({form.teams.length} selected)</p>
                        <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
                            {allTeams.map((t) => {
                                const active = form.teams.includes(t._id);
                                return (
                                    <button
                                        type="button"
                                        key={t._id}
                                        onClick={() => toggleTeam(t._id)}
                                        className={`px-3 py-1 rounded-lg text-sm font-bold border ${active ? 'bg-link text-link-foreground border-link' : 'bg-card text-muted-foreground border-border'}`}
                                    >
                                        {teamName(t)}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </form>
            </div>

            <div className="bg-card rounded-xl border border-border p-6 mb-8">
                <h2 className="text-2xl font-bold text-foreground mb-4">Tournaments</h2>
                {loading ? (
                    <p className="text-muted-foreground">Loading...</p>
                ) : tournaments.length === 0 ? (
                    <p className="text-muted-foreground">No tournaments yet.</p>
                ) : (
                    <div className="space-y-3">
                        {tournaments.map((t) => (
                            <div key={t._id} className="flex flex-col md:flex-row md:items-center justify-between gap-3 border border-border rounded-xl p-4">
                                <div>
                                    <p className="font-bold text-foreground">{t.name}</p>
                                    <p className="text-sm text-muted-foreground">{t.type} · {t.format} · {t.venue || 'Venue TBD'}</p>
                                    <p className="text-sm text-muted-foreground">{fmtDate(t.startDate)} – {fmtDate(t.endDate)}</p>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    <button className={btnPrimary} onClick={() => setSelectedId(t._id)}>Manage</button>
                                    <Link className={btnGhost} to={`/admin/tournaments/${t._id}/content`}>Content</Link>
                                    <button className={btnGhost} onClick={() => startEdit(t)}>Edit</button>
                                    <button className={btnGhost} onClick={() => removeTournament(t._id)}>Delete</button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {selectedId && detail && (
                <div className="bg-card rounded-xl border border-border p-6">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-2xl font-bold text-foreground">{detail.name}</h2>
                        <button className={btnGhost} onClick={() => setSelectedId(null)}>Close</button>
                    </div>
                    <div className="flex border-b border-border mb-4">
                        {['fixtures', 'points', 'groups', 'awards'].map((name) => (
                            <button
                                key={name}
                                onClick={() => setTab(name)}
                                className={`px-6 py-3 font-bold text-sm capitalize ${tab === name ? 'bg-link text-link-foreground' : 'text-muted-foreground hover:bg-accent'}`}
                            >
                                {{ fixtures: 'Fixtures', points: 'Points Table', groups: 'Groups', awards: 'Awards' }[name]}
                            </button>
                        ))}
                    </div>
                    {tab === 'fixtures' && renderFixtures()}
                    {tab === 'points' && renderPoints()}
                    {tab === 'groups' && renderGroups()}
                    {tab === 'awards' && renderAwards()}
                </div>
            )}
        </div>
    );
}
