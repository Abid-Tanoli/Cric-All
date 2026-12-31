import React, { useEffect, useState } from 'react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Label,
  NativeSelect,
} from '@shared/ui/shadcn';
import { WICKET_TYPES, CROSSING_WICKET_TYPES } from '../components/ScoreManagement/constants';
import { allOutWickets } from '../utils/sideSize';
import { availableBatters } from '../utils/availableBatters';
import { playerName } from './simplePad';

// The first sheet keeps the common dismissals in view; the rest are one More
// tap away. Every type comes from WICKET_TYPES, so no new type is invented.
const PRIMARY_TYPES = ['bowled', 'caught', 'run out', 'lbw', 'stumped'];
// Backend/src/services/scoring/freeHit.js: on a free hit only NON_BOWLER_DISMISSALS
// are allowed, and of those the brief offers these three.
const FREE_HIT_TYPES = ['run out', 'obstructing the field', 'hit the ball twice'];
const FIELDER_TYPES = ['caught', 'stumped', 'run out', 'obstructing the field'];
const FREE_HIT_NOTE = 'Free hit: only run out, obstructing the field or hit the ball twice can dismiss a batter.';

const TYPE_LABELS = {
  bowled: 'Bowled',
  caught: 'Caught',
  'run out': 'Run out',
  lbw: 'LBW',
  stumped: 'Stumped',
  'hit wicket': 'Hit wicket',
  'obstructing the field': 'Obstructing the field',
  'hit the ball twice': 'Hit the ball twice',
  'timed out': 'Timed out',
};

const labelFor = (type) => TYPE_LABELS[type] || type.charAt(0).toUpperCase() + type.slice(1);

const choiceButton = 'min-h-12 h-12 rounded-xl text-sm font-bold';

