import React from 'react'
import { cn } from '../shadcn/utils'
import { Badge } from '../shadcn/display'
import { EntityAvatar } from './EntityAvatar'

/**
 * One match in any list (Home, Matches, a team's or a series' fixtures).
 *
 * teams:  two entries { name, logo?, score?: '292/7', overs?: '20.0', won?: boolean }.
 *         A side with no score yet reads "Yet to bat" (never 0/0) once the
 *         match is live or finished; before the start the score is left empty.
 * status: 'live' | 'upcoming' | 'result'
 * result: the result line ("Sky Sports won by 9 wickets"), Night Ink text:
 *         blue would look like a link.
 * meta:   tournament, ground or date, one line.
 * as:     pass the router Link (and `to`) to make the whole row a link.
 */
export function MatchRow({ teams = [], status = 'result', result, meta, startLabel, as: Comp = 'div', className, ...props }) {
  const interactive = Comp !== 'div' || Boolean(props.onClick)
  const finished = status === 'result'
  return (
    <Comp
      data-slot="match-row"
      className={cn(
        '@container flex flex-col gap-2 rounded-xl border border-border bg-card p-4 text-card-foreground',
        interactive &&
          'outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        className,
      )}
      {...props}
    >
      {meta || status !== 'result' ? (
        <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
          <span className="min-w-0 truncate">{meta}</span>
          {status === 'live' ? <Badge variant="live">Live</Badge> : null}
          {status === 'upcoming' ? <Badge variant="neutral">Upcoming</Badge> : null}
        </div>
      ) : null}
      <ul className="flex flex-col gap-1.5">
        {teams.map((team, index) => {
          const lost = finished && team.won === false
          return (
            <li key={team.name || index} data-slot="match-row-team" className="flex items-center justify-between gap-3">
              <span className={cn('flex min-w-0 items-center gap-2 font-semibold', lost && 'text-muted-foreground')}>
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
                ) : status === 'upcoming' ? null : (
                  <span className="text-sm text-muted-foreground">Yet to bat</span>
                )}
              </span>
            </li>
          )
        })}
      </ul>
      {result ? <p className="text-sm font-semibold text-foreground">{result}</p> : null}
      {!result && startLabel ? <p className="text-sm text-muted-foreground">{startLabel}</p> : null}
    </Comp>
  )
}
