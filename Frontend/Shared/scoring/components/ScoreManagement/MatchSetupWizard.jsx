import React from 'react';
import ImpactPlayerSetup from './ImpactPlayerSetup';
import { useScoringAdapters } from '../../ScoringAdapters';
import { HelpButton } from '../../../ui/patterns/HelpButton';
import { playersPerSide } from '../../utils/sideSize';

const FORMATS = [
  { value: 'Tape Ball', label: 'Tape Ball', overs: 8, maxBowlerOvers: null, powerplayDefault: false, powerplayOvers: 2 },
  { value: 'T10', label: 'T10 (10 Overs)', overs: 10, maxBowlerOvers: 2, powerplayDefault: true, powerplayOvers: 3 },
  { value: 'T20', label: 'T20 (20 Overs)', overs: 20, maxBowlerOvers: 4, powerplayDefault: true, powerplayOvers: 6 },
  { value: 'ODI', label: 'One Day (50 Overs)', overs: 50, maxBowlerOvers: 10, powerplayDefault: true, powerplayOvers: 10 },
  { value: 'Test', label: 'Test (No Over Limit)', overs: 90, maxBowlerOvers: null, powerplayDefault: false, powerplayOvers: 0 },
  { value: 'Super Over', label: 'Super Over (Tiebreaker)', overs: 1, maxBowlerOvers: 1, powerplayDefault: false, powerplayOvers: 0 },
];

const idOf = (value) => String(value?._id || value || '');

