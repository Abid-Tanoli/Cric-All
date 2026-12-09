import React from "react";
import { Link } from "react-router-dom";
import { teamInitials } from "../utils/teamDisplay";
import { teamId, tournamentChampion } from "../utils/tournamentChampion";
import { Icon } from "@shared/ui/icons";

// The champion card under the tournament header (a light card, design D2). It renders only
// when the API says the tournament is completed and a winner is decided, so a
// tie, no-result or in-progress tournament keeps the clean hero it has today.
export default function TournamentChampionHero({ tournament, overview = {} }) {
  const champion = tournamentChampion(tournament, overview);
  if (!champion) return null;

  const { winner, runnerUp } = champion;
  const winnerId = teamId(winner);

  return (
    <div
      data-testid="tournament-champion-badge"
      className="flex max-w-full flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-border bg-card px-4 py-3"
    >
      <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-xl text-primary-foreground"><Icon name="trophy" /></span>
      {winner.logo ? (
        <img
          src={winner.logo}
          alt={`${winner.name} logo`}
          className="h-11 w-11 shrink-0 rounded-full border border-border object-cover"
        />
      ) : (
        <div
          aria-label={`${winner.name} logo`}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-sm font-bold text-foreground"
        >
          {teamInitials(winner.name)}
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-muted-foreground">Champions</p>
        {winnerId ? (
          <Link
            to={`/teams/${winnerId}`}
            className="block truncate font-display text-title-card font-semibold text-link hover:underline"
          >
            {winner.name}
          </Link>
        ) : (
          <p className="block truncate font-display text-title-card font-semibold text-foreground">{winner.name}</p>
        )}
      </div>
      {runnerUp && (
        <p className="w-full text-sm text-muted-foreground sm:ml-auto sm:w-auto sm:max-w-[45%] sm:text-right">
          Runners-up: <span className="break-words">{runnerUp.name}</span>
        </p>
      )}
    </div>
  );
}
