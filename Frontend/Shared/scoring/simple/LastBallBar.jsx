import React, { useEffect, useState } from 'react';
import { Button } from '@shared/ui/shadcn';
import { Icon } from '@shared/ui/icons';
import { lastBallText } from './simplePad';

const LAST_BALL_MS = 4000;

export default function LastBallBar({ ball, showKey, battingXI = [], onUndo }) {
  const [visible, setVisible] = useState(Boolean(ball));

  useEffect(() => {
    if (!ball) {
      setVisible(false);
      return undefined;
    }
    setVisible(true);
    const timer = setTimeout(() => setVisible(false), LAST_BALL_MS);
    return () => clearTimeout(timer);
  }, [ball, showKey]);

  if (!visible || !ball) return null;

  const text = lastBallText(ball, battingXI);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[env(safe-area-inset-bottom,0px)]">
      <div
        role="status"
        className="pointer-events-auto flex w-full max-w-md items-center justify-between gap-2 rounded-t-xl border border-border bg-card px-4 py-1 text-foreground"
      >
        <span className="min-w-0 truncate text-base font-bold">{text}</span>
        <span aria-hidden="true" className="text-muted-foreground">·</span>
        <Button
          type="button"
          variant="ghost"
          className="min-h-12 shrink-0 px-2"
          aria-label="Undo last ball"
          onClick={() => onUndo?.()}
        >
          <Icon name="undo" />
          <span>Undo</span>
        </Button>
      </div>
    </div>
  );
}
