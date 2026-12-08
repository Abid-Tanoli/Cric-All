import React from 'react'
import { cn } from '../shadcn/utils'

/**
 * A switch between views of the same list: All / Live / Upcoming / Results,
 * first and second innings, Team and Player rankings. Neutral (muted track,
 * the chosen one on card colour), never yellow or blue: Tape Yellow is for
 * the one main action of a screen.
 *
 * options: [{ value, label, count? }]
 */
export function Segmented({ label, options = [], value, onChange, className }) {
  return (
    <div
      role="group"
      aria-label={label}
      data-slot="segmented"
      className={cn('no-scrollbar flex w-full max-w-full items-center gap-1 overflow-x-auto rounded-full bg-muted p-1 sm:inline-flex sm:w-auto', className)}
    >
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange?.(option.value)}
            className={cn(
              'inline-flex min-h-11 flex-1 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-4 font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring sm:flex-none',
              active ? 'bg-card text-foreground ring-1 ring-border' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {option.label}
            {option.count != null ? <span className="text-sm tabular-nums text-muted-foreground">{option.count}</span> : null}
          </button>
        )
      })}
    </div>
  )
}
