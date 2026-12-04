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
import InningsBreakScreen from './components/ScoreManagement/InningsBreakScreen';
import PlayerOfMatchCard from './components/ScoreManagement/PlayerOfMatchCard';
import { formatMatchDate, formatMatchTime, teamShortName } from './utils/teamDisplay';
import { getBowlerQuota } from './utils/bowlerQuota';
import { getInningsBreakData } from './utils/inningsBreak';
import { getLastOverBowlerId, isNextBowlerRequired } from './utils/nextBowler';
import { useScoringAdapters } from './ScoringAdapters';
import ShareButton from '@shared/components/ShareButton';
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
    const inningsBreakData = getInningsBreakData(selectedMatch);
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
            <div className="p-6 sm:p-10 text-center text-lg sm:text-xl font-bold bg-cric-bg min-h-screen text-cric-text flex flex-col items-center justify-center">
                <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-cric-accent border-t-transparent mb-4" />
                <p>Loading match data...</p>
                <p className="text-sm text-cric-muted mt-2">Connecting to server</p>
            </div>
        );
    }

    if (!selectedMatch) {
        const isValidMatchId = matchId && matchId !== 'score';

        if (isValidMatchId && loadTimeout) {
            return (
                <div className="p-4 sm:p-8 max-w-[1200px] mx-auto min-h-screen bg-cric-bg transition-colors duration-300 text-center">
                    <div className="bg-cric-card rounded-[2rem] sm:rounded-[2.5rem] p-6 sm:p-12 border border-cric-border shadow-xl max-w-md mx-auto">
                        <div className="w-16 h-16 mx-auto mb-6 bg-red-500/10 rounded-full flex items-center justify-center">
                            <svg className="w-8 h-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.636 5.636a9 9 0 1012.728 0M12 9v4m0 4h.01" />
                            </svg>
                        </div>
                        <h2 className="text-2xl font-black font-raj text-cric-text mb-3">Unable to Load Match</h2>
                        <p className="text-cric-muted mb-2">Could not connect to the server. Please make sure:</p>
                        <ul className="text-sm text-cric-muted mb-6 text-left list-disc list-inside">
                            <li>The backend server is running on port 5000</li>
                            <li>The match ID is correct</li>
                            <li>Your network connection is working</li>
                        </ul>
                        <div className="flex flex-col sm:flex-row gap-3 justify-center">
                            <button
                                onClick={() => navigate(adapters.buildScoreListPath())}
                                className="px-6 py-3 bg-cric-accent text-cric-on-accent font-black rounded-xl hover:scale-105 transition-all"
                            >
                                Back to Match List
                            </button>
                            <button
                                onClick={() => window.location.reload()}
                                className="px-6 py-3 bg-cric-bg text-cric-text border border-cric-border font-black rounded-xl hover:bg-cric-border transition-all"
                            >
                                Retry
                            </button>
                        </div>
                    </div>
                </div>
            );
        }

        return (
            <div className="p-4 sm:p-8 max-w-[1200px] mx-auto min-h-screen bg-cric-bg transition-colors duration-300">
                <h1 className="text-2xl sm:text-3xl font-black text-cric-text mb-6 sm:mb-8 uppercase tracking-tight">Select Match to Score</h1>
                {matches.length === 0 && !loading && (
                    <div className="bg-cric-card rounded-[2rem] sm:rounded-[2.5rem] p-6 sm:p-12 border border-cric-border shadow-xl text-center">
                        <div className="w-16 h-16 mx-auto mb-6 bg-cric-accent/10 rounded-full flex items-center justify-center">
                            <svg className="w-8 h-8 text-cric-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                        </div>
                        <h2 className="text-xl font-black font-raj text-cric-text mb-2">No Matches Available</h2>
                        <p className="text-cric-muted mb-6">Create a match from the Events panel to start scoring.</p>
                        <button
                            onClick={() => navigate(adapters.buildEventsPath())}
                            className="px-6 py-3 bg-cric-accent text-cric-on-accent font-black rounded-xl hover:scale-105 transition-all"
                        >
                            Go to Events
                        </button>
                    </div>
                )}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {matches.map(m => (
                        <div key={m._id} onClick={() => navigate(buildScorePath(m._id))} className="bg-cric-card p-8 rounded-3xl shadow-sm border border-cric-border hover:border-cric-accent cursor-pointer transition-all relative group overflow-hidden">
                            <div className="absolute top-0 left-0 w-2 h-full bg-cric-blue"></div>
                            {adapters.allowDeleteMatch && <button
                                onClick={(e) => handleDeleteMatch(m._id, e)}
                                className="absolute top-4 right-4 w-10 h-10 rounded-full bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all"
                                title="Delete match"
                            >
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M18 6L6 18M6 6l12 12" /></svg>
                            </button>}
                            <div className="text-sm font-black text-cric-muted uppercase tracking-widest mb-2">{m.format} • {m.venue}</div>
                            <h2 className="text-xl font-black text-cric-text leading-tight mb-4 uppercase">{m.teams[0]?.name} <br /><span className="text-cric-blue">VS</span><br /> {m.teams[1]?.name}</h2>
                            <div className="flex items-center justify-between mt-4">
                                <span className={`text-sm font-black px-3 py-1 rounded-full uppercase tracking-widest ${m.status === 'live' ? 'bg-red-500/20 text-red-500' : 'bg-cric-muted/20 text-cric-muted'}`}>{m.status}</span>
                                <div className="text-cric-blue group-hover:translate-x-1 transition-transform">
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
            <div className="p-4 sm:p-8 max-w-[1200px] mx-auto min-h-screen bg-cric-bg transition-colors duration-300">
                <div className="bg-cric-card rounded-[2rem] sm:rounded-[2.5rem] p-6 sm:p-12 border border-cric-border shadow-xl max-w-2xl mx-auto text-center">
                    <div className="w-16 h-16 sm:w-20 sm:h-20 mx-auto mb-4 sm:mb-6 bg-amber-500/10 rounded-full flex items-center justify-center">
                        <svg className="w-8 h-8 sm:w-10 sm:h-10 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-black font-raj text-cric-text mb-3 sm:mb-4 uppercase tracking-tight">Match Has Not Started Yet</h2>
                    <div className="text-lg sm:text-xl font-black text-cric-text mb-4 sm:mb-6">
                        {selectedMatch.teams?.[0]?.name} <span className="text-cric-accent">VS</span> {selectedMatch.teams?.[1]?.name}
                    </div>
                    <div className="grid grid-cols-2 gap-3 sm:gap-4 mb-6 sm:mb-8 text-left bg-cric-bg rounded-2xl p-4 sm:p-6 border border-cric-border">
                        <div>
                            <p className="text-sm font-black text-cric-muted uppercase tracking-widest">Format</p>
                            <p className="text-sm font-bold text-cric-text">{selectedMatch.matchType || selectedMatch.format || 'N/A'}</p>
                        </div>
                        <div>
                            <p className="text-sm font-black text-cric-muted uppercase tracking-widest">Venue</p>
                            <p className="text-sm font-bold text-cric-text">{selectedMatch.venue || 'N/A'}</p>
                        </div>
                        <div>
                            <p className="text-sm font-black text-cric-muted uppercase tracking-widest">Date</p>
                            <p className="text-sm font-bold text-cric-text">{formatMatchDate(selectedMatch.startAt, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
                        </div>
                        <div>
                            <p className="text-sm font-black text-cric-muted uppercase tracking-widest">Time</p>
                            <p className="text-sm font-bold text-cric-text">{formatMatchTime(selectedMatch.startAt)}</p>
                        </div>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center">
                        <button
                            onClick={() => navigate(adapters.buildScoreListPath())}
                            className="px-6 py-3 bg-cric-accent text-cric-on-accent font-black rounded-xl hover:bg-[#e55a2b] transition-all uppercase tracking-widest text-sm"
                        >
                            Back to Match List
                        </button>
                        {adapters.allowSettings && <button
                            onClick={() => { setShowSettings(true); }}
                            className="px-6 py-3 bg-cric-bg text-cric-text border border-cric-border font-black rounded-xl hover:bg-cric-border transition-all uppercase tracking-widest text-sm"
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
        return (
            <div className="p-4 sm:p-8 max-w-[1200px] mx-auto min-h-screen bg-cric-bg transition-colors duration-300">
                <div className="bg-cric-card rounded-[2rem] sm:rounded-[2.5rem] p-6 sm:p-12 border border-cric-border shadow-xl max-w-2xl mx-auto text-center">
                    <div className="w-16 h-16 sm:w-20 sm:h-20 mx-auto mb-4 sm:mb-6 bg-green-500/10 rounded-full flex items-center justify-center">
                        <svg className="w-8 h-8 sm:w-10 sm:h-10 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-black font-raj text-cric-text mb-3 sm:mb-4 uppercase tracking-tight">Match Completed</h2>
                    <div className="text-lg sm:text-xl font-black text-cric-text mb-2">
                        {selectedMatch.teams?.[0]?.name} <span className="text-cric-accent">VS</span> {selectedMatch.teams?.[1]?.name}
                    </div>
                    {selectedMatch.result?.description && (
                        <p className="text-cric-accent font-bold text-base sm:text-lg mb-4 sm:mb-6">{selectedMatch.result.description}</p>
                    )}
                    <PlayerOfMatchCard
                        match={selectedMatch}
                        onSaved={() => reloadMatch()}
                        showToast={showToast}
                    />
                    <div className="flex flex-col sm:flex-row justify-center gap-4 sm:gap-8 mb-6 sm:mb-8 mt-6 sm:mt-8">
                        {(selectedMatch.innings || []).map((inn, idx) => (
                            <div key={inn._id || idx} className="bg-cric-bg rounded-2xl p-4 sm:p-6 border border-cric-border text-center min-w-0 sm:min-w-[180px]">
                                <p className="text-sm font-black text-cric-muted uppercase tracking-widest mb-2">
                                    {selectedMatch.teams?.find(t => String(t._id) === String(inn.team?._id || inn.team))?.name || `Team ${idx + 1}`}
                                </p>
                                <p className="text-3xl sm:text-4xl font-black text-cric-text">{inn.runs}/{inn.wickets}</p>
                                <p className="text-sm font-bold text-cric-muted">Overs {formatOvers(inn.balls)}</p>
                                {inn.runRate && <p className="text-sm font-bold text-cric-muted">RR: {inn.runRate.toFixed(2)}</p>}
                            </div>
                        ))}
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center">
                        <button
                            onClick={() => navigate(adapters.buildScoreListPath())}
                            className="px-6 py-3 bg-cric-accent text-cric-on-accent font-black rounded-xl hover:bg-[#e55a2b] transition-all uppercase tracking-widest text-sm"
                        >
                            Back to Match List
                        </button>
                        <button
                            onClick={() => navigate(buildScorePath(selectedMatch._id, 'scorecard'))}
                            className="px-6 py-3 bg-cric-bg text-cric-text border border-cric-border font-black rounded-xl hover:bg-cric-border transition-all uppercase tracking-widest text-sm"
                        >
                            View Scorecard
                        </button>
                        {adapters.buildPublicMatchPath && (
                            <a
                                href={adapters.buildPublicMatchPath(selectedMatch._id)}
                                className="px-6 py-3 bg-cric-bg text-cric-text border border-cric-border font-black rounded-xl hover:bg-cric-border transition-all uppercase tracking-widest text-sm"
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
                </div>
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

    return (
        // overflow-x-clip, not hidden: hidden makes this a scroll box and the
        // sticky Wicket / Submit bar would stop sticking to the screen bottom.
        <div className="min-h-[60vh] bg-cric-bg text-cric-text transition-colors duration-300 max-w-full overflow-x-clip">
            {!socketConnected && (
                <div role="status" className="mx-auto mb-3 max-w-screen-xl rounded-xl border border-amber-500 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-900">
                    Live connection lost. Scores are saved only after confirmation; reconnecting automatically.
                </div>
            )}
            <ScoringMobileBar
                view={view}
                onViewChange={setView}
            />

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
                            <div className="rounded-2xl border border-cric-border bg-cric-card p-4 shadow-sm">
                                <p className="text-sm font-black uppercase tracking-[0.3em] text-cric-accent">Match menu</p>
                                <h2 className="mt-1 text-xl font-black uppercase leading-tight text-cric-text">
                                    {teamShortName(battingTeamTeam) || 'Batting'} vs {teamShortName(bowlingTeamTeam) || 'Bowling'}
                                </h2>
                                <p className="mt-1 text-sm font-semibold text-cric-muted break-words">
                                    {selectedMatch.venue || 'Venue TBC'} · {formatOvers(curInn?.balls)} overs · {curInn?.runs || 0}/{curInn?.wickets || 0}
                                </p>
                                <button
                                    type="button"
                                    onClick={() => setView('score')}
                                    className="score-touch-btn mt-3 w-full rounded-xl bg-cric-accent px-3 py-3 text-sm font-black uppercase tracking-widest text-cric-on-accent"
                                >
                                    Back to scoring controls
                                </button>
                            </div>

                            <div className="rounded-2xl border border-cric-border bg-cric-card p-3 shadow-sm">
                                <h3 className="mb-2 px-1 text-sm font-black uppercase tracking-[0.3em] text-cric-muted">Sections</h3>
                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                    {TABS.map(tab => (
                                        <RouteLink
                                            key={tab.id}
                                            to={buildScorePath(selectedMatch._id, tab.id)}
                                            end={tab.id === 'live'}
                                            onClick={() => setView('live')}
                                            className={() => `score-touch-btn flex items-center justify-between rounded-xl border px-3 py-3 text-sm font-black uppercase tracking-widest transition-all ${activeTab === tab.id ? 'border-cric-accent bg-cric-accent text-cric-on-accent' : 'border-cric-border bg-cric-bg text-cric-muted hover:text-cric-text'}`}
                                        >
                                            <span>{tab.label}</span>
                                            <span aria-hidden="true">&gt;</span>
                                        </RouteLink>
                                    ))}
                                </div>
                            </div>

                            <div className="rounded-2xl border border-cric-border bg-cric-card p-3 shadow-sm">
                                <h3 className="mb-2 px-1 text-sm font-black uppercase tracking-[0.3em] text-cric-muted">Match actions</h3>
                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                    {adapters.allowSettings && (
                                        <button type="button" onClick={() => setShowSettings(true)} className="score-touch-btn rounded-xl border border-cric-border bg-cric-bg px-3 py-3 text-sm font-black uppercase tracking-widest text-cric-text hover:border-cric-accent">
                                            Match settings
                                        </button>
                                    )}
                                    <button type="button" onClick={() => navigate(adapters.buildScoreListPath())} className="score-touch-btn rounded-xl border border-cric-border bg-cric-bg px-3 py-3 text-sm font-black uppercase tracking-widest text-cric-text hover:border-cric-accent">
                                        Match list
                                    </button>
                                    {curInn?.target > 0 && (
                                        <button type="button" onClick={handleStartNext} className="score-touch-btn rounded-xl border border-green-500/30 bg-green-500/10 px-3 py-3 text-sm font-black uppercase tracking-widest text-green-600 hover:bg-green-500 hover:text-white">
                                            Start next innings
                                        </button>
                                    )}
                                    <button type="button" onClick={handleEndInnings} className="score-touch-btn rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-3 text-sm font-black uppercase tracking-widest text-red-500 hover:bg-red-500 hover:text-white">
                                        End innings
                                    </button>
                                    {/* B19: reset wipes the match, so it is not a scorer's button.
                                        The host page sets allowReset only for create_match roles. */}
                                    {adapters.allowReset && (
                                        <>
                                            <button type="button" onClick={handleResetInnings} className="score-touch-btn rounded-xl border border-cric-border bg-cric-bg px-3 py-3 text-sm font-black uppercase tracking-widest text-cric-muted hover:border-cric-accent">
                                                Reset innings
                                            </button>
                                            <button type="button" onClick={handleResetMatch} className="score-touch-btn rounded-xl border border-red-500/30 bg-red-600 px-3 py-3 text-sm font-black uppercase tracking-widest text-white hover:bg-red-700">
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
                <div className="flex bg-cric-card rounded-full p-1 border border-cric-border mb-6 overflow-x-auto no-scrollbar">
                    {TABS.map(tab => (
                        <RouteLink
                            key={tab.id}
                            to={buildScorePath(selectedMatch._id, tab.id)}
                            end={tab.id === 'live'}
                            onClick={() => setView('live')}
                            className={() => `flex-1 flex items-center justify-center gap-1 sm:gap-2 py-2.5 sm:py-4 px-2 sm:px-6 rounded-full transition-all whitespace-nowrap ${activeTab === tab.id ? 'bg-cric-accent text-cric-on-accent shadow-lg shadow-cric-accent/20' : 'text-cric-muted hover:text-cric-text hover:bg-black/5 dark:hover:bg-white/5'}`}
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d={tab.icon} />
                            </svg>
                            <span className="text-sm font-black tracking-widest uppercase">{tab.label}</span>
                        </RouteLink>
                    ))}
                </div>

                {/* Tab Content Area */}
                <div className="flex-1 bg-cric-card rounded-[1.5rem] sm:rounded-[2rem] lg:rounded-[3.5rem] border border-cric-border shadow-2xl p-2 sm:p-4 md:p-8 overflow-y-auto no-scrollbar min-h-[300px] sm:min-h-[400px] lg:min-h-[600px]">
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
                            <h3 className="text-xl font-black font-raj italic uppercase text-cric-accent tracking-tight">Over-by-Over Summary</h3>
                            {(curInn?.oversHistory || []).slice().reverse().map((over, idx) => {
                                const overRuns = over.balls.reduce((s, b) => s + (b.runs || 0) + (b.isWide ? 1 : 0) + (b.isNoBall ? 1 : 0), 0);
                                const overWkts = over.balls.filter(b => b.isWicket).length;
                                const overKey = over._id || (over.overNumber ?? idx);
                                return (
                                    <div key={overKey} className="bg-black/[0.03] dark:bg-white/[0.03] rounded-2xl p-5 border border-cric-border/50">
                                        <div className="flex justify-between items-center mb-3">
                                            <div className="flex items-center gap-3">
                                                <span className="text-cric-accent font-black text-base">Over {over.overNumber + 1}</span>
                                                <span className="text-sm font-bold text-slate-500">
                                                    {over.bowler?.name || bowlingXI.find(p => String(p._id) === String(over.bowler?._id || over.bowler))?.name || 'Bowler'}
                                                </span>
                                            </div>
                                            <div className="text-sm font-black text-cric-text">
                                                {overRuns} run{overRuns !== 1 ? 's' : ''}
                                                {overWkts > 0 && <span className="text-red-500 ml-2">{overWkts} wkt{overWkts !== 1 ? 's' : ''}</span>}
                                                {over.maidenOver && <span className="text-green-500 ml-2">M</span>}
                                            </div>
                                        </div>
                                        <div className="flex gap-2 flex-wrap">
                                            {over.balls.map((b, bi) => {
                                                const isW = b.isWicket;
                                                const is4 = b.runs === 4 && !b.isWide && !b.isNoBall && !b.isWicket;
                                                const is6 = b.runs === 6 && !b.isWide && !b.isNoBall && !b.isWicket;
                                                const notation = isW ? 'W' : b.isWide ? `${b.runs}wd` : b.isNoBall ? `${b.runs}nb` : b.isBye ? `${b.runs}b` : b.isLegBye ? `${b.runs}lb` : b.runs === 0 ? '\u2022' : String(b.runs);
                                                return (
                                                    <div key={b._id || `${overKey}-${bi}`} className={`w-9 h-9 rounded-lg flex items-center justify-center text-sm font-black shrink-0 shadow-sm ${
                                                        isW ? 'bg-red-600 text-white' :
                                                        is6 ? 'bg-purple-600 text-white' :
                                                        is4 ? 'bg-blue-600 text-white' :
                                                        (b.isWide || b.isNoBall) ? 'bg-amber-500 text-white' :
                                                        'bg-black/10 dark:bg-white/10 text-cric-text'
                                                    }`}>{notation}</div>
                                                );
                                            })}
                                        </div>
                                        {over.summary && (
                                            <p className="text-sm text-slate-400 italic mt-3 border-t border-cric-border/30 pt-2">{over.summary}</p>
                                        )}
                                    </div>
                                );
                            })}
                            {(!curInn?.oversHistory || curInn.oversHistory.length === 0) && (
                                <div className="text-center py-12 text-slate-500 italic text-sm">No overs bowled yet.</div>
                            )}
                        </div>
                    )}

                    {activeTab === 'table' && (
                        <div className="space-y-8 animate-fadeIn">
                            <h3 className="text-xl font-black font-raj italic uppercase text-cric-accent tracking-tight">Match Summary Table</h3>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="border-b-2 border-cric-border">
                                            <th className="py-3 pl-4 text-sm font-black text-slate-500 uppercase tracking-widest">Team</th>
                                            <th className="py-3 text-right text-sm font-black text-slate-500 uppercase tracking-widest">Score</th>
                                            <th className="py-3 text-right text-sm font-black text-slate-500 uppercase tracking-widest">Overs</th>
                                            <th className="py-3 text-right text-sm font-black text-slate-500 uppercase tracking-widest">RR</th>
                                            <th className="py-3 text-right text-sm font-black text-slate-500 uppercase tracking-widest pr-4">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {(selectedMatch?.innings || []).map((inn, idx) => {
                                            const teamName = selectedMatch.teams.find(t => String(t._id) === String(inn.team?._id || inn.team))?.name || 'Team';
                                            const ov = formatOvers(inn.balls);
                                            const rr = inn.runRate?.toFixed(2) || (inn.balls > 0 ? (inn.runs / (inn.balls / 6)).toFixed(2) : '0.00');
                                            return (
                                                <tr key={inn._id || idx} className={`border-b border-cric-border/50 ${idx === selectedMatch.currentInnings ? 'bg-cric-accent/5' : ''}`}>
                                                    <td className="py-4 pl-4 font-bold text-sm text-cric-text">
                                                        {teamName}
                                                        {idx === selectedMatch.currentInnings && <span className="ml-2 text-sm bg-cric-accent/20 text-cric-accent px-2 py-0.5 rounded-full font-black uppercase">Batting</span>}
                                                    </td>
                                                    <td className="py-4 text-right font-black text-sm text-cric-text">{inn.runs}/{inn.wickets}</td>
                                                    <td className="py-4 text-right text-sm text-slate-500">{ov}</td>
                                                    <td className="py-4 text-right text-sm text-slate-500">{rr}</td>
                                                    <td className="py-4 text-right text-sm pr-4">
                                                        <span className={`text-sm font-black px-2 py-0.5 rounded-full uppercase ${
                                                            inn.status === 'live' ? 'bg-red-500/20 text-red-500' :
                                                            inn.status === 'completed' ? 'bg-green-500/20 text-green-500' :
                                                            'bg-slate-500/20 text-slate-500'
                                                        }`}>{inn.status || 'upcoming'}</span>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                            {selectedMatch?.result?.description && (
                                <div className="bg-cric-accent/5 rounded-2xl p-5 border border-cric-accent/20 text-center">
                                    <span className="text-sm font-black text-cric-text">{selectedMatch.result.description}</span>
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === 'xi' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-12 animate-fadeIn">
                            {[battingTeamTeam, bowlingTeamTeam].map((team, idx) => (
                                <div key={idx} className="space-y-6">
                                    <div className="flex items-center gap-4 mb-4">
                                        <div className={`w-2 h-8 ${idx === 0 ? 'bg-[#ff6b35]' : 'bg-blue-500'} rounded-full`}></div>
                                        <h3 className="text-2xl font-black font-raj italic uppercase tracking-tighter">{team?.name} XI</h3>
                                    </div>
                                    <div className="space-y-3">
                                        {getPlayingXI(team?._id).map((p, pIdx) => (
                                            <div key={pIdx} className="bg-black/[0.03] dark:bg-white/[0.03] p-4 rounded-2xl border border-cric-border/50 flex justify-between items-center group hover:border-cric-accent/30 transition-all">
                                                <span className="font-bold text-cric-text group-hover:text-cric-accent transition-all">{p.name}</span>
                                                <span className="flex items-center gap-1.5 text-sm font-black text-cric-accent uppercase tracking-widest">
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
                            <div className="w-16 h-16 mx-auto mb-4 bg-cric-bg rounded-full flex items-center justify-center">
                                <svg className="w-8 h-8 text-cric-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                                </svg>
                            </div>
                            <h3 className="text-lg font-black text-cric-muted uppercase tracking-wider mb-2 capitalize">{activeTab}</h3>
                            <p className="text-sm text-cric-muted/70">Media upload feature coming soon</p>
                        </div>
                    )}
                </div>
                        </>
                    )}
                </div>
            </div>

            {/* MODALS */}
            <TieResolutionModal
                isOpen={selectedMatch.status === 'pending_tie_resolution' && selectedMatch.tieResolution !== 'super_over'}
                onResolve={handleResolveTie}
            />

            <SuperOverSetupModal
                isOpen={showSelectionModal === 'super_over_setup' || (selectedMatch.status === 'pending_tie_resolution' && selectedMatch.tieResolution === 'super_over')}
                selectedMatch={selectedMatch}
                battingTeam={(() => {
                    const totalInnings = selectedMatch.innings.length;
                    const isFirstInnOfSO = totalInnings % 2 === 0;
                    return isFirstInnOfSO ? selectedMatch.teams[1] : selectedMatch.teams[0];
                })()}
                bowlingTeam={(() => {
                    const totalInnings = selectedMatch.innings.length;
                    const isFirstInnOfSO = totalInnings % 2 === 0;
                    return isFirstInnOfSO ? selectedMatch.teams[0] : selectedMatch.teams[1];
                })()}
                battingXI={getSquad(
                    (selectedMatch.innings.length % 2 === 0)
                        ? (selectedMatch.teams[1]?._id || selectedMatch.teams[1])
                        : (selectedMatch.teams[0]?._id || selectedMatch.teams[0])
                )}
                bowlingXI={getSquad(
                    (selectedMatch.innings.length % 2 === 0)
                        ? (selectedMatch.teams[0]?._id || selectedMatch.teams[0])
                        : (selectedMatch.teams[1]?._id || selectedMatch.teams[1])
                )}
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
                    <div className="bg-cric-card w-full max-w-4xl max-h-[92vh] rounded-t-2xl sm:rounded-[2rem] lg:rounded-[3.5rem] border border-cric-border shadow-2xl overflow-y-auto animate-zoomIn">
                        <div className="p-4 sm:p-8 md:p-12">
                            <div className="flex justify-between items-start gap-3 mb-4 sm:mb-8 md:mb-12">
                                <h3 className="text-2xl sm:text-3xl md:text-4xl font-black font-raj italic uppercase tracking-tighter text-cric-text leading-none break-words">
                                    {showSelectionModal === 'wicket' ? 'DISMISSAL DETAILS' :
                                        showSelectionModal === 'striker' ? 'SELECT NEW STRIKER' :
                                            showSelectionModal === 'nonStriker' ? 'SELECT NEW NON-STRIKER' :
                                                showSelectionModal === 'bowler' ? 'CHANGE BOWLER' : 'SELECTION'}
                                </h3>
                                <button onClick={() => setShowSelectionModal('')} className="score-touch-btn w-11 h-11 sm:w-12 sm:h-12 shrink-0 rounded-full bg-black/5 dark:bg-white/5 flex items-center justify-center hover:bg-red-500 transition-all text-cric-text hover:text-white">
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
                                    strikerId={strikerId}
                                    nonStrikerId={nonStrikerId}
                                    showToast={showToast}
                                    onConfirm={() => setShowSelectionModal('')}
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
                                        <button key={p._id} onClick={() => setRole(p._id, showSelectionModal)} className="score-touch-btn p-4 sm:p-8 rounded-2xl sm:rounded-[2rem] bg-black/5 dark:bg-white/5 border border-cric-border hover:border-cric-accent hover:bg-cric-accent/5 transition-all text-left min-w-0">
                                            <div className="text-base sm:text-xl font-black text-cric-text">{p.name}</div>
                                            <div className="text-sm font-black text-slate-500 uppercase tracking-widest mt-2 select-none">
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
