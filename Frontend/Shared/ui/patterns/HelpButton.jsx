import React from 'react'
import { cn } from '../shadcn/utils'
import { Button } from '../shadcn/button'
import { UrduHint } from '../shadcn/form'
import { Sheet, SheetTrigger, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '../shadcn/overlay'
import { Icon } from '../icons'
import { HELP_TOPICS } from './helpTopics'

/*
 * The "?" on a hard screen (PRD R13, UI-UX §8): a few short steps, one Urdu
 * line, and "Ask on WhatsApp" when the help number is set.
 *
 * The number is not in the code. It comes from VITE_HELP_WHATSAPP at build
 * time (the VPS root .env), so CricAll's own help number can be set or changed
 * with a rebuild. Until it is set, the WhatsApp button stays hidden and the
 * steps still show.
 */

/**
 * The help number as wa.me wants it: digits only, with the country code.
 * A Pakistani number written the local way (0300-1234567) gets 92 in front.
 * Anything that is not 10 to 15 digits gives '' and the button stays hidden.
 */
export function normalizeWhatsappNumber(raw) {
  const digits = String(raw ?? '').replace(/\D/g, '')
  if (!digits) return ''
  const international = digits.startsWith('00')
    ? digits.slice(2)
    : digits.startsWith('0')
      ? `92${digits.slice(1)}`
      : digits
  return international.length >= 10 && international.length <= 15 ? international : ''
}

export const HELP_WHATSAPP_NUMBER = normalizeWhatsappNumber(import.meta.env?.VITE_HELP_WHATSAPP)

/** The wa.me link with a first message that says which screen the person is on. */
export function whatsappHelpLink(number, topicTitle, path) {
  const lines = [`Hi CricAll, I need help: ${topicTitle}`]
  if (path) lines.push(`Page: ${path}`)
  return `https://wa.me/${number}?text=${encodeURIComponent(lines.join('\n'))}`
}

/**
 * `topic` is a key of HELP_TOPICS. `whatsapp` is for tests; screens leave it
 * out and get the build's number.
 */
export function HelpButton({ topic, whatsapp = HELP_WHATSAPP_NUMBER, className }) {
  const help = HELP_TOPICS[topic]
  if (!help) return null
  const number = normalizeWhatsappNumber(whatsapp)
  const path = typeof window !== 'undefined' ? window.location.pathname : ''
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button type="button" variant="outline" size="icon" className={cn('shrink-0', className)} aria-label={`Help: ${help.title}`}>
          <Icon name="help" />
        </Button>
      </SheetTrigger>
      <SheetContent side="bottom" className="sm:inset-x-auto sm:left-1/2 sm:w-full sm:max-w-lg sm:-translate-x-1/2">
        <SheetHeader>
          <SheetTitle className="font-display text-title-card">{help.title}</SheetTitle>
          <SheetDescription className="sr-only">Short steps for this screen.</SheetDescription>
        </SheetHeader>
        <ol className="flex flex-col gap-3">
          {help.steps.map((step, index) => (
            <li key={step} className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted font-display font-bold tabular-nums text-foreground"
              >
                {index + 1}
              </span>
              <span className="pt-0.5 text-foreground">{step}</span>
            </li>
          ))}
        </ol>
        <UrduHint>{help.urdu}</UrduHint>
        {number ? (
          <div className="flex flex-col gap-1 border-t border-border pt-4">
            <Button asChild>
              <a href={whatsappHelpLink(number, help.title, path)} target="_blank" rel="noopener noreferrer">
                <Icon name="message" />
                Ask on WhatsApp
              </a>
            </Button>
            <UrduHint className="text-center">واٹس ایپ پر پوچھیں</UrduHint>
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