export default function OutSheet({
  open,
  isFreeHit = false,
  match,
  curInn,
  battingXI = [],
  bowlingXI = [],
  strikerId,
  nonStrikerId,
  onClose,
  onConfirm,
}) {
  const [showAll, setShowAll] = useState(false);
  const [selectedType, setSelectedType] = useState('');
  const [dismissed, setDismissed] = useState('striker');
  const [runs, setRuns] = useState(0);
  const [didCross, setDidCross] = useState(false);
  const [fielderId, setFielderId] = useState('');

  useEffect(() => {
    if (!open) {
      setShowAll(false);
      setSelectedType('');
      setDismissed('striker');
      setRuns(0);
      setDidCross(false);
      setFielderId('');
    }
  }, [open]);

  if (!open) return null;

  const strikerName = playerName(battingXI, strikerId) || 'Striker';
  const nonStrikerName = playerName(battingXI, nonStrikerId) || 'Non-striker';
  const isCrossing = CROSSING_WICKET_TYPES.includes(selectedType);
  const showFielder = FIELDER_TYPES.includes(selectedType);
  const isLastWicket = (Number(curInn?.wickets) || 0) >= allOutWickets(match) - 1;
  const nextBatters = isLastWicket
    ? []
    : availableBatters({ battingXI, curInn, strikerId, nonStrikerId });

  const firstTypes = isFreeHit
    ? WICKET_TYPES.filter((type) => FREE_HIT_TYPES.includes(type))
    : showAll
      ? WICKET_TYPES
      : PRIMARY_TYPES;

  const close = () => onClose?.();

  const confirm = (newBatterId) => {
    onConfirm?.({
      type: selectedType,
      dismissed: isCrossing ? dismissed : undefined,
      runs: isCrossing ? runs : 0,
      didCross: isCrossing ? didCross : false,
      fielderId: showFielder ? fielderId : '',
      newBatterId,
    });
  };

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => { if (!nextOpen) close(); }}>
      <DialogContent className="sm:max-w-sm">
        {!selectedType ? (
          <>
            <DialogHeader>
              <DialogTitle className="font-display text-title-card">How out?</DialogTitle>
              <DialogDescription className="text-sm font-semibold text-foreground">
                {isFreeHit
                  ? FREE_HIT_NOTE
                  : 'One tap to choose the dismissal.'}
              </DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="How out">
              {firstTypes.map((type) => (
                <Button
                  key={type}
                  type="button"
                  variant="outline"
                  className={choiceButton}
                  onClick={() => setSelectedType(type)}
                >
                  {labelFor(type)}
                </Button>
              ))}
              {!isFreeHit && !showAll && (
                <Button
                  type="button"
                  variant="outline"
                  className={choiceButton}
                  onClick={() => setShowAll(true)}
                >
                  More
                </Button>
              )}
            </div>
            {showAll && (
              <Button type="button" variant="ghost" className="min-h-12" onClick={() => setShowAll(false)}>
                Back
              </Button>
            )}
            <Button type="button" variant="ghost" className="min-h-12" onClick={close}>
              Cancel
            </Button>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="font-display text-title-card">{labelFor(selectedType)}</DialogTitle>
              <DialogDescription className="text-sm font-semibold text-foreground">
                {isFreeHit ? FREE_HIT_NOTE : 'Finish the details, then tap the new batter.'}
              </DialogDescription>
            </DialogHeader>

            {isCrossing && (
              <div className="space-y-2">
                <Label htmlFor="simple-wicket-dismissed" className="text-sm font-bold text-muted-foreground">
                  Who is out
                </Label>
                <NativeSelect
                  id="simple-wicket-dismissed"
                  value={dismissed}
                  onChange={(event) => setDismissed(event.target.value)}
                  className="text-sm font-bold"
                >
                  <option value="striker">{strikerName} (Striker)</option>
                  <option value="nonStriker">{nonStrikerName} (Non-striker)</option>
                </NativeSelect>

                <p id="simple-wicket-runs-label" className="pt-1 text-sm font-bold text-muted-foreground">
                  Runs completed
                </p>
                <div className="grid grid-cols-7 gap-1" role="group" aria-labelledby="simple-wicket-runs-label">
                  {[0, 1, 2, 3, 4, 5, 6].map((value) => (
                    <Button
                      key={value}
                      type="button"
                      variant={runs === value ? 'default' : 'outline'}
                      className="h-12 min-h-12 rounded-xl px-1 text-sm font-bold tabular-nums"
                      aria-pressed={runs === value}
                      onClick={() => setRuns(value)}
                    >
                      {value}
                    </Button>
                  ))}
                </div>

                <label
                  htmlFor="simple-wicket-crossed"
                  className="flex min-h-12 items-center gap-3 rounded-lg border border-border bg-background px-3"
                >
                  <input
                    id="simple-wicket-crossed"
                    type="checkbox"
                    checked={didCross}
                    onChange={(event) => setDidCross(event.target.checked)}
                    className="size-5 accent-[var(--destructive)]"
                  />
                  <span className="text-sm font-bold text-foreground">Batters crossed</span>
                </label>
              </div>
            )}

            {showFielder && (
              <div className="space-y-2">
                <Label htmlFor="simple-wicket-fielder" className="text-sm font-bold text-muted-foreground">
                  Fielder
                </Label>
                <NativeSelect
                  id="simple-wicket-fielder"
                  value={fielderId}
                  onChange={(event) => setFielderId(event.target.value)}
                  className="text-sm font-bold"
                >
                  <option value="">No fielder</option>
                  {bowlingXI.map((player) => {
                    const id = player?._id || player;
                    return <option key={id} value={id}>{player.name || 'Player'}</option>;
                  })}
                </NativeSelect>
              </div>
            )}

            <div className="space-y-2">
              {isLastWicket ? (
                <>
                  <p className="text-sm font-bold text-muted-foreground">No new batter needed — last wicket.</p>
                  <Button
                    type="button"
                    variant="destructive"
                    className="min-h-12 w-full rounded-xl text-base font-bold"
                    onClick={() => confirm(undefined)}
                  >
                    Confirm wicket
                  </Button>
                </>
              ) : (
                <>
                  <p className="text-sm font-bold text-muted-foreground">New batter</p>
                  <div className="grid grid-cols-2 gap-2" role="group" aria-label="New batter">
                    {nextBatters.map((player) => {
                      const id = player?._id || player;
                      const stats = curInn?.batting?.find(
                        (row) => String(row.player?._id || row.player) === String(id),
                      );
                      return (
                        <Button
                          key={id}
                          type="button"
                          variant="outline"
                          className="min-h-12 h-auto rounded-xl px-2 py-1 text-left text-sm font-bold"
                          onClick={() => confirm(id)}
                        >
                          <span className="block truncate">{player.name || 'Player'}</span>
                          {stats?.isRetiredHurt && (
                            <span className="block text-sm font-bold text-muted-foreground">Return</span>
                          )}
                        </Button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            <div className="flex gap-2">
              <Button type="button" variant="ghost" className="min-h-12 flex-1" onClick={() => setSelectedType('')}>
                Back
              </Button>
              <Button type="button" variant="ghost" className="min-h-12 flex-1" onClick={close}>
                Cancel
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
