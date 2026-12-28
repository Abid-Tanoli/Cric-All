import { number, idOf, sameId, teamName, longTeamName, playerName, getPlayingXI, getTossLine, statusLabel, formatOvers } from "../utils/matchHelpers";
import { Badge } from "@shared/ui/shadcn";
import { playersPerSide } from "@shared/scoring/utils/sideSize";
import SquadSection from "./SquadSection";
import BattingPositionBadge from "@shared/components/BattingPositionBadge";

export default function PlayingXITab({ match, players, squads }) {
  const currentTeamId = match?.innings?.[match?.currentInnings || 0]?.team;
  const rolesByTeam = new Map((match?.teamRoles || []).map((entry) => [idOf(entry.team), entry]));
  const matchIsLive = ["live", "completed"].includes(String(match?.status || "").toLowerCase());

  const inningsForTeam = (teamId) => (match?.innings || []).find((innings) => sameId(innings.team, teamId));

  // The squads endpoint returns the whole competition squad (tournament ->
  // event -> team roster). Falling back to the team's `players` keeps older
  // standalone matches working; we never slice it into a guessed XI.
  const fullSquadForTeam = (team) => {
    const teamId = idOf(team);
    const entry = (squads?.teams || []).find((row) => sameId(row.team, teamId));
    if (entry?.squad?.length) return entry.squad;
    const matchSquad = (match?.squad15 || []).find((row) => sameId(row.team, teamId))?.players || [];
    if (matchSquad.length) return matchSquad;
    return team?.players || [];
  };

  const sideSize = playersPerSide(match);
  const hasAnnouncedXI = (match?.playingXI || []).some((entry) => (entry.players || []).length === sideSize);

  return (
    <section className="space-y-3 sm:space-y-4">
      {/* D3: a light header; the Night band is for the score only. */}
      <div className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-border bg-card p-4 text-card-foreground sm:p-5">
        <div className="min-w-0">
          <h2 className="font-display text-title-section font-semibold">{hasAnnouncedXI ? "Playing XI" : "Squad"}</h2>
          <p className="mt-1 text-muted-foreground">{hasAnnouncedXI ? getTossLine(match) : "Playing XI not announced"}</p>
        </div>
        <Badge variant="neutral">{statusLabel(match?.status)}</Badge>
      </div>

      <div className="grid gap-3 sm:gap-4 lg:grid-cols-2">
        {(match?.teams || []).map((team) => {
          const teamId = idOf(team);
          const explicitXi = getPlayingXI(match, team);
          const hasXI = explicitXi.length === sideSize;
          const squad = fullSquadForTeam(team);
          const displayPlayers = hasXI ? explicitXi : squad;
          const xiIds = new Set(explicitXi.map(idOf));
          const twelfth = (match?.twelfthMan || []).filter((entry) => sameId(entry.team, team)).map((entry) => entry.player).filter(Boolean);
          const benchMap = new Map();
          if (hasXI) {
            [...squad, ...twelfth].forEach((player) => {
              if (!xiIds.has(idOf(player))) benchMap.set(idOf(player), player);
            });
          }
          const bench = Array.from(benchMap.values());
          const benchIds = new Set(bench.map(idOf));
          const seriesSquad = hasXI
            ? squad.filter((player) => !xiIds.has(idOf(player)) && !benchIds.has(idOf(player)))
            : [];
          const roles = rolesByTeam.get(teamId) || {};
          const innings = inningsForTeam(teamId);
          const battingIds = new Set((innings?.batting || []).map((row) => idOf(row.player)));
          const isBattingNow = matchIsLive && sameId(currentTeamId, teamId);

          return (
            <div key={teamId || team?.name} className={`overflow-hidden rounded-xl bg-card ring-1 ${isBattingNow ? "ring-link" : "ring-border"}`}>
              <div className={`px-3 sm:px-4 py-2 sm:py-3 ${isBattingNow ? "bg-link/5" : "bg-background"} border-b border-border`}>
                <div className="flex items-center justify-between gap-2 sm:gap-3">
                  <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                    <div className="flex h-8 w-8 sm:h-10 sm:w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-card ring-1 ring-border">
                      {team.logo ? <img src={team.logo} alt={longTeamName(team)} className="h-full w-full object-cover" /> : <span className="font-bold text-foreground text-sm sm:text-base">{teamName(team).charAt(0)}</span>}
                    </div>
                    <div className="min-w-0">
                      <h3 className="truncate text-sm sm:text-base font-bold text-foreground">{longTeamName(team)}</h3>
                      <p className="text-sm sm:text-sm font-bold capitalize text-muted-foreground">
                        {displayPlayers.length || 0} players {isBattingNow ? "- batting now" : ""}
                      </p>
                    </div>
                  </div>
                  <div className="text-right text-sm sm:text-sm font-bold capitalize text-muted-foreground shrink-0">
                    {innings ? `${number(innings.runs)}/${number(innings.wickets)} (${formatOvers(innings.balls)})` : "Not started"}
                  </div>
                </div>
              </div>

              {!hasXI && (
                <div className="border-b border-border bg-warning/70 px-3 sm:px-4 py-2 text-sm sm:text-sm font-bold text-warning">
                  Playing XI not announced — showing the full squad.
                </div>
              )}

              <div className="divide-y divide-border">
                {displayPlayers.map((player, index) => {
                  const playerId = idOf(player);
                  const isCaptain = sameId(roles.captain, playerId);
                  const isViceCaptain = sameId(roles.viceCaptain, playerId);
                  const isKeeper = (roles.wicketKeepers || []).some((keeper) => sameId(keeper, playerId));
                  const hasBatted = battingIds.has(playerId);

                  return (
                    <div key={playerId || index} className="flex items-center justify-between gap-2 sm:gap-3 px-3 sm:px-4 py-2 sm:py-3 hover:bg-link/5">
                      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                        <span className="flex h-6 w-6 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-full bg-background text-sm sm:text-sm font-bold text-muted-foreground">
                          {index + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm sm:text-sm font-bold text-foreground">{player ? playerName(player, players) : `Player ${index + 1}`}</p>
                          <div className="mt-0.5 sm:mt-1 flex flex-wrap gap-0.5 sm:gap-1">
                            {isCaptain && <span className="rounded-full bg-link/10 px-1.5 sm:px-2 py-0.5 text-sm sm:text-sm font-bold text-link">C</span>}
                            {isViceCaptain && <span className="rounded-full bg-success/5 px-1.5 sm:px-2 py-0.5 text-sm sm:text-sm font-bold text-success">VC</span>}
                            {isKeeper && <span className="rounded-full bg-warning-soft px-1.5 sm:px-2 py-0.5 text-sm sm:text-sm font-bold text-warning">WK</span>}
                            {hasBatted && <span className="rounded-full bg-background px-1.5 sm:px-2 py-0.5 text-sm sm:text-sm font-bold text-muted-foreground">Batted</span>}
                          </div>
                        </div>
                      </div>
                      <span className="flex shrink-0 items-center gap-1 text-sm sm:text-sm font-bold capitalize text-muted-foreground">
                          <span>{player?.playingRole || player?.role || ""}</span>
                          <BattingPositionBadge value={player?.battingPosition} />
                        </span>
                    </div>
                  );
                })}
              </div>
              {hasXI && bench.length > 0 && (
                <SquadSection title="Bench / Substitutes" players={bench} allPlayers={players} muted />
              )}
              {hasXI && seriesSquad.length > 0 && (
                <SquadSection title="Series Squad (Not Playing)" players={seriesSquad} allPlayers={players} muted />
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
