import React, { useState } from 'react';
import useMatchScoring from './hooks/useMatchScoring';
import MatchSetupWizard from './components/ScoreManagement/MatchSetupWizard';
import RightSidebarControls from './components/ScoreManagement/RightSidebarControls';
import TieResolutionModal from './components/ScoreManagement/TieResolutionModal';
import SuperOverSetupModal from './components/ScoreManagement/SuperOverSetupModal';
import LiveTab from './components/ScoreManagement/LiveTab';
import ScorecardTab from './components/ScoreManagement/ScorecardTab';
import CommentaryTab from './components/ScoreManagement/CommentaryTab';
import BattingPositionBadge from '@shared/components/BattingPositionBadge';
import StatsTab from './components/ScoreManagement/StatsTab';
import { TABS, formatOvers, FIELD_POSITIONS } from './components/ScoreManagement/constants';
import WicketDetailsForm from './components/ScoreManagement/WicketDetailsForm';
import ScoringMobileBar from './components/ScoringMobileBar';
import ScoringScoreHeader from './components/ScoreManagement/ScoringScoreHeader';
import NextBowlerModal from './components/ScoreManagement/NextBowlerModal';
import SimpleScorer from './simple/SimpleScorer';
import InningsBreakScreen from './components/ScoreManagement/InningsBreakScreen';
import PlayerOfMatchCard from './components/ScoreManagement/PlayerOfMatchCard';
import { formatMatchDate, formatMatchTime, teamShortName } from './utils/teamDisplay';
import { getBowlerQuota } from './utils/bowlerQuota';
import { getInningsBreakData } from './utils/inningsBreak';
import { superOverSides } from './utils/superOver';
import { getLastOverBowlerId, isNextBowlerRequired } from './utils/nextBowler';
import { useScoringAdapters } from './ScoringAdapters';
import ShareButton from '@shared/components/ShareButton';
import { Button } from '@shared/ui/shadcn';
import { usePwaUpdateHold } from '@shared/pwa/PwaUpdatePrompt';

