import React from 'react'
import { cn } from '../shadcn/utils'
import { Button } from '../shadcn/button'
import { Icon } from '../icons'

const TONES = {
  // An award (Player of the Match) or a note: a plain card with a blue icon.
  neutral: { box: 'border-border bg-card text-card-foreground', icon: 'text-link' },
  info: { box: 'border-transparent bg-link/10 text-foreground', icon: 'text-link' },
  // "Check first", a rain delay: the soft warning pair.
  warning: { box: 'border-transparent bg-warning-soft text-warning-soft-foreground', icon: '' },
  danger: { box: 'border-transparent bg-destructive/10 text-foreground', icon: 'text-destructive' },
}

/**
 * A highlighted note inside a page. Warning colours only for real warnings,
 * never for an award.
 */
export function Callout({ icon = 'info', title, children, tone = 'neutral', action, className, ...props }) {
  const style = TONES[tone] || TONES.neutral
  return (
    <div data-slot="callout" data-tone={tone} className={cn('flex items-start gap-3 rounded-xl border p-4', style.box, className)} {...props}>
      <Icon name={icon} className={cn('mt-0.5 text-xl', style.icon)} />
      <div className="min-w-0 flex-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className={cn(title && 'mt-0.5')}>{children}</div> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  )
}

/** Nothing to show yet: one line, and at most one way forward. */
export function EmptyState({ icon = 'info', title, description, action, className }) {
  return (
    <div
      data-slot="empty-state"
      className={cn('flex flex-col items-center gap-2 rounded-xl border border-border bg-card px-4 py-8 text-center', className)}
    >
      <Icon name={icon} className="text-3xl text-muted-foreground" />
      <p className="font-display text-title-card font-semibold text-foreground">{title}</p>
      {description ? <p className="max-w-prose text-muted-foreground">{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  )
}

/**
 * A section that failed to load. Says so plainly and offers one retry; the
 * rest of the page keeps working. On Home, prefer hiding a failed optional
 * section over showing this.
 */
export function ErrorState({ title = 'This did not load', description = 'Check your connection and try again.', onRetry, retryLabel = 'Try again', className }) {
  return (
    <div
      data-slot="error-state"
      role="status"
      className={cn('flex flex-col items-center gap-2 rounded-xl border border-border bg-card px-4 py-8 text-center', className)}
    >
      <Icon name="warning" className="text-3xl text-muted-foreground" />
      <p className="font-display text-title-card font-semibold text-foreground">{title}</p>
      {description ? <p className="max-w-prose text-muted-foreground">{description}</p> : null}
      {onRetry ? (
        <Button variant="outline" className="mt-2" onClick={onRetry}>
          <Icon name="refresh" />
          {retryLabel}
        </Button>
      ) : null}
    </div>
  )
}
