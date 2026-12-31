import React, { useMemo, useRef, useState } from 'react';
import { BackButton, Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@shared/ui/shadcn';
import { Icon } from '@shared/ui/icons';
import { useScoringAdapters } from '../ScoringAdapters';
import { formatOvers } from '../components/ScoreManagement/constants';
import RunPad from './RunPad';
import ExtraSheet from './ExtraSheet';
import LastBallBar from './LastBallBar';
import OutSheet from './OutSheet';
import BowlerSheet from './BowlerSheet';
import BattersSheet from './BattersSheet';
import { createTapGuard, optimisticScore, playerName, thisOverMarks, OVER_MARK_TONES } from './simplePad';

const MENU_LINKS = [
  { id: 'live', label: 'Live' },
  { id: 'scorecard', label: 'Scorecard' },
  { id: 'commentary', label: 'Commentary' },
  { id: 'stats', label: 'Stats' },
];

export default function SimpleScorer({
  selectedMatch,
  curInn,
  battingTeam,
  bowlingTeam,
  battingXI = [],
  bowlingXI = [],
  strikerId,
  nonStrikerId,
  bowlerId,
  strikerStats,
  nonStrikerStats,
  activeBowlerStats,
  target = 0,
  isInnings2 = false,
  totalOvers = 0,
  socketConnected = true,
  recordBall,
  undoLastBall,
  reverting = false,
  swapStrike,
  nextBowlerRequired = false,
  showNextBowler = false,
  onSelectBowler,
  onCloseBowler,
  onBowlerCreated,
  bowlerPool = [],
  bowlerQuota = 0,
  lastOverBowlerId = '',
  onEndInnings,
  onResetInnings,
  onResetMatch,
  onOpenFullPad,
}) {
  const adapters = useScoringAdapters();
  const RouteLink = adapters.LinkComponent || 'a';
  const buildScorePath = adapters.buildScorePath;
  const guardRef = useRef(null);
  if (!guardRef.current) guardRef.current = createTapGuard();
  const savingRef = useRef(false);
  const ballSeqRef = useRef(0);

  const [saving, setSaving] = useState(false);
  const [pending, setPending] = useState(null);
  const [error, setError] = useState('');
  const [activeExtra, setActiveExtra] = useState(null);
  const [outOpen, setOutOpen] = useState(false);
  const [battersOpen, setBattersOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [lastBall, setLastBall] = useState(null);

  const disabled = saving || reverting;

  const displayRuns = pending ? pending.runs : (Number(curInn?.runs) || 0);
  const displayBalls = pending ? pending.balls : (Number(curInn?.balls) || 0);
  const displayWickets = Number(curInn?.wickets) || 0;

  const strikerName = playerName(battingXI, strikerId);
  const nonStrikerName = playerName(battingXI, nonStrikerId);
  const bowlerName = playerName(bowlingXI, bowlerId);
  const bowlerOvers = formatOvers(activeBowlerStats?.balls ?? Math.round((activeBowlerStats?.overs || 0) * 6));

  const oversHistory = curInn?.oversHistory || [];
  const lastOver = oversHistory[oversHistory.length - 1];
  const marks = useMemo(() => thisOverMarks(lastOver?.balls || []), [lastOver]);

  const need = Math.max(0, Number(target) - displayRuns);
  const ballsLeft = Math.max(0, (Number(totalOvers) || 0) * 6 - displayBalls);

  const showSavedBall = (savedMatch, runs, extra) => {
    const savedInn = savedMatch?.innings?.[savedMatch?.currentInnings ?? 0];
    const savedOvers = savedInn?.oversHistory || [];
    const savedOver = savedOvers[savedOvers.length - 1];
    const savedBalls = savedOver?.balls || [];
    const savedBall = savedBalls[savedBalls.length - 1] || {
      runs,
      isWide: extra === 'WIDE',
      isNoBall: extra === 'NO BALL',
      isBye: extra === 'BYE',
      isLegBye: extra === 'LEG BYE',
      batsmanOnStrike: curInn?.onStrikeBatsman?._id || curInn?.onStrikeBatsman,
    };
    ballSeqRef.current += 1;
    setLastBall({ ball: savedBall, key: ballSeqRef.current });
  };

  const record = async (runs, extra = null) => {
    if (savingRef.current) return;
    if (!guardRef.current.accept()) return;
    savingRef.current = true;
    setSaving(true);
    setError('');
    setActiveExtra(null);
    setPending(optimisticScore(curInn, { runs, extra }));

    const result = await recordBall({ runs, extra });
    savingRef.current = false;

    if (result?.ok) {
      showSavedBall(result.match, runs, extra);
      setPending(null);
      setSaving(false);
    } else {
      // Let the scorer tap the same ball again at once; the hook reuses its
      // clientBallId because the send failed.
      guardRef.current.reset();
      setPending(null);
      setSaving(false);
      if (result?.error) setError(result.error);
    }
  };

  // OUT → how out → new batter. The last tap records the wicket with one
  // recordBall call; the server decides strike and the incoming end.
  const recordWicket = async (details) => {
    if (savingRef.current) return;
    if (!guardRef.current.accept()) return;
    savingRef.current = true;
    setSaving(true);
    setError('');
    const result = await recordBall({
      runs: details.runs || 0,
      extra: null,
      wicket: {
        type: details.type,
        dismissed: details.dismissed,
        runs: details.runs || 0,
        didCross: details.didCross,
        newBatterId: details.newBatterId,
      },
      fielderId: details.fielderId || '',
    });
    savingRef.current = false;

    if (result?.ok) {
      showSavedBall(result.match, details.runs || 0, null);
      setOutOpen(false);
      setSaving(false);
    } else {
      guardRef.current.reset();
      setSaving(false);
      if (result?.error) setError(result.error);
    }
  };

  const handleUndo = () => {
    if (savingRef.current || reverting) return;
    setError('');
    setLastBall(null);
    undoLastBall?.();
  };

  const handleOut = () => {
    if (savingRef.current) return;
    // The sheet itself spaces out the three taps; don't block the wicket
    // against a previous ball tap or against a fixed clock.
    guardRef.current.reset();
    setOutOpen(true);
  };

  const handleSwapStrike = async () => {
    if (savingRef.current) return;
    setBattersOpen(false);
    await swapStrike?.();
  };

  return (
    <section
      data-testid="simple-scorer"
      aria-label="One-tap scoring"
      className="mx-auto flex w-full max-w-md flex-col gap-2 bg-background pb-1 text-foreground sm:py-4"
    >
      {/* Row 1: back, batting side, net status and the ... menu */}
      <div className="flex h-12 items-center gap-1">
        <BackButton
          label=""
          aria-label="Back"
          navigate={adapters.navigate}
          fallback={adapters.buildScoreListPath?.() || '/'}
          className="min-h-12 min-w-12 px-2"
        />
        <h1 className="min-w-0 flex-1 truncate text-base font-bold text-foreground">
          {battingTeam?.name || curInn?.team?.name || 'Batting'}
        </h1>
        <span
          className="flex shrink-0 items-center gap-1 text-sm font-bold text-muted-foreground"
          title={socketConnected ? 'Connected' : 'Offline'}
        >
          <Icon name={socketConnected ? 'cloud' : 'cloudOff'} className="size-4" />
          <span>{socketConnected ? 'Online' : 'Offline'}</span>
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-12 min-h-12 min-w-12"
          aria-label="More options"
          onClick={() => setMenuOpen(true)}
        >
          <Icon name="more" className="size-5" aria-hidden="true" />
        </Button>
      </div>

      {/* Row 2: big score and overs */}
      <div className="flex h-16 items-end justify-between gap-2">
        <div
          className="font-display text-score-hero font-bold leading-none tabular-nums text-foreground"
          aria-live="polite"
          aria-atomic="true"
        >
          {displayRuns}/{displayWickets}
        </div>
        <span className="pb-1 text-base font-bold tabular-nums text-muted-foreground">
          {formatOvers(displayBalls)} ov
        </span>
      </div>

      {/* Row 3: target or chase line */}
      <p className="flex h-6 items-center truncate text-sm font-semibold text-muted-foreground">
        {isInnings2 && target > 0
          ? `Target ${target} · need ${need} from ${ballsLeft} balls`
          : `${bowlingTeam?.name || 'Bowling'} bowling`}
      </p>

      {/* Row 4: striker and non-striker — tap either to correct the strike */}
      <div className="flex h-12 items-center gap-2">
        <button
          type="button"
          className="min-h-12 min-w-0 flex-1 rounded-lg border border-border bg-card px-2 py-0.5 text-left"
          onClick={() => setBattersOpen(true)}
        >
          <span className="block truncate text-sm font-bold text-foreground">
            <span className="text-link" aria-hidden="true">•</span> {strikerName || '—'}
            <span className="sr-only"> on strike</span>
          </span>
          <span className="block text-sm font-bold tabular-nums text-muted-foreground">
            {strikerStats?.runs || 0} ({strikerStats?.balls || 0})
          </span>
        </button>
        <button
          type="button"
          className="min-h-12 min-w-0 flex-1 rounded-lg border border-border bg-card px-2 py-0.5 text-left"
          onClick={() => setBattersOpen(true)}
        >
          <span className="block truncate text-sm font-bold text-foreground">{nonStrikerName || '—'}</span>
          <span className="block text-sm font-bold tabular-nums text-muted-foreground">
            {nonStrikerStats?.runs || 0} ({nonStrikerStats?.balls || 0})
          </span>
        </button>
      </div>

      {/* Row 5: bowler figures */}
      <div className="flex h-10 items-center justify-between gap-2 rounded-lg border border-border bg-card px-2">
        <span className="truncate text-sm font-bold text-foreground">{bowlerName || '—'}</span>
        <span className="shrink-0 text-sm font-bold tabular-nums text-muted-foreground">
          {bowlerOvers}-{activeBowlerStats?.maidens || 0}-{activeBowlerStats?.runs || 0}-{activeBowlerStats?.wickets || 0}
        </span>
      </div>

      {/* Row 6: this over */}
      <div className="flex h-8 items-center gap-1.5 overflow-hidden">
        <span className="shrink-0 text-sm font-bold text-muted-foreground">This over:</span>
        {marks.length === 0 ? (
          <span className="text-sm font-semibold text-muted-foreground">—</span>
        ) : (
          marks.map((mark) => (
            <span
              key={mark.key}
              title={mark.label}
              className={`flex h-7 min-w-7 shrink-0 items-center justify-center rounded-md px-1 text-sm font-bold tabular-nums ${OVER_MARK_TONES[mark.tone] || OVER_MARK_TONES.run}`}
            >
              {mark.text}
            </span>
          ))
        )}
      </div>

      <RunPad
        disabled={disabled}
        onRun={(runs) => record(runs, null)}
        onExtra={(extra) => {
          if (disabled) return;
          setActiveExtra(extra);
        }}
        onOut={handleOut}
      />

      <Button
        type="button"
        variant="outline"
        className="h-14 min-h-14 w-full rounded-xl text-base font-bold"
        disabled={disabled || !selectedMatch}
        onClick={handleUndo}
      >
        <Icon name="undo" className="size-5" aria-hidden="true" />
        <span>Undo</span>
      </Button>

      {error ? (
        <div
          role="alert"
          className="fixed inset-x-3 top-3 z-50 mx-auto flex max-w-md items-start gap-2 rounded-xl border border-destructive bg-destructive/10 px-3 py-2 text-sm font-bold text-destructive"
        >
          <Icon name="warning" className="mt-0.5 size-4" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      <LastBallBar
        ball={lastBall?.ball}
        showKey={lastBall?.key}
        battingXI={battingXI}
        onUndo={handleUndo}
      />

      <ExtraSheet
        extra={activeExtra}
        onClose={() => setActiveExtra(null)}
        onPick={(extra, runs) => record(runs, extra)}
      />

      <OutSheet
        open={outOpen}
        isFreeHit={Boolean(curInn?.isFreeHit)}
        match={selectedMatch}
        curInn={curInn}
        battingXI={battingXI}
        bowlingXI={bowlingXI}
        strikerId={strikerId}
        nonStrikerId={nonStrikerId}
        onClose={() => setOutOpen(false)}
        onConfirm={recordWicket}
      />

      <BowlerSheet
        open={showNextBowler}
        required={nextBowlerRequired}
        curInn={curInn}
        bowlers={bowlerPool}
        quota={bowlerQuota}
        totalOvers={totalOvers}
        lastOverBowlerId={lastOverBowlerId}
        onSelect={onSelectBowler}
        onClose={onCloseBowler}
        onPlayerCreated={onBowlerCreated}
        createTeamPlayer={adapters.createTeamPlayer}
        teamId={bowlingTeam?._id}
        showToast={adapters.showToast}
      />

      <BattersSheet
        open={battersOpen}
        strikerName={strikerName}
        nonStrikerName={nonStrikerName}
        strikerStats={strikerStats}
        nonStrikerStats={nonStrikerStats}
        onClose={() => setBattersOpen(false)}
        onSwapStrike={handleSwapStrike}
      />

      <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-display text-title-card">Match actions</DialogTitle>
            <DialogDescription className="text-sm">
              Switch view or manage this match.
            </DialogDescription>
          </DialogHeader>

          <nav className="flex flex-col gap-2" aria-label="Match views">
            {MENU_LINKS.map((item) => (
              <RouteLink
                key={item.id}
                to={buildScorePath(selectedMatch._id, item.id)}
                onClick={() => setMenuOpen(false)}
                className="flex min-h-12 items-center rounded-lg border border-border bg-background px-3 text-sm font-bold text-foreground hover:bg-border/60"
              >
                {item.label}
              </RouteLink>
            ))}
          </nav>

          <div className="flex flex-col gap-2">
            <Button
              type="button"
              variant="outline"
              className="min-h-12 justify-start"
              onClick={() => {
                adapters.copyOverlayLink?.();
              }}
            >
              Copy OBS link
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-12 justify-start"
              onClick={() => {
                setMenuOpen(false);
                adapters.openIssueReport?.();
              }}
            >
              Report an issue
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-12 justify-start"
              onClick={() => {
                setMenuOpen(false);
                onOpenFullPad?.();
              }}
            >
              Full scoring pad
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="min-h-12 justify-start"
              onClick={() => {
                setMenuOpen(false);
                onEndInnings?.();
              }}
            >
              End innings
            </Button>
            {adapters.allowReset ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-12 justify-start"
                  onClick={() => {
                    setMenuOpen(false);
                    onResetInnings?.();
                  }}
                >
                  Reset innings
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  className="min-h-12 justify-start"
                  onClick={() => {
                    setMenuOpen(false);
                    onResetMatch?.();
                  }}
                >
                  Reset match
                </Button>
              </>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