export default function ManageScore({ matchId, tabId }) {
    const adapters = useScoringAdapters();
    const RouteLink = adapters.LinkComponent || 'a';
    const navigate = adapters.navigate;
    const {
        matches,
        selectedMatch,
        setSelectedMatch,
        matchSquads,
        matchSquadsLoading,
        matchSquadsError,
        loading,
        socketConnected,
        showSettings,
        setShowSettings,
        activeTab,
        setActiveTab,
        selectedRuns,
        setSelectedRuns,
        selectedExtra,
        setSelectedExtra,
        selectedWicket,
        setSelectedWicket,
        manualCommentary,
        setManualCommentary,
        toast,
        confirmModal,
        setConfirmModal,
        isDRSModalOpen,
        setIsDRSModalOpen,
        drsData,
        setDrsData,
        showSelectionModal,
        setShowSelectionModal,
        showNextBowlerModal,
        setShowNextBowlerModal,
        useAICommentary,
        setUseAICommentary,
        activeGroundZone,
        setActiveGroundZone,
        pitchMapLine,
        setPitchMapLine,
        pitchMapLength,
        setPitchMapLength,
        pitchMapShot,
        setPitchMapShot,
        pitchMapClickPos,
        setPitchMapClickPos,
        pitchMapViewMode,
        setPitchMapViewMode,
        ballMovement,
        setBallMovement,
        setupState,
        setSetupState,
        wizardStep,
        setWizardStep,
        isPreMatchComplete,
        setIsPreMatchComplete,
        curInn,
        firstInn,
        battingTeamId,
        target,
        isInnings2,
        winProb,
        battingTeamTeam,
        bowlingTeamTeam,
        battingXI,
        bowlingXI,
        battingPlayingXI,
        bowlingPlayingXI,
        strikerId,
        nonStrikerId,
        bowlerId,
        strikerStats,
        nonStrikerStats,
        activeBowlerStats,
        formattedHistory,
        pitchMapBalls,
        handleSelectMatch,
        submitBall,
        recordBall,
        undoLastBall,
        handleEndInnings,
        handleStartNext,
        handleRevert,
        handleRetire,
        handleGroundClick,
        handleEditBall,
        handleResetInnings,
        handleResetMatch,
        setRole,
        handleSaveFormat,
        handleSavePlayingXI,
        handleContinueToToss,
        handleSaveToss,
        handleSaveOpeners,
        reverting,
        handleResolveTie,
        handleStartSuperOver,
        handleDeleteMatch,
        getPlayingXI,
        getSquad,
        twelfthManRule,
        showToast,
        reloadMatch,
        fieldedById,
        setFieldedById,
        fieldedByPosition,
        setFieldedByPosition,
        loadMatchSquads,
    } = useMatchScoring({ matchId, tabId });

    const buildScorePath = adapters.buildScorePath;

    const [loadTimeout, setLoadTimeout] = useState(false);
    const [view, setView] = useState(() => (tabId && tabId !== 'live' ? 'live' : 'score'));
    const [addedBowlers, setAddedBowlers] = useState([]);
    const [showSecondInningsSetup, setShowSecondInningsSetup] = useState(false);
    const [forceFullPad, setForceFullPad] = useState(false);
    const inningsBreakData = getInningsBreakData(selectedMatch);
    const superOver = superOverSides(selectedMatch);
    const inningsBreakActive = Boolean(inningsBreakData);
    // Never offer an app update (which reloads) while a match is being scored.
    usePwaUpdateHold(Boolean(selectedMatch) && selectedMatch?.status !== 'completed');

    React.useEffect(() => {
        if (!inningsBreakActive) setShowSecondInningsSetup(false);
    }, [inningsBreakActive]);

    React.useEffect(() => {
        if (tabId && tabId !== 'live') setView('live');
    }, [tabId]);

    React.useEffect(() => {
        setLoadTimeout(false);
        const timer = setTimeout(() => setLoadTimeout(true), 4000);
        return () => clearTimeout(timer);
    }, [matchId]);

    if (loading && !selectedMatch && !loadTimeout) {
        return (
            <div className="p-6 sm:p-10 text-center text-lg sm:text-xl font-bold bg-background min-h-screen text-foreground flex flex-col items-center justify-center">
                <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-link border-t-transparent mb-4" />
                <p>Loading match data...</p>
                <p className="text-sm text-muted-foreground mt-2">Connecting to server</p>
            </div>
        );
    }

    if (!selectedMatch) {
        const isValidMatchId = matchId && matchId !== 'score';

        if (isValidMatchId && loadTimeout) {
            return (
                <div className="p-4 sm:p-8 max-w-[1200px] mx-auto min-h-screen bg-background transition-colors duration-300 text-center">
                    <div className="bg-card rounded-xl p-6 sm:p-12 border border-border max-w-md mx-auto">
                        <div className="w-16 h-16 mx-auto mb-6 bg-destructive/10 rounded-full flex items-center justify-center">
                            <svg className="w-8 h-8 text-destructive" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.636 5.636a9 9 0 1012.728 0M12 9v4m0 4h.01" />
                            </svg>
                        </div>
                        <h2 className="text-2xl font-bold font-raj text-foreground mb-3">Unable to Load Match</h2>
                        <p className="text-muted-foreground mb-2">Could not connect to the server. Please make sure:</p>
                        <ul className="text-sm text-muted-foreground mb-6 text-left list-disc list-inside">
                            <li>The backend server is running on port 5000</li>
                            <li>The match ID is correct</li>
                            <li>Your network connection is working</li>
                        </ul>
                        <div className="flex flex-col sm:flex-row gap-3 justify-center">
                            <button
                                onClick={() => navigate(adapters.buildScoreListPath())}
                                className="px-6 py-3 bg-link text-link-foreground font-bold rounded-xl transition-colors"
                            >
                                Back to Match List
                            </button>
                            <button
                                onClick={() => window.location.reload()}
                                className="px-6 py-3 bg-background text-foreground border border-border font-bold rounded-xl hover:bg-border transition-colors"
                            >
                                Retry
                            </button>
                        </div>
                    </div>
                </div>
            );
        }

        return (
            <div className="p-4 sm:p-8 max-w-[1200px] mx-auto min-h-screen bg-background transition-colors duration-300">
                <h1 className="text-2xl sm:text-3xl font-bold text-foreground mb-6 sm:mb-8">Select Match to Score</h1>
                {matches.length === 0 && !loading && (
                    <div className="bg-card rounded-xl p-6 sm:p-12 border border-border text-center">
                        <div className="w-16 h-16 mx-auto mb-6 bg-link/10 rounded-full flex items-center justify-center">
                            <svg className="w-8 h-8 text-link" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                        </div>
                        <h2 className="text-xl font-bold font-raj text-foreground mb-2">No Matches Available</h2>
                        <p className="text-muted-foreground mb-6">Create a match from the Events panel to start scoring.</p>
                        <button
                            onClick={() => navigate(adapters.buildEventsPath())}
                            className="px-6 py-3 bg-link text-link-foreground font-bold rounded-xl transition-colors"
                        >
                            Go to Events
                        </button>
                    </div>
                )}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {matches.map(m => (
                        <div key={m._id} onClick={() => navigate(buildScorePath(m._id))} className="bg-card p-8 rounded-xl border border-border hover:border-link cursor-pointer transition-colors relative group overflow-hidden">
                            <div className="absolute top-0 left-0 w-2 h-full bg-link"></div>
                            {adapters.allowDeleteMatch && <button
                                onClick={(e) => handleDeleteMatch(m._id, e)}
                                className="absolute top-4 right-4 w-10 h-10 rounded-full bg-destructive/10 text-destructive hover:bg-destructive/90 hover:text-destructive-foreground flex items-center justify-center opacity-0 group-hover:opacity-100 transition-colors"
                                title="Delete match"
                            >
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M18 6L6 18M6 6l12 12" /></svg>
                            </button>}
                            <div className="text-sm font-bold text-muted-foreground capitalize mb-2">{m.format} • {m.venue}</div>
                            <h2 className="text-xl font-bold text-foreground leading-tight mb-4 capitalize">{m.teams[0]?.name} <br /><span className="text-link">VS</span><br /> {m.teams[1]?.name}</h2>
                            <div className="flex items-center justify-between mt-4">
                                <span className={`text-sm font-bold px-3 py-1 rounded-full capitalize ${m.status === 'live' ? 'bg-destructive/20 text-destructive' : 'bg-muted-foreground/20 text-muted-foreground'}`}>{m.status}</span>
                                <div className="text-link group-hover:translate-x-1 transition-transform">
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M5 12h14M12 5l7 7-7 7" /></svg>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    const matchStatus = selectedMatch?.status;
    const isUpcoming = matchStatus === 'upcoming' || matchStatus === 'scheduled';
    const isCompleted = matchStatus === 'completed';

    if (isUpcoming && !isPreMatchComplete) {
        return (
            <MatchSetupWizard
                wizardStep={adapters.allowFormatEdit ? wizardStep : Math.max(2, wizardStep)}
                selectedMatch={selectedMatch}
                setSelectedMatch={setSelectedMatch}
                setupState={setupState}
                setSetupState={setSetupState}
                setWizardStep={setWizardStep}
                handleSaveFormat={handleSaveFormat}
                handleSavePlayingXI={handleSavePlayingXI}
                handleContinueToToss={handleContinueToToss}
                handleSaveToss={handleSaveToss}
                handleSaveOpeners={handleSaveOpeners}
                matchSquads={matchSquads}
                matchSquadsLoading={matchSquadsLoading}
                matchSquadsError={matchSquadsError}
                onRetryLoadSquads={() => loadMatchSquads(selectedMatch._id)}
                twelfthManRule={twelfthManRule}
                battingXI={battingPlayingXI}
                bowlingXI={bowlingPlayingXI}
                allowFormatEdit={adapters.allowFormatEdit}
                allowRuleEdit={adapters.allowRuleEdit}
                allowSquadSetup={adapters.allowSquadSetup}
            />
        );
    }

    if (isUpcoming) {
        return (
            <div className="p-4 sm:p-8 max-w-[1200px] mx-auto min-h-screen bg-background transition-colors duration-300">
                <div className="bg-card rounded-xl p-6 sm:p-12 border border-border max-w-2xl mx-auto text-center">
                    <div className="w-16 h-16 sm:w-20 sm:h-20 mx-auto mb-4 sm:mb-6 bg-warning/10 rounded-full flex items-center justify-center">
                        <svg className="w-8 h-8 sm:w-10 sm:h-10 text-warning" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-bold font-raj text-foreground mb-3 sm:mb-4">Match Has Not Started Yet</h2>
                    <div className="text-lg sm:text-xl font-bold text-foreground mb-4 sm:mb-6">
                        {selectedMatch.teams?.[0]?.name} <span className="text-link">VS</span> {selectedMatch.teams?.[1]?.name}
                    </div>
                    <div className="grid grid-cols-2 gap-3 sm:gap-4 mb-6 sm:mb-8 text-left bg-background rounded-xl p-4 sm:p-6 border border-border">
                        <div>
                            <p className="text-sm font-bold text-muted-foreground">Format</p>
                            <p className="text-sm font-bold text-foreground">{selectedMatch.matchType || selectedMatch.format || 'N/A'}</p>
                        </div>
                        <div>
                            <p className="text-sm font-bold text-muted-foreground">Venue</p>
                            <p className="text-sm font-bold text-foreground">{selectedMatch.venue || 'N/A'}</p>
                        </div>
                        <div>
                            <p className="text-sm font-bold text-muted-foreground">Date</p>
                            <p className="text-sm font-bold text-foreground">{formatMatchDate(selectedMatch.startAt, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
                        </div>
                        <div>
                            <p className="text-sm font-bold text-muted-foreground">Time</p>
                            <p className="text-sm font-bold text-foreground">{formatMatchTime(selectedMatch.startAt)}</p>
                        </div>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center">
                        <button
                            onClick={() => navigate(adapters.buildScoreListPath())}
                            className="px-6 py-3 bg-link text-link-foreground font-bold rounded-xl hover:bg-link/90 transition-colors capitalize text-sm"
                        >
                            Back to Match List
                        </button>
                        {adapters.allowSettings && <button
                            onClick={() => { setShowSettings(true); }}
                            className="px-6 py-3 bg-background text-foreground border border-border font-bold rounded-xl hover:bg-border transition-colors capitalize text-sm"
                        >
                            Match Settings
                        </button>}
                    </div>
                </div>
                {showSettings && adapters.allowSettings && adapters.SettingsComponent && (
                    <adapters.SettingsComponent
                        match={selectedMatch}
                        onClose={() => setShowSettings(false)}
                        onUpdate={() => { setShowSettings(false); reloadMatch(); }}
                    />
                )}
            </div>
        );
    }

    if (isCompleted) {
        // A match entered as a finished scorecard has no balls to undo.
        const canUndoLastBall = (selectedMatch.innings?.[selectedMatch.currentInnings]?.oversHistory || [])
            .some((over) => over.balls?.length > 0);
        return (
            <div className="p-4 sm:p-8 max-w-[1200px] mx-auto min-h-screen bg-background transition-colors duration-300">
                <div className="bg-card rounded-xl p-6 sm:p-12 border border-border max-w-2xl mx-auto text-center">
                    <div className="w-16 h-16 sm:w-20 sm:h-20 mx-auto mb-4 sm:mb-6 bg-success/10 rounded-full flex items-center justify-center">
                        <svg className="w-8 h-8 sm:w-10 sm:h-10 text-success" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-bold font-raj text-foreground mb-3 sm:mb-4">Match Completed</h2>
                    <div className="text-lg sm:text-xl font-bold text-foreground mb-2">
                        {selectedMatch.teams?.[0]?.name} <span className="text-link">VS</span> {selectedMatch.teams?.[1]?.name}
                    </div>
                    {selectedMatch.result?.description && (
                        <p className="text-link font-bold text-base sm:text-lg mb-4 sm:mb-6">{selectedMatch.result.description}</p>
                    )}
                    <PlayerOfMatchCard
                        match={selectedMatch}
                        onSaved={() => reloadMatch()}
                        showToast={showToast}
                    />
                    <div className="flex flex-col sm:flex-row justify-center gap-4 sm:gap-8 mb-6 sm:mb-8 mt-6 sm:mt-8">
                        {(selectedMatch.innings || []).map((inn, idx) => (
                            <div key={inn._id || idx} className="bg-background rounded-xl p-4 sm:p-6 border border-border text-center min-w-0 sm:min-w-[180px]">
                                <p className="text-sm font-bold text-muted-foreground capitalize mb-2">
                                    {selectedMatch.teams?.find(t => String(t._id) === String(inn.team?._id || inn.team))?.name || `Team ${idx + 1}`}
                                </p>
                                <p className="text-3xl sm:text-4xl font-bold text-foreground">{inn.runs}/{inn.wickets}</p>
                                <p className="text-sm font-bold text-muted-foreground">Overs {formatOvers(inn.balls)}</p>
                                {inn.runRate > 0 && <p className="text-sm font-bold text-muted-foreground">RR: {inn.runRate.toFixed(2)}</p>}
                            </div>
                        ))}
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center">
                        <button
                            onClick={() => navigate(adapters.buildScoreListPath())}
                            className="px-6 py-3 bg-link text-link-foreground font-bold rounded-xl hover:bg-link/90 transition-colors capitalize text-sm"
                        >
                            Back to Match List
                        </button>
                        <button
                            onClick={() => navigate(buildScorePath(selectedMatch._id, 'scorecard'))}
                            className="px-6 py-3 bg-background text-foreground border border-border font-bold rounded-xl hover:bg-border transition-colors capitalize text-sm"
                        >
                            View Scorecard
                        </button>
                        {adapters.buildPublicMatchPath && (
                            <a
                                href={adapters.buildPublicMatchPath(selectedMatch._id)}
                                className="px-6 py-3 bg-background text-foreground border border-border font-bold rounded-xl hover:bg-border transition-colors capitalize text-sm"
                            >
                                Public Match Page
                            </a>
                        )}
                        {adapters.buildPublicMatchPath && (
                            <ShareButton
                                url={`${window.location.origin}${adapters.buildPublicMatchPath(selectedMatch._id)}`}
                                title={`${selectedMatch.teams?.[0]?.name || ''} vs ${selectedMatch.teams?.[1]?.name || ''}`}
                                text={selectedMatch.result?.description || 'Match result'}
                            />
                        )}
                    </div>
                    {canUndoLastBall && (
                        <div className="mt-6 border-t border-border pt-6">
                            <Button variant="outline" size="lg" className="w-full sm:w-auto" onClick={() => handleRevert()} disabled={reverting}>
                                {reverting ? 'Undoing…' : 'Undo last ball'}
                            </Button>
                            <p className="mt-2 text-sm text-muted-foreground">
                                If the match ended on a mistake, undo opens it again so you can correct the score.
                            </p>
                        </div>
                    )}
                </div>
                {adapters.ConfirmModal && <adapters.ConfirmModal
                    open={confirmModal.open}
                    title={confirmModal.title}
                    message={confirmModal.message}
                    confirmLabel={confirmModal.confirmLabel}
                    variant={confirmModal.variant}
                    onConfirm={confirmModal.onConfirm}
                    onCancel={() => setConfirmModal({ open: false })}
                />}
            </div>
        );
    }

    if (inningsBreakActive) {
        const finishedBattingXI = getPlayingXI(inningsBreakData.finishedTeam?._id || inningsBreakData.finished.team);
        const finishedBowlingXI = getPlayingXI(inningsBreakData.chasingTeam?._id || inningsBreakData.current.team);

        if (showSecondInningsSetup) {
            return (
                <MatchSetupWizard
                    wizardStep={4}
                    selectedMatch={selectedMatch}
                    setSelectedMatch={setSelectedMatch}
                    setupState={setupState}
                    setSetupState={setSetupState}
                    setWizardStep={setWizardStep}
                    handleSaveFormat={handleSaveFormat}
                    handleSavePlayingXI={handleSavePlayingXI}
                    handleContinueToToss={handleContinueToToss}
                    handleSaveToss={handleSaveToss}
                    handleSaveOpeners={handleSaveOpeners}
                    matchSquads={matchSquads}
                    matchSquadsLoading={matchSquadsLoading}
                    matchSquadsError={matchSquadsError}
                    onRetryLoadSquads={() => loadMatchSquads(selectedMatch._id)}
                    twelfthManRule={twelfthManRule}
                    battingXI={battingPlayingXI}
                    bowlingXI={bowlingPlayingXI}
                    allowFormatEdit={adapters.allowFormatEdit}
                    allowRuleEdit={adapters.allowRuleEdit}
                    allowSquadSetup={adapters.allowSquadSetup}
                    onBackToBreak={() => setShowSecondInningsSetup(false)}
                />
            );
        }

        return (
            <>
                <InningsBreakScreen
                    match={selectedMatch}
                    data={inningsBreakData}
                    finishedBattingXI={finishedBattingXI}
                    finishedBowlingXI={finishedBowlingXI}
                    useAICommentary={useAICommentary}
                    onStartNext={() => {
                        setWizardStep(4);
                        setShowSecondInningsSetup(true);
                    }}
                    onUndo={() => handleRevert(inningsBreakData.currentIndex - 1)}
                    reverting={reverting}
                />
                {adapters.ConfirmModal && <adapters.ConfirmModal
                    open={confirmModal.open}
                    title={confirmModal.title}
                    message={confirmModal.message}
                    confirmLabel={confirmModal.confirmLabel}
                    variant={confirmModal.variant}
                    onConfirm={confirmModal.onConfirm}
                    onCancel={() => setConfirmModal({ open: false })}
                />}
            </>
        );
    }

    if (!isPreMatchComplete) {
        return (
            <MatchSetupWizard
                wizardStep={adapters.allowFormatEdit ? wizardStep : Math.max(2, wizardStep)}
                selectedMatch={selectedMatch}
                setSelectedMatch={setSelectedMatch}
                setupState={setupState}
                setSetupState={setSetupState}
                setWizardStep={setWizardStep}
                handleSaveFormat={handleSaveFormat}
                handleSavePlayingXI={handleSavePlayingXI}
                handleContinueToToss={handleContinueToToss}
                handleSaveToss={handleSaveToss}
                handleSaveOpeners={handleSaveOpeners}
                matchSquads={matchSquads}
                matchSquadsLoading={matchSquadsLoading}
                matchSquadsError={matchSquadsError}
                onRetryLoadSquads={() => loadMatchSquads(selectedMatch._id)}
                twelfthManRule={twelfthManRule}
                battingXI={battingPlayingXI}
                bowlingXI={bowlingPlayingXI}
                allowFormatEdit={adapters.allowFormatEdit}
                allowRuleEdit={adapters.allowRuleEdit}
                allowSquadSetup={adapters.allowSquadSetup}
            />
        );
    }

    const quota = getBowlerQuota(selectedMatch);
    const lastOverBowlerId = getLastOverBowlerId(curInn);
    const nextBowlerRequired = isNextBowlerRequired(curInn);
    const bowlerPool = [...bowlingXI, ...addedBowlers].reduce((list, player) => {
        const id = String(player?._id || player || '');
        if (!id || list.some((item) => String(item?._id || item) === id)) return list;
        list.push(player);
        return list;
    }, []);

    const openNextBowler = () => setShowNextBowlerModal(true);
    const handleNextBowlerSelect = async (playerId) => {
        if (!playerId) return;
        await setRole(playerId, 'bowler');
        setShowNextBowlerModal(false);
    };
    const handlePlayerCreated = (player) => {
        if (!player?._id) return;
        setAddedBowlers((current) => (
            current.some((item) => String(item?._id || item) === String(player._id))
                ? current
                : [...current, { ...player, playingRole: player.playingRole || player.role || 'Bowler' }]
        ));
    };

    // Brief 4: OUT opens today's wicket form until Brief 5; its Confirm records
    // the ball here instead of the old Submit button doing it.
    const handleSimpleWicketConfirm = async () => {
        if (!selectedWicket) {
            showToast?.('Choose how the batter was out.', 'warning');
            return;
        }
        const result = await recordBall({
            runs: 0,
            extra: null,
            wicket: {
                type: selectedWicket,
                dismissed: setupState.wicketDismissedPlayer,
                runs: setupState.wicketRuns,
                didCross: setupState.wicketDidCross,
                newBatterId: setupState.wicketNewBatter,
            },
            fielderId: setupState.wicketFielder || '',
        });
        if (result?.ok) {
            setShowSelectionModal('');
            setSelectedWicket('');
            setSetupState((state) => ({
                ...state,
                wicketDismissal: '',
                wicketFielder: '',
                wicketNewBatter: '',
                wicketDismissedPlayer: 'striker',
                wicketDidCross: false,
                wicketRuns: 0,
            }));
        }
    };

    const simpleLive = Boolean(adapters.simpleScorer && activeTab === 'live' && !forceFullPad);

    return (
        // overflow-x-clip, not hidden: hidden makes this a scroll box and the
        // sticky Wicket / Submit bar would stop sticking to the screen bottom.
        <div className="min-h-[60vh] bg-background text-foreground transition-colors duration-300 max-w-full overflow-x-clip">
            {!adapters.simpleScorer && !socketConnected && (
                <div role="status" className="mx-auto mb-3 max-w-screen-xl rounded-xl border border-warning bg-warning-soft px-4 py-3 text-sm font-bold text-warning">
                    Live connection lost. Scores are saved only after confirmation; reconnecting automatically.
                </div>
            )}
            {!adapters.simpleScorer && (
                <ScoringMobileBar
                    view={view}
                    onViewChange={setView}
                />
            )}

            {simpleLive ? (
                <SimpleScorer
                    selectedMatch={selectedMatch}
                    curInn={curInn}
                    battingTeam={battingTeamTeam}
                    bowlingTeam={bowlingTeamTeam}
                    battingXI={battingXI}
                    bowlingXI={bowlingXI}
                    strikerId={strikerId}
                    nonStrikerId={nonStrikerId}
                    bowlerId={bowlerId}
                    strikerStats={strikerStats}
                    nonStrikerStats={nonStrikerStats}
                    activeBowlerStats={activeBowlerStats}
                    target={target}
                    isInnings2={isInnings2}
                    totalOvers={selectedMatch.totalOvers}
                    socketConnected={socketConnected}
                    recordBall={recordBall}
                    undoLastBall={undoLastBall}
                    reverting={reverting}
                    onOut={() => setShowSelectionModal('wicket')}
                    onEndInnings={handleEndInnings}
                    onResetInnings={handleResetInnings}
                    onResetMatch={handleResetMatch}
                    onOpenFullPad={() => setForceFullPad(true)}
                />
            ) : (
            <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,430px)_minmax(0,1fr)] xl:gap-6">
                {/* Step 4.6: a phone turned sideways shows the score and the pad side by side. */}
                <div className={`${view === 'score' ? 'block phone-landscape:grid phone-landscape:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] phone-landscape:items-start phone-landscape:gap-3 phone-landscape:space-y-0' : 'hidden'} min-w-0 space-y-3 xl:block`}>
                    <ScoringScoreHeader
                        curInn={curInn}
                        battingXI={battingXI}
                        bowlingXI={bowlerPool}
                        strikerId={strikerId}
                        nonStrikerId={nonStrikerId}
                        bowlerId={bowlerId}
                        strikerStats={strikerStats}
                        nonStrikerStats={nonStrikerStats}
                        activeBowlerStats={activeBowlerStats}
                        isInnings2={isInnings2}
                        target={target}
                        totalOvers={selectedMatch.totalOvers}
                        nextBowlerRequired={nextBowlerRequired}
                        onOpenBowler={openNextBowler}
                    />

                    <RightSidebarControls
                        setShowSelectionModal={setShowSelectionModal}
                        battingXI={battingXI}
                        bowlingXI={bowlerPool}
                        strikerId={strikerId}
                        nonStrikerId={nonStrikerId}
                        bowlerId={bowlerId}
                        selectedRuns={selectedRuns}
                        setSelectedRuns={setSelectedRuns}
                        handleRevert={handleRevert}
                        reverting={reverting}
                        selectedExtra={selectedExtra}
                        setSelectedExtra={setSelectedExtra}
                        selectedWicket={selectedWicket}
                        submitBall={submitBall}
                        onSelectBowler={openNextBowler}
                        activeGroundZone={activeGroundZone}
                        handleGroundClick={handleGroundClick}
                        pitchMapBalls={pitchMapBalls}
                        pitchMapCurrentOver={curInn?.overs || 0}
                        pitchMapLine={pitchMapLine}
                        setPitchMapLine={setPitchMapLine}
                        pitchMapLength={pitchMapLength}
                        setPitchMapLength={setPitchMapLength}
                        pitchMapShot={pitchMapShot}
                        setPitchMapShot={setPitchMapShot}
                        pitchMapClickPos={pitchMapClickPos}
                        setPitchMapClickPos={setPitchMapClickPos}
                        pitchMapViewMode={pitchMapViewMode}
                        setPitchMapViewMode={setPitchMapViewMode}
                        ballMovement={ballMovement}
                        setBallMovement={setBallMovement}
                        useAICommentary={useAICommentary}
                        setUseAICommentary={setUseAICommentary}
                        manualCommentary={manualCommentary}
                        setManualCommentary={setManualCommentary}
                        fieldedById={fieldedById}
                        setFieldedById={setFieldedById}
                        fieldedByPosition={fieldedByPosition}
                        setFieldedByPosition={setFieldedByPosition}
                    />
                </div>

                <div className={`${view === 'score' ? 'hidden' : 'block'} min-w-0 space-y-3 xl:block`}>
                    {view === 'menu' ? (
                        <div className="space-y-3">
                            <div className="rounded-xl border border-border bg-card p-4">
                                <p className="text-sm font-bold text-link">Match menu</p>
                                <h2 className="mt-1 text-xl font-bold capitalize leading-tight text-foreground">
                                    {teamShortName(battingTeamTeam) || 'Batting'} vs {teamShortName(bowlingTeamTeam) || 'Bowling'}
                                </h2>
                                <p className="mt-1 text-sm font-semibold text-muted-foreground break-words">
                                    {selectedMatch.venue || 'Venue TBC'} · {formatOvers(curInn?.balls)} overs · {curInn?.runs || 0}/{curInn?.wickets || 0}
                                </p>
                                <button
                                    type="button"
                                    onClick={() => setView('score')}
                                    className="score-touch-btn mt-3 w-full rounded-xl bg-link px-3 py-3 text-sm font-bold capitalize text-link-foreground"
                                >
                                    Back to scoring controls
                                </button>
                            </div>

                            <div className="rounded-xl border border-border bg-card p-3">
                                <h3 className="mb-2 px-1 text-sm font-bold text-muted-foreground">Sections</h3>
                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                    {TABS.map(tab => (
                                        <RouteLink
                                            key={tab.id}
                                            to={buildScorePath(selectedMatch._id, tab.id)}
                                            end={tab.id === 'live'}
                                            onClick={() => setView('live')}
                                            className={() => `score-touch-btn flex items-center justify-between rounded-xl border px-3 py-3 text-sm font-bold capitalize transition-colors ${activeTab === tab.id ? 'border-link bg-link text-link-foreground' : 'border-border bg-background text-muted-foreground hover:text-foreground'}`}
                                        >
                                            <span>{tab.label}</span>
                                            <span aria-hidden="true">&gt;</span>
                                        </RouteLink>
                                    ))}
                                </div>
                            </div>

                            <div className="rounded-xl border border-border bg-card p-3">
                                <h3 className="mb-2 px-1 text-sm font-bold text-muted-foreground">Match actions</h3>
                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                    {adapters.allowSettings && (
                                        <button type="button" onClick={() => setShowSettings(true)} className="score-touch-btn rounded-xl border border-border bg-background px-3 py-3 text-sm font-bold capitalize text-foreground hover:border-link">
                                            Match settings
                                        </button>
                                    )}
                                    <button type="button" onClick={() => navigate(adapters.buildScoreListPath())} className="score-touch-btn rounded-xl border border-border bg-background px-3 py-3 text-sm font-bold capitalize text-foreground hover:border-link">
                                        Match list
                                    </button>
                                    {curInn?.target > 0 && (
                                        <button type="button" onClick={handleStartNext} className="score-touch-btn rounded-xl border border-success/30 bg-success/5 px-3 py-3 text-sm font-bold capitalize text-success hover:bg-success/90 hover:text-success-foreground">
                                            Start next innings
                                        </button>
                                    )}
                                    <button type="button" onClick={handleEndInnings} className="score-touch-btn rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-3 text-sm font-bold capitalize text-destructive hover:bg-destructive/90 hover:text-destructive-foreground">
                                        End innings
                                    </button>
                                    {/* B19: reset wipes the match, so it is not a scorer's button.
                                        The host page sets allowReset only for create_match roles. */}
                                    {adapters.allowReset && (
                                        <>
                                            <button type="button" onClick={handleResetInnings} className="score-touch-btn rounded-xl border border-border bg-background px-3 py-3 text-sm font-bold capitalize text-muted-foreground hover:border-link">
                                                Reset innings
                                            </button>
                                            <button type="button" onClick={handleResetMatch} className="score-touch-btn rounded-xl border border-destructive/30 bg-destructive px-3 py-3 text-sm font-bold capitalize text-destructive-foreground hover:bg-destructive/90">
                                                Reset match
                                            </button>
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>
                    ) : (
                        <>
                {/* Tab Navigation */}
                <div className="flex bg-card rounded-full p-1 border border-border mb-6 overflow-x-auto no-scrollbar">
                    {TABS.map(tab => (
                        <RouteLink
                            key={tab.id}
                            to={buildScorePath(selectedMatch._id, tab.id)}
                            end={tab.id === 'live'}
                            onClick={() => setView('live')}
                            className={() => `flex-1 flex items-center justify-center gap-1 sm:gap-2 py-2.5 sm:py-4 px-2 sm:px-6 rounded-full transition-colors whitespace-nowrap ${activeTab === tab.id ? 'bg-link text-link-foreground' : 'text-muted-foreground hover:text-foreground hover:bg-black/5 dark:hover:bg-white/5'}`}
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d={tab.icon} />
                            </svg>
                            <span className="text-sm font-bold capitalize">{tab.label}</span>
                        </RouteLink>
                    ))}
                </div>

                {/* Tab Content Area */}
                <div className="flex-1 bg-card rounded-xl border border-border p-2 sm:p-4 md:p-8 overflow-y-auto no-scrollbar min-h-[300px] sm:min-h-[400px] lg:min-h-[600px]">
                    {activeTab === 'live' && (
                        <LiveTab
                            battingXI={battingXI}
                            bowlingXI={bowlingXI}
                            strikerId={strikerId}
                            nonStrikerId={nonStrikerId}
                            bowlerId={bowlerId}
                            strikerStats={strikerStats}
                            nonStrikerStats={nonStrikerStats}
                            activeBowlerStats={activeBowlerStats}
                            winProb={winProb}
                            selectedMatch={selectedMatch}
                            formattedHistory={formattedHistory}
                            curInn={curInn}
                            onRetire={handleRetire}
                            handleEditBall={handleEditBall}
                            setActiveTab={setActiveTab}
                            basicCommentary={!useAICommentary}
                        />
                    )}

                    {activeTab === 'scorecard' && (
                        <ScorecardTab
                            curInn={curInn}
                            battingTeamName={battingTeamTeam?.name || 'Batting Team'}
                            bowlingTeamName={bowlingTeamTeam?.name || 'Bowling Team'}
                            battingPlayingXI={battingPlayingXI}
                            bowlingPlayingXI={bowlingPlayingXI}
                            battingXI={battingXI}
                            bowlingXI={bowlingXI}
                            selectedMatch={selectedMatch}
                        />
                    )}

                    {activeTab === 'commentary' && (
                        <CommentaryTab
                            formattedHistory={formattedHistory}
                            oversHistory={curInn?.oversHistory || []}
                            handleEditBall={handleEditBall}
                            setActiveTab={setActiveTab}
                            useAICommentary={useAICommentary}
                        />
                    )}

                    {activeTab === 'stats' && (
                        <StatsTab
                            innings={curInn}
                            strikerStats={strikerStats}
                            nonStrikerStats={nonStrikerStats}
                            activeBowlerStats={activeBowlerStats}
                            totalOvers={selectedMatch?.totalOvers}
                        />
                    )}

                    {activeTab === 'overs' && (
                        <div className="space-y-6 animate-fadeIn">
                            <h3 className="text-xl font-bold font-raj text-link">Over-by-Over Summary</h3>
                            {(curInn?.oversHistory || []).slice().reverse().map((over, idx) => {
                                const overRuns = over.balls.reduce((s, b) => s + (b.runs || 0) + (b.isWide ? 1 : 0) + (b.isNoBall ? 1 : 0), 0);
                                const overWkts = over.balls.filter(b => b.isWicket).length;
                                const overKey = over._id || (over.overNumber ?? idx);
                                return (
                                    <div key={overKey} className="bg-black/[0.03] dark:bg-white/[0.03] rounded-xl p-5 border border-border/50">
                                        <div className="flex justify-between items-center mb-3">
                                            <div className="flex items-center gap-3">
                                                <span className="text-link font-bold text-base">Over {over.overNumber + 1}</span>
                                                <span className="text-sm font-bold text-muted-foreground">
                                                    {over.bowler?.name || bowlingXI.find(p => String(p._id) === String(over.bowler?._id || over.bowler))?.name || 'Bowler'}
                                                </span>
                                            </div>
                                            <div className="text-sm font-bold text-foreground">
                                                {overRuns} run{overRuns !== 1 ? 's' : ''}
                                                {overWkts > 0 && <span className="text-destructive ml-2">{overWkts} wkt{overWkts !== 1 ? 's' : ''}</span>}
                                                {over.maidenOver && <span className="text-success ml-2">M</span>}
                                            </div>
                                        </div>
                                        <div className="flex gap-2 flex-wrap">
                                            {over.balls.map((b, bi) => {
                                                const isW = b.isWicket;
                                                const is4 = b.runs === 4 && !b.isWide && !b.isNoBall && !b.isWicket;
                                                const is6 = b.runs === 6 && !b.isWide && !b.isNoBall && !b.isWicket;
                                                const notation = isW ? 'W' : b.isWide ? `${b.runs}wd` : b.isNoBall ? `${b.runs}nb` : b.isBye ? `${b.runs}b` : b.isLegBye ? `${b.runs}lb` : b.runs === 0 ? '\u2022' : String(b.runs);
                                                return (
                                                    <div key={b._id || `${overKey}-${bi}`} className={`w-9 h-9 rounded-lg flex items-center justify-center text-sm font-bold shrink-0 ${
                                                        isW ? 'bg-destructive text-destructive-foreground' :
                                                        is6 ? 'bg-ball-six text-ball-six-foreground' :
                                                        is4 ? 'bg-link text-link-foreground' :
                                                        (b.isWide || b.isNoBall) ? 'bg-primary text-primary-foreground' :
                                                        'bg-black/10 dark:bg-white/10 text-foreground'
                                                    }`}>{notation}</div>
                                                );
                                            })}
                                        </div>
                                        {over.summary && (
                                            <p className="text-sm text-muted-foreground mt-3 border-t border-border/30 pt-2">{over.summary}</p>
                                        )}
                                    </div>
                                );
                            })}
                            {(!curInn?.oversHistory || curInn.oversHistory.length === 0) && (
                                <div className="text-center py-12 text-muted-foreground text-sm">No overs bowled yet.</div>
                            )}
                        </div>
                    )}

                    {activeTab === 'table' && (
                        <div className="space-y-8 animate-fadeIn">
                            <h3 className="text-xl font-bold font-raj text-link">Match Summary Table</h3>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="border-b-2 border-border">
                                            <th className="py-3 pl-4 text-sm font-bold text-muted-foreground">Team</th>
                                            <th className="py-3 text-right text-sm font-bold text-muted-foreground">Score</th>
                                            <th className="py-3 text-right text-sm font-bold text-muted-foreground">Overs</th>
                                            <th className="py-3 text-right text-sm font-bold text-muted-foreground">RR</th>
                                            <th className="py-3 text-right text-sm font-bold text-muted-foreground pr-4">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {(selectedMatch?.innings || []).map((inn, idx) => {
                                            const teamName = selectedMatch.teams.find(t => String(t._id) === String(inn.team?._id || inn.team))?.name || 'Team';
                                            const ov = formatOvers(inn.balls);
                                            const rr = inn.runRate?.toFixed(2) || (inn.balls > 0 ? (inn.runs / (inn.balls / 6)).toFixed(2) : '0.00');
                                            return (
                                                <tr key={inn._id || idx} className={`border-b border-border/50 ${idx === selectedMatch.currentInnings ? 'bg-link/5' : ''}`}>
                                                    <td className="py-4 pl-4 font-bold text-sm text-foreground">
                                                        {teamName}
                                                        {idx === selectedMatch.currentInnings && <span className="ml-2 text-sm bg-link/20 text-link px-2 py-0.5 rounded-full font-bold">Batting</span>}
                                                    </td>
                                                    <td className="py-4 text-right font-bold text-sm text-foreground">{inn.runs}/{inn.wickets}</td>
                                                    <td className="py-4 text-right text-sm text-muted-foreground">{ov}</td>
                                                    <td className="py-4 text-right text-sm text-muted-foreground">{rr}</td>
                                                    <td className="py-4 text-right text-sm pr-4">
                                                        <span className={`text-sm font-bold px-2 py-0.5 rounded-full capitalize ${
                                                            inn.status === 'live' ? 'bg-destructive/20 text-destructive' :
                                                            inn.status === 'completed' ? 'bg-success/20 text-success' :
                                                            'bg-muted text-muted-foreground'
                                                        }`}>{inn.status || 'upcoming'}</span>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                            {selectedMatch?.result?.description && (
                                <div className="bg-link/5 rounded-xl p-5 border border-link/20 text-center">
                                    <span className="text-sm font-bold text-foreground">{selectedMatch.result.description}</span>
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === 'xi' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-12 animate-fadeIn">
                            {[battingTeamTeam, bowlingTeamTeam].map((team, idx) => (
                                <div key={idx} className="space-y-6">
                                    <div className="flex items-center gap-4 mb-4">
                                        <div className={`w-2 h-8 ${idx === 0 ? 'bg-primary' : 'bg-link'} rounded-full`}></div>
                                        <h3 className="text-2xl font-bold font-raj capitalize">{team?.name} XI</h3>
                                    </div>
                                    <div className="space-y-3">
                                        {getPlayingXI(team?._id).map((p, pIdx) => (
                                            <div key={pIdx} className="bg-black/[0.03] dark:bg-white/[0.03] p-4 rounded-xl border border-border/50 flex justify-between items-center group hover:border-link/30 transition-colors">
                                                <span className="font-bold text-foreground group-hover:text-link transition-colors">{p.name}</span>
                                                <span className="flex items-center gap-1.5 text-sm font-bold text-link capitalize">
                                                    {p.playingRole || 'Player'}
                                                    <BattingPositionBadge value={p.battingPosition} />
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {['photos', 'videos', 'blogs'].includes(activeTab) && (
                        <div className="animate-fadeIn text-center py-16">
                            <div className="w-16 h-16 mx-auto mb-4 bg-background rounded-full flex items-center justify-center">
                                <svg className="w-8 h-8 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                                </svg>
                            </div>
                            <h3 className="text-lg font-bold text-muted-foreground capitalize mb-2 capitalize">{activeTab}</h3>
                            <p className="text-sm text-muted-foreground/70">Media upload feature coming soon</p>
                        </div>
                    )}
                </div>
                        </>
                    )}
                </div>
            </div>
            )}

            {/* MODALS */}
            <TieResolutionModal
                isOpen={selectedMatch.status === 'pending_tie_resolution' && selectedMatch.tieResolution !== 'super_over'}
                onResolve={handleResolveTie}
            />

            <SuperOverSetupModal
                isOpen={showSelectionModal === 'super_over_setup' || (selectedMatch.status === 'pending_tie_resolution' && selectedMatch.tieResolution === 'super_over')}
                selectedMatch={selectedMatch}
                battingTeam={superOver.battingTeam}
                bowlingTeam={superOver.bowlingTeam}
                battingXI={getSquad(superOver.battingTeam?._id || superOver.battingTeam)}
                bowlingXI={getSquad(superOver.bowlingTeam?._id || superOver.bowlingTeam)}
                onStart={handleStartSuperOver}
            />

            <NextBowlerModal
                open={showNextBowlerModal}
                required={nextBowlerRequired}
                curInn={curInn}
                bowlers={bowlerPool}
                quota={quota}
                totalOvers={selectedMatch.totalOvers}
                lastOverBowlerId={lastOverBowlerId}
                onSelect={handleNextBowlerSelect}
                onClose={() => setShowNextBowlerModal(false)}
                onPlayerCreated={handlePlayerCreated}
                createTeamPlayer={adapters.createTeamPlayer}
                teamId={bowlingTeamTeam?._id}
                showToast={showToast}
            />

            {/* Selection Modals */}
            {showSelectionModal && (
                <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 dark:bg-black/90 backdrop-blur-sm">
                    <div className="bg-card w-full max-w-4xl max-h-[92vh] rounded-t-xl sm:rounded-xl border border-border overflow-y-auto animate-zoomIn">
                        <div className="p-4 sm:p-8 md:p-12">
                            <div className="flex justify-between items-start gap-3 mb-4 sm:mb-8 md:mb-12">
                                <h3 className="text-2xl sm:text-3xl md:text-4xl font-bold font-raj capitalize text-foreground leading-none break-words">
                                    {showSelectionModal === 'wicket' ? 'DISMISSAL DETAILS' :
                                        showSelectionModal === 'striker' ? 'SELECT NEW STRIKER' :
                                            showSelectionModal === 'nonStriker' ? 'SELECT NEW NON-STRIKER' :
                                                showSelectionModal === 'bowler' ? 'CHANGE BOWLER' : 'SELECTION'}
                                </h3>
                                <button onClick={() => setShowSelectionModal('')} className="score-touch-btn w-11 h-11 sm:w-12 sm:h-12 shrink-0 rounded-full bg-black/5 dark:bg-white/5 flex items-center justify-center hover:bg-destructive/90 transition-colors text-foreground hover:text-destructive-foreground">
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M18 6L6 18M6 6l12 12" /></svg>
                                </button>
                            </div>

                            {showSelectionModal === 'wicket' && (
                                <WicketDetailsForm
                                    selectedWicket={selectedWicket}
                                    setSelectedWicket={setSelectedWicket}
                                    setupState={setupState}
                                    setSetupState={setSetupState}
                                    battingXI={battingXI}
                                    bowlingXI={bowlingXI}
                                    curInn={curInn}
                                    match={selectedMatch}
                                    strikerId={strikerId}
                                    nonStrikerId={nonStrikerId}
                                    showToast={showToast}
                                    onConfirm={adapters.simpleScorer ? handleSimpleWicketConfirm : () => setShowSelectionModal('')}
                                />
                            )}

                            {(showSelectionModal === 'striker' || showSelectionModal === 'nonStriker') && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
                                    {battingXI.filter(p => {
                                        const pId = p._id || p;
                                        const stats = curInn?.batting?.find(b => String(b.player?._id || b.player) === String(pId));
                                        const isOut = stats?.isOut || stats?.isRetired;
                                        return (!stats || stats.isRetiredHurt) && !isOut;
                                    }).map(p => (
                                        <button key={p._id} onClick={() => setRole(p._id, showSelectionModal)} className="score-touch-btn p-4 sm:p-8 rounded-xl bg-black/5 dark:bg-white/5 border border-border hover:border-link hover:bg-link/5 transition-colors text-left min-w-0">
                                            <div className="text-base sm:text-xl font-bold text-foreground">{p.name}</div>
                                            <div className="text-sm font-bold text-muted-foreground capitalize mt-2 select-none">
                                                {curInn?.batting?.find(b => String(b.player?._id || b.player) === String(p._id))?.isRetiredHurt ? 'Return Retired Hurt' : 'Select Batter'}
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            )}

                        </div>
                    </div>
                </div>
            )}

            {showSettings && adapters.allowSettings && adapters.SettingsComponent && (
                <adapters.SettingsComponent
                    match={selectedMatch}
                    onClose={() => setShowSettings(false)}
                    onUpdate={() => {
                        setShowSettings(false);
                        reloadMatch();
                    }}
                />
            )}
            {adapters.ConfirmModal && <adapters.ConfirmModal
                open={confirmModal.open}
                title={confirmModal.title}
                message={confirmModal.message}
                confirmLabel={confirmModal.confirmLabel}
                variant={confirmModal.variant}
                onConfirm={confirmModal.onConfirm}
                onCancel={() => setConfirmModal({ open: false })}
            />}
        </div>
    );
}
