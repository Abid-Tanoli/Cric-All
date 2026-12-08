import React from 'react'
import { cn } from '../shadcn/utils'

/**
 * A group of numbers about one thing (Players, Played, Won, Points, NRR).
 * Two columns on a phone, four in a row from 1024px. Use at most four.
 */
export function StatGrid({ label, children, className }) {
  return (
    <dl data-slot="stat-grid" aria-label={label} className={cn('grid grid-cols-2 gap-3 lg:grid-cols-4', className)}>
      {children}
    </dl>
  )
}

/**
 * One number with its label. Every tile is the same colour: a number's colour
 * would have to mean something (won, lost), and these do not.
 */
export function StatTile({ label, value, hint, className }) {
  return (
    <div data-slot="stat-tile" className={cn('flex min-w-0 flex-col gap-1 rounded-xl border border-border bg-card p-4', className)}>
      <dt className="truncate text-sm font-semibold text-muted-foreground">{label}</dt>
      <dd className="font-display text-2xl font-bold tabular-nums text-foreground">{value ?? '–'}</dd>
      {hint ? <dd className="text-sm text-muted-foreground">{hint}</dd> : null}
    </div>
  )
}
