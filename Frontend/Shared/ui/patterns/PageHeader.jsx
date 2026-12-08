import React from 'react'
import { cn } from '../shadcn/utils'
import { Badge } from '../shadcn/display'
import { Icon } from '../icons'

/**
 * The one h1 of a list page (Matches, Tournaments, Teams, Players, Rankings,
 * News). Light, never a Night Ink band (decision 1), no icon before the title.
 * `breadcrumbs` (nodes, e.g. router Links) show on desktop only; phones have
 * the Back bar. `action` holds at most one main button.
 */
export function PageHeader({ title, description, action, breadcrumbs, className }) {
  return (
    <header
      data-slot="page-header"
      className={cn('flex flex-col gap-3 pb-4 pt-4 sm:flex-row sm:items-end sm:justify-between sm:pt-6', className)}
    >
      <div className="min-w-0">
        {breadcrumbs?.length ? (
          <nav aria-label="Breadcrumb" className="mb-2 hidden lg:block">
            <ol className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
              {breadcrumbs.map((crumb, index) => (
                <li key={index} className="flex items-center gap-1">
                  {index > 0 ? <Icon name="chevron" /> : null}
                  {crumb}
                </li>
              ))}
            </ol>
          </nav>
        ) : null}
        <h1 className="font-display text-title-page font-bold text-foreground">{title}</h1>
        {description ? <p className="mt-1 text-muted-foreground">{description}</p> : null}
      </div>
      {action ? <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div> : null}
    </header>
  )
}

/**
 * An h2 above a section: title, an optional count ("8 teams") and an
 * optional action on the right (a "See all" link). Always Night Ink text:
 * a blue heading looks like a link.
 */
export function SectionHeader({ title, count, description, action, as: Tag = 'h2', id, className }) {
  return (
    <div data-slot="section-header" className={cn('flex items-end justify-between gap-3', className)}>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <Tag id={id} className="font-display text-title-section font-semibold text-foreground">
            {title}
          </Tag>
          {count != null && count !== '' ? <Badge variant="neutral">{count}</Badge> : null}
        </div>
        {description ? <p className="mt-0.5 text-muted-foreground">{description}</p> : null}
      </div>
      {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
    </div>
  )
}
