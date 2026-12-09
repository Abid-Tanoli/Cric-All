import React from 'react'
import { cn } from '../shadcn/utils'
import { Badge } from '../shadcn/display'
import { EntityAvatar } from './EntityAvatar'

const BADGE_VARIANT = { live: 'live', upcoming: 'outline', result: 'neutral' }
const DEFAULT_LABEL = { live: 'Live', upcoming: 'Upcoming' }

/**
 * One match in any list (Home, Matches, a team's or a series' fixtures).
 *
 * teams:       two entries { name, logo?, score?: '292/7', overs?: '20.0 ov', won?: boolean }.
 *              While the match is live a side with no score reads "Yet to bat"
 *              (never 0/0); before the start and after the end it stays empty.
 * status:      'live' | 'upcoming' | 'result'
 * statusLabel: the badge text when it is not plain "Live" / "Upcoming"
 *              ("Innings break", "Toss done", "Result", "Abandoned"). A result
 *              shows a badge only when it has a label.
 * note:        a quiet word beside the badge ("Scorecard only").
 * result:      the result line ("Sky Sports won by 9 wickets"), Night Ink text:
 *              blue would look like a link.
 * meta:        tournament, ground or date, one line.
 * inset:       a row inside a grouped card (no border of its own); the caller
 *              puts it in an <li> of a divided list.
 * as:          pass the router Link (and `to`) to make the whole row a link.
 */
export function MatchRow({
  teams = [],
  status = 'result',
  statusLabel,
  note,
  result,
  meta,
  startLabel,
  inset = false,
  as: Comp = 'div',
  className,
  ...props
}) {
  const interactive = Comp !== 'div' || Boolean(props.onClick)
  const finished = status === 'result'
  const badgeText = statusLabel || DEFAULT_LABEL[status]
  return (
    <Comp
      data-slot="match-row"
      className={cn(
        '@container flex flex-col gap-2 text-card-foreground',
        inset ? 'px-4 py-3' : 'rounded-xl border border-border bg-card p-4',
        interactive &&
          (inset
            ? 'outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring'
            : 'outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background'),
        className,
      )}
      {...props}
    >
      {badgeText || note || meta ? (
        <div className="flex flex-col gap-1">
          {badgeText || note ? (
            <div className="flex flex-wrap items-center gap-2">
              {badgeText ? <Badge variant={BADGE_VARIANT[status] || 'neutral'}>{badgeText}</Badge> : null}
              {note ? <span className="text-sm text-muted-foreground">{note}</span> : null}
            </div>
          ) : null}
          {meta ? <p className="text-sm text-muted-foreground">{meta}</p> : null}
        </div>
      ) : null}
      <ul className="flex flex-col gap-1.5">
        {teams.map((team, index) => {
          const lost = finished && team.won === false
          return (
            <li key={team.name || index} data-slot="match-row-team" className="flex items-center justify-between gap-3">
              <span className={cn('flex min-w-0 items-center gap-2 font-semibold @sm:text-lg', lost && 'text-muted-foreground')}>
                <EntityAvatar src={team.logo} name={team.name} size="sm" />
                <span className="truncate">{team.name}</span>
              </span>
              <span className="shrink-0 text-right">
                {team.score ? (
                  <>
                    <span className={cn('font-display text-score-row font-bold tabular-nums', lost && 'text-muted-foreground')}>
                      {team.score}
                    </span>
                    {team.overs ? <span className="ml-1 text-sm tabular-nums text-muted-foreground">({team.overs})</span> : null}
                  </>
                ) : status === 'live' ? (
                  <span className="text-sm text-muted-foreground">Yet to bat</span>
                ) : null}
              </span>
            </li>
          )
        })}
      </ul>
      {result ? <p className="font-semibold text-foreground">{result}</p> : null}
      {!result && startLabel ? <p className="text-sm text-muted-foreground">{startLabel}</p> : null}
    </Comp>
  )
}
