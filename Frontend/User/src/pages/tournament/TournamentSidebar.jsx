import React from "react";
import { Link } from "react-router-dom";

// ---------------------------------------------------------------------------
// Tournament hub right sidebar
// ---------------------------------------------------------------------------
//
// Shown on Home / Fixtures / Table / Stats / Teams. Reads from the two already
// loaded payloads — the existing points table (via GET /tournaments/:id/standings)
// and the shared stats service (via GET /tournaments/:id/stats) — so it never
// computes a second, possibly divergent, set of numbers.
//
// Fixed, documented order and sizes:
//   1. Mini points table — top 8 (or the knockout bracket when there are no
//      points rows, because a pure knockout has no league table)
//   2. Top Wicket Takers  — top 3
//   3. Top Run Scorers    — top 3

export const MINI_TABLE_SIZE = 8;
export const LEADER_SIZE = 3;
export const SIDEBAR_BRACKET_STAGES = 3;

function TeamRow({ row, index }) {
  const team = row.team || {};
  return (
    <Link
      to={`/teams/${team._id}`}
      className="flex min-h-11 items-center gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-accent"
    >
      <span className="w-4 text-sm tabular-nums text-muted-foreground">{index + 1}</span>
      <span className="flex size-6 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-muted">
        {team.logo ? (
          <img src={team.logo} alt="" className="w-full h-full object-contain" />
        ) : (
          <span className="text-sm font-semibold text-muted-foreground">{(team.shortName || team.name || "T").charAt(0)}</span>
        )}
      </span>
      <span className="flex-1 truncate text-sm font-semibold text-foreground">{team.name || team.shortName || "Team"}</span>
      <span className="text-sm tabular-nums text-muted-foreground">{row.matchesPlayed || 0}M</span>
      <span className="w-6 text-right text-sm font-bold tabular-nums text-foreground">{row.points || 0}</span>
    </Link>
  );
}

function LeaderRow({ player, index, metric, value }) {
  const name = player?.name || "Unknown";
  const id = player?.playerId || player?._id;
  return (
    <Link
      to={id ? `/players/${id}` : "#"}
      className="flex min-h-11 items-center gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-accent"
    >
      <span className="w-4 text-sm tabular-nums text-muted-foreground">{index + 1}</span>
      <span className="flex-1 min-w-0">
        <span className="block truncate text-sm font-semibold text-foreground">{name}</span>
        <span className="block truncate text-sm text-muted-foreground">{player?.team || ""}</span>
      </span>
      <span className="text-sm font-bold tabular-nums text-foreground">
        {value} <span className="font-normal text-muted-foreground">{metric}</span>
      </span>
    </Link>
  );
}

function BracketMatchRow({ match }) {
  if (match?.placeholder) {
    return (
      <div className="rounded-lg bg-muted px-2 py-1.5">
        <span className="block truncate text-sm font-semibold text-muted-foreground">{match.label || "TBD"}</span>
        <span className="block text-sm text-muted-foreground">Awaiting previous round</span>
      </div>
    );
  }

  const teams = match?.teams || [];
  return (
    <Link
      to={match?.matchId ? `/match/${match.matchId}` : "#"}
      className="block min-h-11 rounded-lg px-2 py-1.5 transition-colors hover:bg-accent"
    >
      <span className="block truncate text-sm font-semibold text-foreground">
        {teams.map((team) => `${team.isWinner ? "✓ " : ""}${team.shortName || team.name}`).join(" vs ") || "TBD"}
      </span>
      <span className="block truncate text-sm text-muted-foreground">
        {match?.result?.description ||
          teams.map((team) => (team.score ? team.score.text : "-")).join(" - ")}
      </span>
    </Link>
  );
}

function BracketPreview({ bracket }) {
  const stages = (bracket?.stages || [])
    .filter((stage) => (stage.matches || []).length > 0)
    .slice(-SIDEBAR_BRACKET_STAGES);

  return (
    <div className="p-2 space-y-2">
      {stages.map((stage) => (
        <div key={stage.stage}>
          <p className="px-2 pb-1 text-sm font-semibold text-muted-foreground">{stage.label}</p>
          <div className="space-y-0.5">
            {(stage.matches || []).map((match, index) => (
              <BracketMatchRow key={match.matchId || `${stage.stage}-${index}`} match={match} />
            ))}
          </div>
        </div>
      ))}
      {bracket?.champion?._id && (
        <Link
          to={`/teams/${bracket.champion._id}`}
          className="flex min-h-11 items-center gap-2 rounded-lg bg-success/5 px-2 py-1.5 transition-colors hover:bg-accent"
        >
          <span className="text-sm font-semibold text-success">Champion</span>
          <span className="flex-1 truncate text-sm font-semibold text-foreground">
            {bracket.champion.name || bracket.champion.shortName}
          </span>
        </Link>
      )}
    </div>
  );
}

export default function TournamentSidebar({ standings = [], bracket = null, stats = null }) {
  const miniTable = [...standings].slice(0, MINI_TABLE_SIZE);
  const hasBracket = Boolean(bracket?.isKnockout);
  const showBracket = hasBracket && miniTable.length === 0;
  const wicketTakers = (stats?.topWicketTakers || []).slice(0, LEADER_SIZE);
  const runScorers = (stats?.topRunScorers || []).slice(0, LEADER_SIZE);

  return (
    <div className="space-y-4" data-testid="tournament-sidebar">
      <section className="overflow-hidden rounded-xl border border-border bg-card" data-testid="sidebar-table">
        <h3 className="border-b border-border px-4 py-3 text-base font-semibold text-foreground">
          {showBracket ? "Knockout" : "Points table"}
        </h3>
        {showBracket ? (
          <BracketPreview bracket={bracket} />
        ) : miniTable.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">No standings yet</p>
        ) : (
          <div className="p-2 space-y-0.5">
            {miniTable.map((row, index) => (
              <TeamRow key={row.team?._id || index} row={row} index={index} />
            ))}
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-xl border border-border bg-card" data-testid="sidebar-wickets">
        <h3 className="border-b border-border px-4 py-3 text-base font-semibold text-foreground">
          Top wicket takers
        </h3>
        {wicketTakers.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">No bowling stats yet</p>
        ) : (
          <div className="p-2 space-y-0.5">
            {wicketTakers.map((player, index) => (
              <LeaderRow key={player.playerId || index} player={player} index={index} metric="wkts" value={player.wickets || 0} />
            ))}
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-xl border border-border bg-card" data-testid="sidebar-runs">
        <h3 className="border-b border-border px-4 py-3 text-base font-semibold text-foreground">
          Top run scorers
        </h3>
        {runScorers.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">No batting stats yet</p>
        ) : (
          <div className="p-2 space-y-0.5">
            {runScorers.map((player, index) => (
              <LeaderRow key={player.playerId || index} player={player} index={index} metric="runs" value={player.runs || 0} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
