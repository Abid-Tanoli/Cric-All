import React from 'react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@shared/ui/shadcn';
import { EXTRA_CHOICES, EXTRA_LABELS } from './simplePad';

// A no-ball with byes cannot be recorded separately today (Brief 4), so this
// sheet asks only for runs off the bat and never sends NO BALL + BYE together.
const EXTRA_HINT = {
  WIDE: 'Runs with it?',
  'NO BALL': 'Runs off the bat',
  BYE: 'Runs with it?',
  'LEG BYE': 'Runs with it?',
};

export default function ExtraSheet({ extra, onClose, onPick }) {
  const open = Boolean(extra);
  const choices = extra ? EXTRA_CHOICES[extra] || [] : [];

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose?.();
      }}
    >
      <DialogContent className="sm:max-w-sm">
        {extra ? (
          <>
            <DialogHeader>
              <DialogTitle className="font-display text-xl">{EXTRA_LABELS[extra]}</DialogTitle>
              <DialogDescription className="text-base font-semibold text-foreground">
                {EXTRA_HINT[extra]}
              </DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="Runs">
              {choices.map((runs) => (
                <Button
                  key={runs}
                  type="button"
                  variant="outline"
                  size="lg"
                  className="h-14 min-h-14 rounded-xl text-xl font-bold tabular-nums"
                  onClick={() => onPick?.(extra, runs)}
                >
                  {runs}
                </Button>
              ))}
            </div>
            <Button type="button" variant="ghost" className="min-h-12" onClick={() => onClose?.()}>
              Cancel
            </Button>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
