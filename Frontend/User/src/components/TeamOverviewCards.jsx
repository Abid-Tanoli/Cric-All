import React from 'react';
import { Link } from 'react-router-dom';
import SafeImage from '../../../Shared/components/SafeImage.jsx';
import { Badge } from '@shared/ui/shadcn';
import { EntityAvatar } from '@shared/ui/patterns';
import { formatOvers } from '../utils/matchHelpers';

// PR 7 built these two cards for the team page; PR 8's club page needs the same
// fixture and performer rendering, so they live here and both pages import them.
// The team page passes `teamId` and keeps its opponent/W-L view unchanged; the
// club page passes `club` because both sides may belong to the club, so it
// prints both innings and never a W/L badge.

const idOf = (v) => v?._id || v?.id || v;

export const EMPTY_PERFORMERS = {
  topRunScorer: null,
  topWicketTaker: null,
  bestStrikeRate: null,
  bestPlayers: [],
};

/** Date and time in the visitor's own locale; an undated fixture says so. */
export function formatMatchWhen(startAt) {
  if (!startAt) return 'Date to be confirmed';
  const when = new Date(startAt);
  if (Number.isNaN(when.getTime())) return 'Date to be confirmed';
  return when.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export function formatDecimal(value) {
  return Number.isFinite(Number(value)) ? Number(value).toFixed(2) : '0.00';
}

// A live match can hold an innings record for the side that has not batted
// yet (0/0, no balls): that is not a score, it is "Yet to bat".
const hasStarted = (entry) =>
  Number(entry.runs) > 0 || Number(entry.wickets) > 0 || Number(entry.balls) > 0 || Number(entry.overs) > 0;

/**
 * "154/6 (20.0)" for one team's innings in a match, or "" when it did not bat.
 * `innings.overs` holds whole overs only, so 1.4 overs showed as "(1)" (QA
 * 8 Dec 2026): the overs come from the ball count, like the other match rows.
 */
function scoreLineFor(match, teamId) {
  if (!teamId) return '';
  const innings = (match.innings || []).filter(
    (entry) => String(idOf(entry.team)) === String(teamId) && hasStarted(entry),
  );
  if (innings.length === 0) return '';
  return innings
    .map((entry) => {
      const oversText = Number(entry.balls) > 0 ? formatOvers(entry.balls) : entry.overs ? String(entry.overs) : '';
      const overs = oversText ? ` (${oversText})` : '';
      return `${entry.runs ?? 0}/${entry.wickets ?? 0}${overs}`;
    })
    .join(' & ');
}

/**
 * One fixture card.
 *
 * Team mode (`teamId`): opponent, when, where, both sides' scores, the result
 * sentence and a W/L badge. Club mode (`club`): every side's innings and the
 * result sentence, with a neutral badge, because a club's two teams can be the
 * two sides of the same match. Stacked for a 375px screen in both modes.
 */
export function TeamMatchRow({ match, teamId, live = false, result = false, club = false }) {
  const teams = match.teams || [];
  const opponents = club
    ? []
    : teams.filter((entry) => String(idOf(entry)) !== String(teamId));
  const opponentNames = opponents.map((entry) => entry?.name).filter(Boolean);
  const title = match.title || teams.map((entry) => entry?.name).filter(Boolean).join(' vs ');
  const ourScore = club ? '' : scoreLineFor(match, teamId);
  const theirScore = club ? '' : scoreLineFor(match, opponents[0] ? idOf(opponents[0]) : null);
  const clubScores = club
    ? teams
        .map((entry) => {
          const line = scoreLineFor(match, idOf(entry));
          return line ? `${entry?.name || 'Team'} ${line}` : '';
        })
        .filter(Boolean)
    : [];
  const winnerId = idOf(match.result?.winner);
  const won = Boolean(winnerId) && String(winnerId) === String(teamId);
  const lost = Boolean(winnerId) && !won;
  const resultText = match.result?.description || match.resultText || '';
  const meta = [
    opponentNames.length ? `vs ${opponentNames.join(', ')}` : '',
    match.venue || '',
  ].filter(Boolean).join(' • ');

  return (
    <Link
      to={`/match/${idOf(match)}`}
      className="block px-4 py-3 outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">
            {live ? 'In progress' : formatMatchWhen(match.startAt)}
          </p>
          <p className="mt-1 truncate font-semibold text-foreground">{title}</p>
          {meta ? <p className="truncate text-sm text-muted-foreground">{meta}</p> : null}
          {club && clubScores.length ? (
            <p className="mt-1 text-sm font-semibold tabular-nums text-foreground">{clubScores.join(' • ')}</p>
          ) : null}
          {!club && (ourScore || theirScore) && (
            <p className="mt-1 text-sm font-semibold tabular-nums text-foreground">
              {ourScore || (live ? 'Yet to bat' : '—')} <span className="font-normal text-muted-foreground">vs</span>{' '}
              {theirScore || (live ? 'Yet to bat' : '—')}
            </p>
          )}
          {resultText ? <p className="mt-1 text-sm text-muted-foreground">{resultText}</p> : null}
        </div>
        {live ? (
          <Badge variant="live" className="shrink-0">Live</Badge>
        ) : club ? (
          <Badge variant={result ? 'neutral' : 'outline'} className="shrink-0">
            {result ? 'Result' : 'Upcoming'}
          </Badge>
        ) : result ? (
          <Badge variant={won ? 'success' : lost ? 'destructive' : 'neutral'} className="shrink-0">
            {won ? 'Won' : lost ? 'Lost' : 'No result'}
          </Badge>
        ) : null}
      </div>
    </Link>
  );
}

/** A performer card: photo or initials, name, one key number, link to the player. */
export function PerformerCard({ label, performer, detail }) {
  if (!performer || !performer._id) {
    return (
      <div className="rounded-xl border border-dashed border-border px-4 py-5 text-center">
        <p className="text-sm font-semibold text-muted-foreground">{label}</p>
        <p className="mt-2 text-sm text-muted-foreground">No data yet</p>
      </div>
    );
  }
  return (
    <Link
      to={`/players/${performer._id}`}
      className="flex items-center gap-3 rounded-xl border border-border px-4 py-3 outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
    >
      <EntityAvatar src={performer.imageUrl} name={performer.name || 'Player'} size="md" />
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="truncate font-semibold text-foreground">{performer.name || 'Player'}</p>
        <p className="text-sm text-muted-foreground">{detail(performer)}</p>
      </div>
    </Link>
  );
}
