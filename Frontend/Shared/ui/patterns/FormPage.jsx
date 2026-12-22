import React from 'react'
import { cn } from '../shadcn/utils'

/*
 * Template E (docs/brand/07-DESIGN-ARCHITECTURE.md §6): a form or owner
 * screen. Back, the h1 with one line under it, one column at most 640px wide,
 * then the Submit bar, which sticks to the bottom of the screen so the main
 * button is always in reach. No ads on these screens (decision 3).
 */

/**
 * The frame of a form screen. `back` is the page's Back control (a
 * BackButton); `actions` go in the sticky bar at the end. With `onSubmit` the
 * body is a <form>, so Enter and the Submit button both send it. `help` sits
 * beside the title (a HelpButton).
 */
export function FormPage({
  title,
  description,
  back,
  actions,
  onSubmit,
  noValidate,
  formProps,
  children,
  className,
  help,
  titleAs: Title = 'h1',
}) {
  const Body = onSubmit ? 'form' : 'div'
  const bodyProps = onSubmit ? { onSubmit, noValidate, ...formProps } : {}
  return (
    <div data-slot="form-page" className={cn('mx-auto w-full min-w-0 max-w-[40rem]', className)}>
      {back ? <div className="mb-1">{back}</div> : null}
      <header className="flex items-start justify-between gap-3 pb-4 pt-2">
        <div className="min-w-0">
          <Title className="font-display text-title-page font-bold text-foreground">{title}</Title>
          {description ? <p className="mt-1 text-muted-foreground">{description}</p> : null}
        </div>
        {help}
      </header>
      <Body className="flex min-w-0 flex-col gap-6" {...bodyProps}>
        {children}
        {actions ? <FormActions>{actions}</FormActions> : null}
      </Body>
    </div>
  )
}

/**
 * A titled group of fields inside a form ("Club details", "Contact"). A card
 * with a border, never a shadow. The title is an h2; pass `titleAs="h3"` when
 * the FormPage title is itself an h2 (a form inside a screen that has its h1).
 */
export function FormSection({ title, description, children, className, id, titleAs: Heading = 'h2' }) {
  const headingId = id ? `${id}-title` : undefined
  return (
    <section
      data-slot="form-section"
      aria-labelledby={headingId}
      className={cn('flex flex-col gap-4 rounded-xl border border-border bg-card p-4 text-card-foreground sm:p-5', className)}
    >
      {title ? (
        <div>
          <Heading id={headingId} className="font-display text-title-card font-semibold text-foreground">
            {title}
          </Heading>
          {description ? <p className="mt-0.5 text-muted-foreground">{description}</p> : null}
        </div>
      ) : null}
      {children}
    </section>
  )
}

/**
 * The Submit bar: sticks to the bottom of the screen (above the phone's
 * bottom bar in the User app, via --cric-bottom-nav) and holds the main button
 * last, with Cancel or a secondary action before it.
 */
export function FormActions({ children, className }) {
  return (
    <div
      data-slot="form-actions"
      className={cn(
        'sticky bottom-[var(--cric-bottom-nav,0px)] z-20 -mx-4 flex flex-wrap items-center justify-end gap-3 border-t border-border bg-card px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] sm:mx-0 sm:rounded-xl sm:border',
        className,
      )}
    >
      {children}
    </div>
  )
}
