import { number, idOf, longTeamName, playerName, getTeamById, getPlayingXI, formatOvers, formatBowlerOvers, strikeRate, getCrr, economyRate, dismissalParts, battingRowsWithCrease, inningsFinished } from "../utils/matchHelpers";
import InfoBlock from "./InfoBlock";
import { Callout, Segmented } from "@shared/ui/patterns";

export default function ScorecardTab({ match, innings, selectedInnings, setSelectedInnings, battingTeam, players }) {
  const extras = innings?.extras || {};
  const totalExtras = number(extras.total) || number(extras.wides) + number(extras.noBalls) + number(extras.byes) + number(extras.legByes) + number(extras.penalties);
  const battingRows = battingRowsWithCrease(innings);
  const battingIds = new Set(battingRows.map((row) => idOf(row.player)));
  const dnb = getPlayingXI(match, innings?.team).filter((player) => !battingIds.has(idOf(player)));
  // While the innings is on, the rest of the XI is still to come.
  const dnbTitle = inningsFinished(match, innings) ? "Did not bat" : "Yet to bat";
  // P4: the player of the match is set after the game, by a scorer or an
  // admin. It is shown on every innings of the scorecard, not just the second.
  const mom = match?.manOfMatch;
  const momName = mom ? playerName(mom, players) : "";

  return (
    <section className="space-y-3 sm:space-y-4">
      {/* An award, not a warning: a plain card with the award icon (D3). */}
      {momName && (
        <Callout data-testid="player-of-the-match" icon="award" title="Player of the Match">
          <span className="block truncate font-display text-title-card font-semibold">{momName}</span>
        </Callout>
      )}
      {(match.innings || []).length > 1 ? (
        <Segmented
          label="Innings"
          value={selectedInnings}
          onChange={setSelectedInnings}
          options={(match.innings || []).map((inn, index) => ({ value: index, label: longTeamName(getTeamById(match, inn.team)) }))}
        />
      ) : null}

      <div className="overflow-hidden rounded-xl bg-card ring-1 ring-border">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background px-3 sm:px-4 py-2 sm:py-3">
          <h2 className="text-sm sm:text-base font-bold text-foreground">{longTeamName(battingTeam)}</h2>
          <div className="text-sm sm:text-base font-bold tabular-nums text-foreground">{number(innings?.runs)}/{number(innings?.wickets)} <span className="text-sm font-bold text-muted-foreground">({formatOvers(innings?.balls)} ov)</span></div>
        </div>
        <div className="overflow-x-auto no-scrollbar">
          <table className="w-full min-w-[400px] sm:min-w-[600px] text-left text-sm sm:text-sm">
            <thead className="bg-background text-sm sm:text-sm capitalize text-muted-foreground">
              <tr>
                <th className="px-2 sm:px-4 py-2 sm:py-3">Batter</th>
                <th className="px-2 sm:px-4 py-2 sm:py-3">How Out</th>
                <th className="hidden sm:table-cell px-2 sm:px-4 py-2 sm:py-3">Bowler</th>
                <th className="px-1 sm:px-3 py-2 sm:py-3 text-right">R</th>
                <th className="px-1 sm:px-3 py-2 sm:py-3 text-right">B</th>
                <th className="px-1 sm:px-3 py-2 sm:py-3 text-right">4s</th>
                <th className="px-1 sm:px-3 py-2 sm:py-3 text-right">6s</th>
                <th className="px-2 sm:px-4 py-2 sm:py-3 text-right">SR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {battingRows.map((row) => {
                const dismissal = dismissalParts(row, players);
                return (
                  <tr key={idOf(row.player)} className={!row.isOut ? "border-l-4 border-l-success" : ""}>
                    <td className="px-2 sm:px-4 py-2 sm:py-3 font-bold text-foreground">{playerName(row.player, players)}</td>
                    <td className="px-2 sm:px-4 py-2 sm:py-3 text-muted-foreground text-sm sm:text-sm leading-tight break-words max-w-[120px] sm:max-w-none">{dismissal.how}</td>
                    <td className="hidden sm:table-cell px-2 sm:px-4 py-2 sm:py-3 text-muted-foreground">{dismissal.bowler}</td>
                    <td className="px-1 sm:px-3 py-2 sm:py-3 text-right font-bold tabular-nums text-foreground">{number(row.runs)}</td>
                    <td className="px-1 sm:px-3 py-2 sm:py-3 text-right tabular-nums text-muted-foreground">{number(row.balls)}</td>
                    <td className="px-1 sm:px-3 py-2 sm:py-3 text-right tabular-nums text-muted-foreground">{number(row.fours)}</td>
                    <td className="px-1 sm:px-3 py-2 sm:py-3 text-right tabular-nums text-muted-foreground">{number(row.sixes)}</td>
                    <td className="px-2 sm:px-4 py-2 sm:py-3 text-right tabular-nums text-muted-foreground">{row.strikeRate ? number(row.strikeRate).toFixed(2) : strikeRate(row.runs, row.balls)}</td>
                  </tr>
                );
              })}
              <tr className="bg-background font-bold">
                <td className="px-2 sm:px-4 py-2 sm:py-3 text-foreground">Extras</td>
                <td className="px-2 sm:px-4 py-2 sm:py-3 text-muted-foreground text-sm sm:text-sm" colSpan={2}>
                  w {number(extras.wides)}, nb {number(extras.noBalls)}, b {number(extras.byes)}, lb {number(extras.legByes)}
                </td>
                <td className="px-1 sm:px-3 py-2 sm:py-3 text-right font-bold tabular-nums text-foreground">{totalExtras}</td>
                <td colSpan={4} />
              </tr>
              <tr className="bg-link/10 font-bold">
                <td className="px-2 sm:px-4 py-2 sm:py-3 text-foreground">Total</td>
                <td className="px-2 sm:px-4 py-2 sm:py-3 text-muted-foreground text-sm sm:text-sm" colSpan={2}>{formatOvers(innings?.balls)} Ov (RR: {getCrr(innings)})</td>
                <td className="px-1 sm:px-3 py-2 sm:py-3 text-right font-bold tabular-nums text-foreground">{number(innings?.runs)}/{number(innings?.wickets)}</td>
                <td colSpan={4} />
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-xl bg-card p-3 sm:p-4 ring-1 ring-border">
        <h3 className="text-sm sm:text-sm font-semibold text-foreground mb-2 sm:mb-3">Fall of wickets</h3>
        {(innings?.fallOfWickets || []).length ? (
          <div className="grid gap-1.5 sm:gap-2 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {innings.fallOfWickets.map((w, i) => (
              <div key={i} className="flex items-center gap-2 sm:gap-3 text-sm sm:text-sm bg-background rounded-lg px-2 sm:px-3 py-1.5 sm:py-2">
                <span className="font-bold text-foreground shrink-0 min-w-[2.5rem] sm:min-w-[3rem]">{number(w.wicket || w.wickets || i + 1)}-{number(w.runs)}</span>
                <span className="text-muted-foreground flex-1 truncate">{playerName(w.player, players)}</span>
                {/* `overs` is stored as a decimal over notation ("8.3"); 0/null
                    means the fall of wicket has no over recorded, so print no
                    text instead of a misleading "0.0 ov". */}
                {w.overs ? (
                  <span className="text-sm sm:text-sm font-bold text-muted-foreground shrink-0">{w.overs} ov</span>
                ) : null}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm sm:text-sm text-muted-foreground">No wickets yet</p>
        )}
      </div>

      <InfoBlock title={dnbTitle}>
        {dnb.length ? dnb.map((player) => playerName(player, players)).join(", ") : "All listed batters have appeared"}
      </InfoBlock>

      <div className="overflow-hidden rounded-xl bg-card ring-1 ring-border">
        <div className="border-b border-border bg-background px-3 sm:px-4 py-2 sm:py-3 font-bold text-sm sm:text-base text-foreground">Bowling</div>
        <div className="overflow-x-auto no-scrollbar">
          <table className="w-full min-w-[400px] sm:min-w-[580px] text-left text-sm sm:text-sm">
            <thead className="bg-background text-sm sm:text-sm capitalize text-muted-foreground">
              <tr>
                <th className="px-2 sm:px-4 py-2 sm:py-3">Bowler</th>
                <th className="px-1 sm:px-3 py-2 sm:py-3 text-right">O</th>
                <th className="px-1 sm:px-3 py-2 sm:py-3 text-right">M</th>
                <th className="hidden sm:table-cell px-1 sm:px-3 py-2 sm:py-3 text-right">DOT</th>
                <th className="px-1 sm:px-3 py-2 sm:py-3 text-right">R</th>
                <th className="px-1 sm:px-3 py-2 sm:py-3 text-right">W</th>
                <th className="hidden sm:table-cell px-1 sm:px-3 py-2 sm:py-3 text-right">Econ</th>
                <th className="hidden md:table-cell px-1 sm:px-3 py-2 sm:py-3 text-right">WD</th>
                <th className="hidden md:table-cell px-2 sm:px-4 py-2 sm:py-3 text-right">NB</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(innings?.bowling || []).map((row) => (
                <tr key={idOf(row.player)}>
                  <td className="px-2 sm:px-4 py-2 sm:py-3 font-bold text-foreground">{playerName(row.player, players)}</td>
                  <td className="px-1 sm:px-3 py-2 sm:py-3 text-right tabular-nums text-muted-foreground">{formatBowlerOvers(row)}</td>
                  <td className="px-1 sm:px-3 py-2 sm:py-3 text-right tabular-nums text-muted-foreground">{number(row.maidens)}</td>
                  <td className="hidden sm:table-cell px-1 sm:px-3 py-2 sm:py-3 text-right tabular-nums text-muted-foreground">{number(row.dotBalls ?? row.dots)}</td>
                  <td className="px-1 sm:px-3 py-2 sm:py-3 text-right tabular-nums text-muted-foreground">{number(row.runs)}</td>
                  <td className="px-1 sm:px-3 py-2 sm:py-3 text-right font-bold tabular-nums text-foreground">{number(row.wickets)}</td>
                  <td className="hidden sm:table-cell px-1 sm:px-3 py-2 sm:py-3 text-right tabular-nums text-muted-foreground">{row.economy || economyRate(row.runs, row.balls)}</td>
                  <td className="hidden md:table-cell px-1 sm:px-3 py-2 sm:py-3 text-right tabular-nums text-muted-foreground">{number(row.wides)}</td>
                  <td className="hidden md:table-cell px-2 sm:px-4 py-2 sm:py-3 text-right tabular-nums text-muted-foreground">{number(row.noBalls)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
