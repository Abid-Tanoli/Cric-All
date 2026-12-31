import React from 'react';
import { Button } from '@shared/ui/shadcn';
import { Icon } from '@shared/ui/icons';

const RUN_ROWS = [
  [0, 1, 2, 3],
  [4, 6],
];

const EXTRA_BUTTONS = [
  { extra: 'WIDE', label: 'Wide' },
  { extra: 'NO BALL', label: 'No ball' },
];

const EXTRA_BUTTONS_ROW_TWO = [
  { extra: 'BYE', label: 'Bye' },
  { extra: 'LEG BYE', label: 'Leg bye' },
];

const padButton = 'h-16 min-h-16 rounded-xl px-1 text-lg font-bold tabular-nums';
const extraButton = 'h-16 min-h-16 rounded-xl px-1 text-sm font-bold';

export default function RunPad({ disabled = false, onRun, onExtra, onOut }) {
  return (
    <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Scoring pad">
      {RUN_ROWS[0].map((runs) => (
        <Button
          key={runs}
          type="button"
          variant="outline"
          className={padButton}
          disabled={disabled}
          onClick={() => onRun?.(runs)}
        >
          {runs}
        </Button>
      ))}

      {RUN_ROWS[1].map((runs) => (
        <Button
          key={runs}
          type="button"
          variant="outline"
          className={padButton}
          disabled={disabled}
          onClick={() => onRun?.(runs)}
        >
          {runs}
        </Button>
      ))}

      {[...EXTRA_BUTTONS, ...EXTRA_BUTTONS_ROW_TWO].map((item) => (
        <Button
          key={item.extra}
          type="button"
          variant="outline"
          className={extraButton}
          disabled={disabled}
          onClick={() => onExtra?.(item.extra)}
        >
          {item.label}
        </Button>
      ))}

      <Button
        type="button"
        variant="destructive"
        className="col-span-2 h-16 min-h-16 gap-2 rounded-xl px-2 text-base font-bold"
        disabled={disabled}
        onClick={() => onOut?.()}
      >
        <Icon name="out" className="size-5" />
        <span>OUT</span>
      </Button>
    </div>
  );
}