const MatchSetupWizard = ({
    wizardStep,
    selectedMatch,
    setSelectedMatch,
    setupState,
    setSetupState,
    setWizardStep,
    handleSavePlayingXI,
    handleContinueToToss,
    handleSaveToss,
    handleSaveOpeners,
    handleSaveFormat,
    onBackToBreak,
    matchSquads,
    matchSquadsLoading = false,
    matchSquadsError = '',
    onRetryLoadSquads,
    twelfthManRule,
    battingXI,
    bowlingXI,
    allowFormatEdit = true,
    allowRuleEdit = true,
    allowSquadSetup = true,
}) => {
    const { api } = useScoringAdapters();
    const selectedFormat = FORMATS.find(f => f.value === setupState.matchFormat) || FORMATS[2];
    const ppEnabled = setupState.powerplayEnabled ?? selectedFormat.powerplayDefault;
    const ppOvers = setupState.powerplayOvers ?? selectedFormat.powerplayOvers;
    const [search, setSearch] = React.useState({ 0: '', 1: '' });
    const [roleNotice, setRoleNotice] = React.useState('');

    // Per-match "12th Man" override (rules.twelfthManEnabled). null means inherit
    // from the tournament; here we set an explicit per-match value.
    const [ruleSaving, setRuleSaving] = React.useState(false);
    const [ruleError, setRuleError] = React.useState('');
    const aiCommentaryOn = selectedMatch?.useAiCommentary === true;
    const toggleAiCommentary = async () => {
        if (!selectedMatch?._id) return;
        try {
            const res = await api.patch(`/matches/${selectedMatch._id}/ai-commentary`, {
                useAiCommentary: !aiCommentaryOn,
            });
            const updated = res.data?.match || res.data;
            if (updated) setSelectedMatch((m) => ({ ...(m || {}), ...updated }));
        } catch (error) {
            setRuleError(error.response?.data?.message || error.message || 'Could not update AI commentary.');
        }
    };
    const matchRule = selectedMatch?.rules?.twelfthManEnabled;
    const twelfthManOn = matchRule === null || matchRule === undefined
        ? twelfthManRule?.scopedEnabled === true
        : matchRule === true;
    const toggleTwelfthMan = async () => {
        if (!selectedMatch?._id) return;
        setRuleSaving(true);
        setRuleError('');
        try {
            const res = await api.put(`/matches/${selectedMatch._id}`, {
                rules: { twelfthManEnabled: !twelfthManOn },
            });
            const updated = res.data?.match || res.data;
            if (updated) setSelectedMatch(m => ({ ...(m || {}), ...updated, rules: updated.rules }));
        } catch (error) {
            setRuleError(error.response?.data?.message || error.message || 'Could not update the 12th Man rule.');
        } finally {
            setRuleSaving(false);
        }
    };

    const teamIds = [selectedMatch?.teams?.[0]?._id, selectedMatch?.teams?.[1]?._id];
    const selectedByTeam = [setupState.team1XI || [], setupState.team2XI || []];
    const twelfthByTeam = [setupState.team1TwelfthMan || '', setupState.team2TwelfthMan || ''];
    const superSubByTeam = [setupState.team1SuperSub || '', setupState.team2SuperSub || ''];
    const sideSize = playersPerSide(selectedMatch);
    const squadsForMatch = matchSquads?.matchId === idOf(selectedMatch?._id) ? matchSquads : null;
    const squadsReady = Boolean(
        squadsForMatch?.teams?.length &&
        teamIds.every((teamId) => {
            const row = squadsForMatch.teams.find((entry) => idOf(entry.team) === idOf(teamId));
            return Array.isArray(row?.squad) && row.squad.length >= sideSize;
        })
    );
    const bothXIComplete = selectedByTeam.every((xi) => xi.length === sideSize);
    const savedXIComplete = [0, 1].every((index) => {
        const teamId = teamIds[index];
        const entry = (selectedMatch?.playingXI || []).find((row) => idOf(row.team) === idOf(teamId));
        return (entry?.players || []).length === sideSize;
    });
    const selectedPlayersInSquads = squadsReady && teamIds.every((teamId, index) => {
        const row = squadsForMatch.teams.find((entry) => idOf(entry.team) === idOf(teamId));
        const available = new Set((row?.squad || []).map(idOf));
        return selectedByTeam[index].every((playerId) => available.has(idOf(playerId)));
    });
    const canSavePlayingXIs = selectedPlayersInSquads && bothXIComplete;
    const superSubEnabled = twelfthManRule?.enabled === true;

    const setTeamXI = (index, nextXI) => {
        setSetupState((state) => ({
            ...state,
            [index === 0 ? 'team1XI' : 'team2XI']: nextXI,
        }));
    };

    const setTeamSuperSub = (index, playerId) => {
        setSetupState((state) => ({
            ...state,
            [index === 0 ? 'team1SuperSub' : 'team2SuperSub']: playerId,
        }));
    };

    const setTeamTwelfthMan = (index, playerId) => {
        // Roles are exclusive: taking a player in one role clears the other.
        if (playerId && idOf(superSubByTeam[index]) === idOf(playerId)) setTeamSuperSub(index, '');
        setSetupState((state) => ({
            ...state,
            [index === 0 ? 'team1TwelfthMan' : 'team2TwelfthMan']: playerId,
        }));
    };

    const chooseSuperSub = (index, playerId) => {
        if (playerId && idOf(twelfthByTeam[index]) === idOf(playerId)) setTeamTwelfthMan(index, '');
        setTeamSuperSub(index, playerId);
    };

    const togglePlayer = (index, playerId) => {
        const current = selectedByTeam[index];
        const isSelected = current.some((id) => idOf(id) === idOf(playerId));
        if (!isSelected && current.length >= sideSize) return;
        const nextXI = isSelected
            ? current.filter((id) => idOf(id) !== idOf(playerId))
            : [...current, playerId];
        setTeamXI(index, nextXI);
        if (isSelected) return;

        // The XI wins: a player moved into it cannot also hold a reserve role.
        const removedRoles = [];
        if (idOf(twelfthByTeam[index]) === idOf(playerId)) {
            setTeamTwelfthMan(index, '');
            removedRoles.push('12th Man');
        }
        if (idOf(superSubByTeam[index]) === idOf(playerId)) {
            setTeamSuperSub(index, '');
            removedRoles.push('Super Sub');
        }
        if (removedRoles.length) {
            const squad = squadsForMatch?.teams?.find((row) => idOf(row.team) === idOf(teamIds[index]))?.squad || [];
            const name = squad.find((player) => idOf(player) === idOf(playerId))?.name || 'This player';
            setRoleNotice(removedRoles.map((role) =>
                `${name} was removed as ${role} because they are now in the Playing XI.`
            ).join(' '));
        }
    };

    return (
        <div className="min-h-screen bg-background text-foreground transition-colors duration-300 flex flex-col items-center justify-center p-3 sm:p-6 lg:p-8 overflow-x-hidden">
            <div className="w-full max-w-4xl bg-card rounded-xl border border-border p-4 sm:p-8 lg:p-16 relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-2 bg-link"></div>

                <div className="flex flex-col gap-4 sm:flex-row sm:justify-between sm:items-center mb-8 lg:mb-16">
                    <div className="space-y-2">
                        <h2 className="text-2xl sm:text-4xl lg:text-5xl font-bold font-raj leading-none">Match Setup Wizard</h2>
                        <p className="text-muted-foreground font-medium capitalize text-sm">
                            Step {wizardStep} of 4: {
                                wizardStep === 1 ? 'Match Format' :
                                wizardStep === 2 ? 'Playing XI' :
                                wizardStep === 3 ? 'Toss Result' : 'Openers'
                            }
                        </p>
                    </div>
                    <div className="flex items-center gap-2 self-start sm:self-auto">
                        <HelpButton topic="matchSetup" />
                        <button onClick={() => setSelectedMatch(null)} className="score-touch-btn text-sm font-bold text-muted-foreground hover:text-foreground border border-border px-4 sm:px-6 py-3 rounded-full">Exit Setup</button>
                    </div>
                </div>

                {wizardStep === 1 && allowFormatEdit && (
                    <div className="space-y-12">
                        <div className="space-y-6">
                            <h4 className="text-sm font-bold text-link pl-2">Match Format</h4>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {FORMATS.map(f => (
                                    <button
                                        key={f.value}
                                        onClick={() => {
                                            setSetupState(s => ({
                                                ...s,
                                                matchFormat: f.value,
                                                totalOvers: f.overs,
                                                powerplayEnabled: f.powerplayDefault,
                                                powerplayOvers: f.powerplayOvers,
                                            }));
                                        }}
                                        className={`p-4 sm:p-6 rounded-xl sm:rounded-xl border-2 text-left transition-all ${
                                            setupState.matchFormat === f.value
                                                ? 'bg-link/10 border-link'
                                                : 'bg-background border-border text-muted-foreground hover:border-border/80'
                                        }`}
                                    >
                                        <div className="font-bold text-lg">{f.label}</div>
                                        <div className="text-sm font-bold text-muted-foreground mt-1 capitalize">
                                            {f.overs} overs/innings
                                            {f.maxBowlerOvers ? ` - Max ${f.maxBowlerOvers} overs/bowler` : ' - No bowler limit'}
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {!['Test', 'Super Over'].includes(selectedFormat.value) && (
                            <div className="space-y-6 p-4 sm:p-8 rounded-xl sm:rounded-xl bg-black/5 dark:bg-white/5">
                                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                    <div>
                                        <h4 className="text-sm font-bold">Powerplay Overs</h4>
                                        <p className="text-sm font-bold text-muted-foreground mt-1">
                                            Fielding restrictions during first block of overs
                                        </p>
                                    </div>
                                    <label className="relative inline-flex items-center cursor-pointer">
                                        <input
                                            type="checkbox"
                                            aria-label="Powerplay"
                                            checked={ppEnabled}
                                            onChange={(e) => setSetupState(s => ({ ...s, powerplayEnabled: e.target.checked }))}
                                            className="sr-only peer"
                                        />
                                        <div className="w-11 h-6 bg-black/10 rounded-full peer peer-checked:bg-link after:content-[''] after:absolute after:top-0.5 after:start-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-full"></div>
                                    </label>
                                </div>
                                {ppEnabled && (
                                    <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                                        <span className="text-sm font-bold text-muted-foreground">Powerplay overs:</span>
                                        <input
                                            type="number"
                                            aria-label="Powerplay overs"
                                            min={1}
                                            max={Math.min(selectedFormat.overs, 10)}
                                            value={ppOvers}
                                            onChange={(e) => setSetupState(s => ({ ...s, powerplayOvers: Math.max(1, Math.min(selectedFormat.overs, Number(e.target.value)))}))}
                                            className="w-24 p-3 bg-background border border-border rounded-xl text-center font-bold text-lg outline-none focus:border-link"
                                        />
                                        <span className="text-sm font-bold text-muted-foreground">
                                            of {selectedFormat.overs} overs
                                        </span>
                                    </div>
                                )}
                            </div>
                        )}

                        {allowRuleEdit && (
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between p-4 sm:p-8 rounded-xl sm:rounded-xl bg-black/5 dark:bg-white/5">
                            <div>
                                <h4 className="text-sm font-bold">AI commentary (this match)</h4>
                                <p className="text-sm font-bold text-muted-foreground mt-1">
                                    AI commentary: {aiCommentaryOn ? 'ON' : 'OFF'} (applies to everyone scoring this match)
                                </p>
                            </div>
                            <label className="relative inline-flex items-center cursor-pointer">
                                <input
                                    type="checkbox"
                                    aria-label="AI commentary for this match"
                                    checked={aiCommentaryOn}
                                    onChange={toggleAiCommentary}
                                    className="sr-only peer"
                                />
                                <div className="w-11 h-6 bg-black/10 rounded-full peer peer-checked:bg-link after:content-[''] after:absolute after:top-0.5 after:start-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-full"></div>
                            </label>
                        </div>
                        )}
                        {allowRuleEdit && (
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between p-4 sm:p-8 rounded-xl sm:rounded-xl bg-black/5 dark:bg-white/5">
                            <div>
                                <h4 className="text-sm font-bold">12th Man (this match)</h4>
                                <p className="text-sm font-bold text-muted-foreground mt-1">
                                    Allow a team to swap its nominated 12th man in once. Also requires the platform master switch.
                                </p>
                            </div>
                            <label className="relative inline-flex items-center cursor-pointer">
                                <input
                                    type="checkbox"
                                    aria-label="12th man for this match"
                                    checked={twelfthManOn}
                                    disabled={ruleSaving}
                                    onChange={toggleTwelfthMan}
                                    className="sr-only peer"
                                />
                                <div className="w-11 h-6 bg-black/10 rounded-full peer peer-checked:bg-link after:content-[''] after:absolute after:top-0.5 after:start-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-full"></div>
                            </label>
                        </div>
                        )}
                        {ruleError && (
                            <p role="alert" className="text-sm font-semibold text-destructive">
                                {ruleError}
                            </p>
                        )}

                        <button
                            onClick={() => handleSaveFormat({
                                matchFormat: setupState.matchFormat,
                                totalOvers: setupState.totalOvers,
                                powerplayEnabled: ppEnabled,
                                powerplayOvers: ppEnabled ? ppOvers : 0,
                            })}
                            disabled={!setupState.matchFormat}
                            className={`score-touch-btn w-full py-4 sm:py-6 lg:py-8 rounded-xl font-bold font-raj text-lg sm:text-2xl tracking-tighter capitalize transition-all ${
                                setupState.matchFormat
                                    ? 'bg-link text-link-foreground'
                                    : 'bg-black/10 text-muted-foreground cursor-not-allowed'
                            }`}
                        >
                            Confirm Format & Continue
                        </button>
                    </div>
                )}

                {wizardStep === 2 && allowSquadSetup && (
                    <div className="space-y-8 sm:space-y-12">
                        <div className="rounded-xl border border-border bg-background p-4 sm:p-5">
                            <p className="text-sm font-bold text-link">Full squad selection</p>
                            <p className="mt-2 text-sm sm:text-sm text-muted-foreground font-semibold">
                                Pick exactly {sideSize} players per team, then nominate a 12th Man and a Super Sub
                                from the remaining squad. The list below is the complete competition squad for this match.
                            </p>
                        </div>

                        {!squadsReady && (
                            <div
                                role={matchSquadsError ? 'alert' : 'status'}
                                className="rounded-xl border border-warning/40 bg-warning-soft p-4 text-sm font-semibold text-warning"
                            >
                                {matchSquadsError
                                    ? `Could not load the complete squads: ${matchSquadsError}`
                                    : matchSquadsLoading
                                        ? 'Loading the complete tournament/event squads...'
                                        : `Complete squads of at least ${sideSize} players per team are required. Player selection is disabled until they load.`}
                                {!matchSquadsLoading && onRetryLoadSquads && (
                                    <button
                                        type="button"
                                        onClick={onRetryLoadSquads}
                                        className="ml-3 font-bold underline underline-offset-2"
                                    >
                                        Retry
                                    </button>
                                )}
                            </div>
                        )}

                        {squadsReady && <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-10">
                            {[0, 1].map(idx => {
                                const team = selectedMatch.teams?.[idx];
                                const teamId = team?._id;
                                const squadMeta = squadsForMatch.teams.find((row) => idOf(row.team) === idOf(teamId));
                                const squad = squadMeta?.squad || [];
                                const selected = selectedByTeam[idx];
                                const selectedIds = new Set(selected.map(idOf));
                                const query = (search[idx] || '').trim().toLowerCase();
                                const visibleSquad = query
                                    ? squad.filter((player) => String(player?.name || '').toLowerCase().includes(query))
                                    : squad;
                                const twelfthId = idOf(twelfthByTeam[idx]);
                                const superSubId = idOf(superSubByTeam[idx]);
                                const remaining = squad.filter((player) => !selectedIds.has(idOf(player)));
                                const twelfthOptions = remaining.filter((player) => idOf(player) !== superSubId);
                                const superSubOptions = remaining.filter((player) => idOf(player) !== twelfthId);
                                const canNominateTwelfth = selected.length === sideSize;
                                const sourceLabel = squadMeta?.squadSource === 'tournament'
                                    ? 'tournament'
                                    : squadMeta?.squadSource === 'event'
                                        ? 'event'
                                        : 'team';

                                return (
                                    <div key={idx} className="space-y-4 min-w-0">
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="min-w-0">
                                                <h4 className="text-sm font-bold capitalize text-link truncate">{team?.name} Squad</h4>
                                                <p className="mt-1 text-sm font-bold capitalize text-muted-foreground">
                                                    {squad.length} players available ({sourceLabel} squad)
                                                </p>
                                            </div>
                                            <span className={`shrink-0 rounded-full px-3 py-1 text-sm font-bold capitalize ${
                                                selected.length === sideSize
                                                    ? 'bg-success/5 text-success'
                                                    : 'bg-warning-soft text-warning'
                                            }`}>
                                                {selected.length} / {sideSize}
                                            </span>
                                        </div>

                                        <label className="block">
                                            <span className="sr-only">Search {team?.name} squad</span>
                                            <input
                                                type="search"
                                                value={search[idx] || ''}
                                                onChange={(e) => setSearch((prev) => ({ ...prev, [idx]: e.target.value }))}
                                                placeholder="Search player..."
                                                className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm font-bold text-foreground outline-none focus:border-link"
                                            />
                                        </label>

                                        <div
                                            className="max-h-[45vh] sm:max-h-[400px] overflow-y-auto overscroll-contain space-y-2 pr-1"
                                            role="group"
                                            aria-label={`${team?.name} full squad`}
                                        >
                                            {visibleSquad.length === 0 && (
                                                <p className="rounded-xl border border-dashed border-border p-4 text-center text-sm font-bold text-muted-foreground">
                                                    No players match this search.
                                                </p>
                                            )}
                                            {visibleSquad.map((player) => {
                                                const playerId = idOf(player);
                                                const isSelected = selectedIds.has(playerId);
                                                const isDisabled = !isSelected && selected.length >= sideSize;
                                                return (
                                                    <button
                                                        type="button"
                                                        key={playerId}
                                                        disabled={isDisabled}
                                                        aria-pressed={isSelected}
                                                        onClick={() => togglePlayer(idx, playerId)}
                                                        className={`w-full p-3.5 sm:p-4 rounded-xl border-2 text-left transition-all ${
                                                            isSelected
                                                                ? 'bg-link/10 border-link text-foreground'
                                                                : isDisabled
                                                                    ? 'bg-background border-border text-muted-foreground/50 cursor-not-allowed'
                                                                    : 'bg-background border-border text-muted-foreground hover:border-border/80'
                                                        }`}
                                                    >
                                                        <div className="flex items-center justify-between gap-2">
                                                            <div className="min-w-0">
                                                                <div className="font-bold truncate">{player?.name || `Player ${playerId}`}</div>
                                                                {(player?.playingRole || player?.role) && (
                                                                    <div className="text-sm font-bold capitalize text-muted-foreground mt-0.5">
                                                                        {player.playingRole || player.role}
                                                                    </div>
                                                                )}
                                                            </div>
                                                            <span className={`shrink-0 text-sm font-bold capitalize ${isSelected ? 'text-link' : 'text-muted-foreground'}`}>
                                                                {isSelected ? 'In XI' : isDisabled ? 'XI full' : 'Select'}
                                                            </span>
                                                        </div>
                                                    </button>
                                                );
                                            })}
                                        </div>

                                        <div className="rounded-xl border border-border bg-background p-4 space-y-2">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <p className="text-sm font-bold text-foreground">Reserve roles</p>
                                                {superSubEnabled ? (
                                                    <span className="rounded-full bg-success/5 px-2 py-0.5 text-sm font-bold capitalize text-success">
                                                        Super Sub enabled
                                                    </span>
                                                ) : (
                                                    <span className="rounded-full bg-muted-foreground/10 px-2 py-0.5 text-sm font-bold capitalize text-muted-foreground">
                                                        Reserve only
                                                    </span>
                                                )}
                                            </div>
                                            <label htmlFor={`twelfth-man-${idx}`} className="block text-sm font-bold capitalize text-muted-foreground">
                                                12th Man
                                                <select
                                                    id={`twelfth-man-${idx}`}
                                                    aria-label={`${team?.name} 12th Man`}
                                                    value={twelfthId}
                                                    disabled={!canNominateTwelfth}
                                                    onChange={(e) => setTeamTwelfthMan(idx, e.target.value)}
                                                    className="mt-1 w-full rounded-xl border border-border bg-card px-3 py-2 text-sm font-bold text-foreground outline-none focus:border-link disabled:opacity-50"
                                                >
                                                    <option value="">No 12th Man</option>
                                                    {twelfthOptions.map((player) => (
                                                        <option key={idOf(player)} value={idOf(player)}>
                                                            {player?.name || `Player ${idOf(player)}`}
                                                        </option>
                                                    ))}
                                                </select>
                                            </label>
                                            <label htmlFor={`super-sub-${idx}`} className="block text-sm font-bold capitalize text-muted-foreground">
                                                Super Sub
                                                <select
                                                    id={`super-sub-${idx}`}
                                                    aria-label={`${team?.name} Super Sub`}
                                                    value={superSubId}
                                                    disabled={!canNominateTwelfth}
                                                    onChange={(e) => chooseSuperSub(idx, e.target.value)}
                                                    className="mt-1 w-full rounded-xl border border-border bg-card px-3 py-2 text-sm font-bold text-foreground outline-none focus:border-link disabled:opacity-50"
                                                >
                                                    <option value="">No Super Sub</option>
                                                    {superSubOptions.map((player) => (
                                                        <option key={idOf(player)} value={idOf(player)}>
                                                            {player?.name || `Player ${idOf(player)}`}
                                                        </option>
                                                    ))}
                                                </select>
                                            </label>
                                            <p className="text-sm font-bold text-muted-foreground">
                                                {canNominateTwelfth
                                                    ? 'Both roles must be outside the XI and cannot be the same player. The 12th Man is the one used by the swap rule.'
                                                    : `Select exactly ${sideSize} players first — reserve roles must be outside the XI.`}
                                            </p>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>}

                        {roleNotice && (
                            <p role="status" aria-live="polite" className="rounded-xl border border-warning/40 bg-warning-soft p-3 text-sm font-bold text-warning">
                                {roleNotice}
                            </p>
                        )}

                        <div className="space-y-3">
                            <button
                                onClick={handleSavePlayingXI}
                                disabled={!canSavePlayingXIs}
                                className={`score-touch-btn w-full py-4 sm:py-6 lg:py-8 rounded-xl font-bold font-raj text-lg sm:text-2xl tracking-tighter capitalize transition-all ${
                                    canSavePlayingXIs
                                        ? 'bg-link text-link-foreground'
                                        : 'bg-black/10 text-muted-foreground cursor-not-allowed'
                                }`}
                            >
                                Save Playing XIs & reserve roles
                            </button>
                            {!canSavePlayingXIs && (
                                <p className="text-center text-sm font-bold capitalize text-warning">
                                    {!squadsReady
                                        ? 'Load both complete squads before saving.'
                                        : `Select exactly ${sideSize} players for both teams to continue.`}
                                </p>
                            )}
                            {savedXIComplete && squadsReady && (
                                <button
                                    onClick={handleContinueToToss}
                                    className="score-touch-btn w-full py-3 rounded-xl border border-border text-sm font-bold capitalize text-muted-foreground hover:text-foreground"
                                >
                                    Continue with saved XI to Toss
                                </button>
                            )}
                        </div>
                    </div>
                )}

                {wizardStep === 3 && allowSquadSetup && (
                    <div className="space-y-8 sm:space-y-12">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
                            <div className="space-y-4">
                                <label className="text-sm font-bold text-muted-foreground pl-4">Toss Winner</label>
                                <div className="grid grid-cols-1 gap-4">
                                    {selectedMatch.teams.map(t => (
                                        <button key={t._id} onClick={() => setSetupState(s => ({ ...s, tossWinner: t._id }))} className={`score-touch-btn p-4 sm:p-6 lg:p-8 rounded-xl sm:rounded-xl border-2 font-bold text-base sm:text-xl font-raj transition-colors ${setupState.tossWinner === t._id ? 'bg-link/10 border-link text-link' : 'bg-background border-border text-muted-foreground'}`}>
                                            {t.name}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div className="space-y-4">
                                <label className="text-sm font-bold text-muted-foreground pl-4">Decision</label>
                                <div className="grid grid-cols-1 gap-4">
                                    {['bat', 'bowl'].map(d => (
                                        <button key={d} onClick={() => setSetupState(s => ({ ...s, tossDecision: d }))} className={`score-touch-btn p-4 sm:p-6 lg:p-8 rounded-xl sm:rounded-xl border-2 font-bold text-base sm:text-xl font-raj capitalize transition-colors ${setupState.tossDecision === d ? 'bg-link/10 border-link text-link' : 'bg-background border-border text-muted-foreground'}`}>
                                            {d}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                        <div className="space-y-3">
                            <button onClick={handleSaveToss} className="score-touch-btn w-full py-4 sm:py-6 lg:py-8 rounded-xl bg-link text-link-foreground font-bold font-raj text-lg sm:text-2xl transition-colors">Confirm Toss</button>
                            <button
                                onClick={() => setWizardStep?.(2)}
                                className="score-touch-btn w-full py-3 rounded-xl border border-border text-sm font-bold capitalize text-muted-foreground hover:text-foreground"
                            >
                                Back to Playing XI (edit before toss)
                            </button>
                        </div>
                        {superSubEnabled && savedXIComplete && (
                            <ImpactPlayerSetup match={selectedMatch} matchId={selectedMatch._id} />
                        )}
                    </div>
                )}

                {/* Not behind allowSquadSetup: who is at the crease is the scorer's
                    job, at an innings break and after a retirement. */}
                {wizardStep === 4 && (
                    <div className="space-y-12">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-12">
                            <div className="space-y-6">
                                <h4 className="text-sm font-bold text-link pl-2">Select Batters</h4>
                                <select aria-label="Striker" value={setupState.strikerId} onChange={(e) => setSetupState(s => ({ ...s, strikerId: e.target.value }))} className="w-full p-4 sm:p-6 bg-background border border-border rounded-xl sm:rounded-xl text-foreground font-bold outline-none focus:border-link">
                                    <option value="">Select Striker...</option>
                                    {battingXI.map(p => <option key={p._id} value={p._id}>{p.name}</option>)}
                                </select>
                                <select aria-label="Non-striker" value={setupState.nonStrikerId} onChange={(e) => setSetupState(s => ({ ...s, nonStrikerId: e.target.value }))} className="w-full p-4 sm:p-6 bg-background border border-border rounded-xl sm:rounded-xl text-foreground font-bold outline-none focus:border-link">
                                    <option value="">Select Non-Striker...</option>
                                    {battingXI.map(p => <option key={p._id} value={p._id}>{p.name}</option>)}
                                </select>
                            </div>
                            <div className="space-y-6">
                                <h4 className="text-sm font-bold text-link pl-2">Select Bowler</h4>
                                <select aria-label="Opening bowler" value={setupState.bowlerId} onChange={(e) => setSetupState(s => ({ ...s, bowlerId: e.target.value }))} className="w-full p-4 sm:p-6 bg-background border border-border rounded-xl sm:rounded-xl text-foreground font-bold outline-none focus:border-ring">
                                    <option value="">Select Opening Bowler...</option>
                                    {bowlingXI.map(p => <option key={p._id} value={p._id}>{p.name}</option>)}
                                </select>
                            </div>
                        </div>
                        <button onClick={handleSaveOpeners} className="score-touch-btn w-full py-4 sm:py-6 lg:py-8 rounded-xl bg-link text-link-foreground font-bold font-raj text-lg sm:text-2xl transition-colors">Start Live Scoring</button>
                        {onBackToBreak && (
                            <button
                                type="button"
                                onClick={onBackToBreak}
                                className="score-touch-btn w-full py-3 rounded-xl border border-border text-sm font-bold capitalize text-muted-foreground hover:text-foreground"
                            >
                                Back to innings break
                            </button>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

export default MatchSetupWizard;
