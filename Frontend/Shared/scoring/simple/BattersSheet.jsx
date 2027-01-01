import React from 'react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@shared/ui/shadcn';
import { Icon } from '@shared/ui/icons';

// Tapping either batter opens this sheet. Swap strike calls swapStrike() in
// useMatchScoring, which sends PUT /openers with the two different batter ids.
export default function BattersSheet({
  open,
  strikerName,
  nonStrikerName,
  strikerStats,
  nonStrikerStats,
  onClose,
  onSwapStrike,
}) {
  return (
    <Dialog open={open} onOpenChange={(nextOpen) => { if (!nextOpen) onClose?.(); }}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-display text-title-card">Batters</DialogTitle>
          <DialogDescription className="text-sm font-semibold text-foreground">
            Correct the strike by hand when the code is out of step.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2 rounded-xl border border-border bg-background p-3">
          <p className="flex items-center justify-between gap-2 text-sm font-bold text-foreground">
            <span><span className="text-link" aria-hidden="true">•</span> {strikerName || '—'} <span className="text-muted-foreground">(on strike)</span></span>
            <span className="tabular-nums text-muted-foreground">{strikerStats?.runs || 0} ({strikerStats?.balls || 0})</span>
          </p>
          <p className="flex items-center justify-between gap-2 text-sm font-bold text-foreground">
            <span>{nonStrikerName || '—'}</span>
            <span className="tabular-nums text-muted-foreground">{nonStrikerStats?.runs || 0} ({nonStrikerStats?.balls || 0})</span>
          </p>
        </div>

        <Button
          type="button"
          className="min-h-12 w-full rounded-xl text-base font-bold"
          onClick={() => onSwapStrike?.()}
        >
          <Icon name="swap" className="size-5" aria-hidden="true" />
          <span>Swap strike</span>
        </Button>

        <Button type="button" variant="ghost" className="min-h-12" onClick={() => onClose?.()}>
          Cancel
        </Button>
      </DialogContent>
    </Dialog>
  );
}
