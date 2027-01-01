import React, { useEffect, useState } from 'react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  NativeSelect,
} from '@shared/ui/shadcn';
import { buildBowlerOptions, getOversSummary } from '../utils/nextBowler';

const ROLES = ['Bowler', 'All-Rounder', 'Batting All-Rounder', 'Wicket Keeper', 'Batter'];
const LAST_OVER_REASON = 'Bowled last over';

// One-tap next bowler sheet. Eligibility comes from buildBowlerOptions: the
// last over's bowler is hidden, quota-finished bowlers sit at the bottom
// disabled with the reason, and a new player can still be added.
export default function BowlerSheet({
  open,
  required = false,
  curInn,
  bowlers = [],
  quota = 0,
  totalOvers = 0,
  lastOverBowlerId = '',
  onSelect,
  onClose,
  onPlayerCreated,
  createTeamPlayer,
  teamId,
  showToast,
}) {
  const [showNewPlayer, setShowNewPlayer] = useState(false);
  const [name, setName] = useState('');
  const [role, setRole] = useState('Bowler');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) {
      setShowNewPlayer(false);
      setName('');
      setRole('Bowler');
      setSaving(false);
      setError('');
    }
  }, [open]);

  if (!open) return null;

  const { eligible, ineligible } = buildBowlerOptions({
    bowlers,
    bowlingStats: curInn?.bowling || [],
    lastOverBowlerId,
    quota,
  });
  // The bowler of the last over is never offered. Anyone else with a finished
  // quota stays visible at the bottom, disabled, with the reason shown.
  const quotaFinished = ineligible.filter(
    (option) => !option.reasons?.includes(LAST_OVER_REASON),
  );
  const summary = getOversSummary({ totalOvers, quota, innings: curInn });
  const canCreate = typeof createTeamPlayer === 'function';

  const close = () => onClose?.();

  const handleCreate = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Enter the player name.');
      return;
    }
    if (!canCreate) {
      setError('Player creation is not available here.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const created = await createTeamPlayer({ teamId, name: trimmed, role });
      const player = created?.player || created;
      if (!player?._id) throw new Error('Player was created but no id was returned.');
      onPlayerCreated?.(player);
      setShowNewPlayer(false);
      setName('');
      setRole('Bowler');
      onSelect?.(player._id);
      showToast?.(`${player.name || trimmed} added and selected`, 'success');
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Could not create the player.');
    } finally {
      setSaving(false);
    }
  };

  const row = (option, disabled = false) => (
    <Button
      key={option._id}
      type="button"
      variant="outline"
      disabled={disabled}
      className="min-h-12 h-auto w-full flex-col items-stretch gap-0.5 rounded-xl px-3 py-2 text-left"
      onClick={disabled ? undefined : () => onSelect?.(option._id)}
    >
      <span className="flex w-full items-center justify-between gap-2">
        <span className="truncate text-sm font-bold text-foreground">{option.name}</span>
        <span className="shrink-0 text-sm font-bold tabular-nums text-foreground">
          {option.overs}-{option.maidens}-{option.runs}-{option.wickets}
        </span>
      </span>
      {option.reasons?.length > 0 ? (
        <span className="text-sm font-bold text-destructive">{option.reasons.join(' · ')}</span>
      ) : (
        <span className="text-sm font-bold text-muted-foreground">O-M-R-W</span>
      )}
    </Button>
  );

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => { if (!nextOpen) close(); }}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-display text-title-card">
            {required ? 'Select next bowler' : 'Change bowler'}
          </DialogTitle>
          <DialogDescription className="text-sm font-semibold text-foreground">
            {required
              ? 'Over complete — one tap chooses the next bowler.'
              : `${summary.bowled}/${summary.totalOvers || '-'} overs · quota ${summary.quota || '-'}`}
          </DialogDescription>
        </DialogHeader>

        {canCreate && (
          <div className="space-y-2">
            <Button
              type="button"
              variant="outline"
              className="min-h-12 w-full rounded-xl border-dashed text-sm font-bold"
              onClick={() => setShowNewPlayer((current) => !current)}
            >
              + New player
            </Button>
            {showNewPlayer && (
              <div className="space-y-2 rounded-xl border border-border bg-background p-3">
                <Label htmlFor="simple-new-bowler-name" className="sr-only">Player name</Label>
                <Input
                  id="simple-new-bowler-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Player name"
                  className="text-sm font-bold"
                />
                <Label htmlFor="simple-new-bowler-role" className="sr-only">Player role</Label>
                <NativeSelect
                  id="simple-new-bowler-role"
                  value={role}
                  onChange={(event) => setRole(event.target.value)}
                  className="text-sm font-bold"
                >
                  {ROLES.map((item) => <option key={item} value={item}>{item}</option>)}
                </NativeSelect>
                {error && <p className="text-sm font-bold text-destructive">{error}</p>}
                <Button
                  type="button"
                  className="min-h-12 w-full rounded-xl text-sm font-bold"
                  disabled={saving}
                  onClick={handleCreate}
                >
                  {saving ? 'Creating…' : 'Create & select'}
                </Button>
              </div>
            )}
          </div>
        )}

        <div className="space-y-2" role="group" aria-label="Available bowlers">
          {eligible.length === 0 ? (
            <p className="text-sm font-semibold text-muted-foreground">
              No eligible bowlers left. Add a player or undo the last ball.
            </p>
          ) : eligible.map((option) => row(option))}
        </div>

        {quotaFinished.length > 0 && (
          <div className="space-y-2 border-t border-border pt-3" role="group" aria-label="Quota completed">
            {quotaFinished.map((option) => row(option, true))}
          </div>
        )}

        <Button type="button" variant="ghost" className="min-h-12" onClick={close}>
          Cancel
        </Button>
      </DialogContent>
    </Dialog>
  );
}
