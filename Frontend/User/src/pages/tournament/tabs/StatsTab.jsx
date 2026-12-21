import React from "react";
import { Link } from "react-router-dom";
import BoundaryMeter from "../../../components/BoundaryMeter";
import TournamentAwardsShowcase from "../../../components/TournamentAwardsShowcase";
import PlayerOfTournament from "./PlayerOfTournament";
import { Icon } from "@shared/ui/icons";

function PlayerCell({ row }) {
  const id = row.playerId || row._id;
  const teams = Array.isArray(row.teamsPlayedFor) ? row.teamsPlayedFor : [];
  const others = teams.slice(1).map((team) => team.name).filter(Boolean);
  return (
    <td className="px-4 py-3">
      {id ? (
        <Link to={`/players/${id}`} className="font-bold text-foreground hover:text-link">
          {row.name}
        </Link>
      ) : (
        <span className="font-bold text-foreground">{row.name}</span>
      )}
      <div className="text-sm text-muted-foreground">
        {row.team}
        {teams.length > 1 && (
          <span className="ml-1 font-bold capitalize text-link" title={`Most recent match team; also played for ${others.join(", ")}`}>
            (latest)
          </span>
        )}
      </div>
      {others.length > 0 && (
        <div className="text-sm text-muted-foreground/80">Also: {others.join(", ")}</div>
      )}
    </td>
  );
}

function Section({ title, icon, columns, rows, render, empty }) {
  return (
    <div className="bg-card rounded-xl overflow-hidden border border-border">
      <div className="p-6 border-b border-border bg-muted text-foreground">
        <h3 className="text-xl font-bold capitalize flex items-center gap-2">
          <span className="text-2xl text-link"><Icon name={icon} /></span> {title}
        </h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-background text-muted-foreground capitalize text-sm font-bold">
            <tr>
              <th className="px-4 py-3">#</th>
              <th className="px-4 py-3">Player</th>
              {columns.map((c) => (
                <th key={c} className="px-4 py-3 text-center">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(rows || []).map((row, idx) => (
              <tr key={`${row.playerId || row._id || idx}-${idx}`} className="hover:bg-background transition-colors">
                <td className="px-4 py-3 font-bold text-muted-foreground">{idx + 1}</td>
                <PlayerCell row={row} />
                {render(row)}
              </tr>
            ))}
            {(!rows || rows.length === 0) && (
              <tr>
                <td colSpan={columns.length + 2} className="px-4 py-8 text-center text-muted-foreground">
                  {empty}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function StatsTab({ stats = {} }) {
  const boundaryMeter = stats.boundaryMeter || { sixes: 0, fours: 0, mostSixes: [], mostFours: [] };
  const empty = stats.empty === true && !stats.topRunScorers?.length && !stats.topWicketTakers?.length;
  const hasDiscipline =
    (stats.topWicketTakers || []).some((row) => (row.wides || 0) > 0 || (row.noBalls || 0) > 0) ||
    (stats.totalWides || 0) > 0 ||
    (stats.totalNoBalls || 0) > 0;

  return (
    <div className="space-y-8">
      {stats.playerOfTournament === null ? (
        <TournamentAwardsShowcase stats={stats} showDerived />
      ) : (
        <PlayerOfTournament data={stats.playerOfTournament} officialAwards={stats.officialAwards} stats={stats} />
      )}

      {!empty && <BoundaryMeter stats={boundaryMeter} />}

      {empty && (
        <div className="bg-card rounded-xl p-8 text-center border border-border">
          <p className="text-muted-foreground font-bold">Stats will be available after matches are played.</p>
        </div>
      )}

      <Section
        title="Most Runs"
        icon="bat"
        columns={["Mat", "Inn", "NO", "Runs", "HS", "Avg", "SR", "50s", "100s", "4s", "6s"]}
        rows={stats.topRunScorers}
        empty="No batting stats available yet"
        render={(s) => (
          <>
            <td className="px-4 py-3 text-center" title="Matches played">{s.matches || 0}</td>
            <td className="px-4 py-3 text-center">{s.innings || 0}</td>
            <td className="px-4 py-3 text-center">{s.notOuts || 0}</td>
            <td className="px-4 py-3 text-center font-bold text-link bg-card/50">{s.runs || 0}</td>
            <td className="px-4 py-3 text-center font-bold">{s.highestText ?? s.highest}</td>
            <td className="px-4 py-3 text-center">{s.average ?? "-"}</td>
            <td className="px-4 py-3 text-center">{s.strikeRate ?? "-"}</td>
            <td className="px-4 py-3 text-center">{s.fifties || 0}</td>
            <td className="px-4 py-3 text-center">{s.hundreds || 0}</td>
            <td className="px-4 py-3 text-center">{s.fours || 0}</td>
            <td className="px-4 py-3 text-center">{s.sixes || 0}</td>
          </>
        )}
      />

      <Section
        title="Most Wickets"
        icon="ball"
        columns={["Mat", "Ov", "Wkts", "BBI", "Avg", "Econ", "4W", "5W", ...(hasDiscipline ? ["Wd", "NB"] : [])]}
        rows={stats.topWicketTakers}
        empty="No bowling stats available yet"
        render={(s) => (
          <>
            <td className="px-4 py-3 text-center" title="Matches played">{s.matches || 0}</td>
            <td className="px-4 py-3 text-center">{s.oversText ?? "-"}</td>
            <td className="px-4 py-3 text-center font-bold text-success bg-success/5">{s.wickets || 0}</td>
            <td className="px-4 py-3 text-center font-bold">{s.bestFigures || "-"}</td>
            <td className="px-4 py-3 text-center">{s.average ?? "-"}</td>
            <td className="px-4 py-3 text-center">{s.economy ?? "-"}</td>
            <td className="px-4 py-3 text-center">{s.fourWickets || 0}</td>
            <td className="px-4 py-3 text-center">{s.fiveWickets || 0}</td>
            {hasDiscipline && <td className="px-4 py-3 text-center">{s.wides || 0}</td>}
            {hasDiscipline && <td className="px-4 py-3 text-center">{s.noBalls || 0}</td>}
          </>
        )}
      />

      <Section
        title="Fielding & Keeping"
        icon="glove"
        columns={["Mat", "Catches", "Stumpings", "Run Outs", "Total"]}
        rows={stats.topFielders}
        empty="No fielding stats available yet"
        render={(s) => (
          <>
            <td className="px-4 py-3 text-center">{s.matches || 0}</td>
            <td className="px-4 py-3 text-center font-bold text-link">{s.catches || 0}</td>
            <td className="px-4 py-3 text-center">{s.stumpings || 0}</td>
            <td className="px-4 py-3 text-center">{s.runOuts || 0}</td>
            <td className="px-4 py-3 text-center font-bold">{s.total || 0}</td>
          </>
        )}
      />

      {/* An Event or an older Series has no innings-by-innings lists, only the totals above. */}
      {stats.highestScores && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Section
            title="Highest Scores"
            icon="rocket"
            columns={["Mat", "Runs", "Balls", "4s", "6s"]}
            rows={(stats.highestScores || []).slice(0, 10)}
            empty="No innings recorded yet"
            render={(s) => (
              <>
                <td className="px-4 py-3 text-center" title="Matches played">{s.matches || 0}</td>
                <td className="px-4 py-3 text-center font-bold">{s.runs}{s.notOut ? "*" : ""}</td>
                <td className="px-4 py-3 text-center">{s.balls || 0}</td>
                <td className="px-4 py-3 text-center">{s.fours || 0}</td>
                <td className="px-4 py-3 text-center">{s.sixes || 0}</td>
              </>
            )}
          />
          <Section
            title="Best Bowling"
            icon="target"
            columns={["Mat", "Figures", "Runs", "Overs"]}
            rows={(stats.bestBowling || []).slice(0, 10)}
            empty="No spells recorded yet"
            render={(s) => (
              <>
                <td className="px-4 py-3 text-center" title="Matches played">{s.matches || 0}</td>
                <td className="px-4 py-3 text-center font-bold">{s.figures}</td>
                <td className="px-4 py-3 text-center">{s.runs || 0}</td>
                <td className="px-4 py-3 text-center">{Math.floor((s.balls || 0) / 6)}.{s.balls % 6}</td>
              </>
            )}
          />
          <Section
            title="Best Strike Rate"
            icon="zap"
            columns={["Mat", "SR", "Runs", "Balls"]}
            rows={stats.bestStrikeRates}
            empty="No qualified batting yet"
            render={(s) => (
              <>
                <td className="px-4 py-3 text-center" title="Matches played">{s.matches || 0}</td>
                <td className="px-4 py-3 text-center font-bold">{s.strikeRate}</td>
                <td className="px-4 py-3 text-center">{s.runs || 0}</td>
                <td className="px-4 py-3 text-center">{s.balls || 0}</td>
              </>
            )}
          />
          <Section
            title="Best Economy"
            icon="snow"
            columns={["Mat", "Econ", "Overs", "Wkts"]}
            rows={stats.bestEconomy}
            empty="No qualified bowling yet"
            render={(s) => (
              <>
                <td className="px-4 py-3 text-center" title="Matches played">{s.matches || 0}</td>
                <td className="px-4 py-3 text-center font-bold">{s.economy}</td>
                <td className="px-4 py-3 text-center">{s.oversText ?? "-"}</td>
                <td className="px-4 py-3 text-center">{s.wickets || 0}</td>
              </>
            )}
          />
        </div>
      )}

      {(stats.teamStats || []).length > 0 && (
        <div className="bg-card rounded-xl overflow-hidden border border-border">
          <div className="p-6 border-b border-border bg-muted text-foreground">
            <h3 className="text-xl font-bold capitalize flex items-center gap-2">
              <span className="text-2xl"><Icon name="trophy" /></span> Team Stats
            </h3>
            <p className="text-sm text-muted-foreground mt-1">Completed matches only</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-background text-muted-foreground capitalize text-sm font-bold">
                <tr>
                  <th className="px-4 py-3">Team</th>
                  <th className="px-2 py-3 text-center">M</th>
                  <th className="px-2 py-3 text-center">W</th>
                  <th className="px-2 py-3 text-center">L</th>
                  <th className="px-2 py-3 text-center">Runs</th>
                  <th className="px-2 py-3 text-center">Wkts</th>
                  <th className="px-2 py-3 text-center">4s</th>
                  <th className="px-2 py-3 text-center">6s</th>
                  <th className="px-2 py-3 text-center">HS</th>
                  <th className="px-2 py-3 text-center">LS</th>
                  <th className="px-3 py-3 text-center">RR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {stats.teamStats.map((row) => (
                  <tr key={row.teamId} className="hover:bg-background transition-colors">
                    <td className="px-4 py-3">
                      <Link to={`/teams/${row.teamId}`} className="font-bold text-foreground hover:text-link">
                        {row.name || "Team"}
                      </Link>
                    </td>
                    <td className="px-2 py-3 text-center">{row.played || 0}</td>
                    <td className="px-2 py-3 text-center text-success font-bold">{row.won || 0}</td>
                    <td className="px-2 py-3 text-center text-destructive font-bold">{row.lost || 0}</td>
                    <td className="px-2 py-3 text-center font-bold text-link">{row.runs ?? 0}</td>
                    <td className="px-2 py-3 text-center font-bold">{row.wickets ?? 0}</td>
                    <td className="px-2 py-3 text-center">{row.fours || 0}</td>
                    <td className="px-2 py-3 text-center">{row.sixes || 0}</td>
                    <td className="px-2 py-3 text-center">{row.highestTotalText ?? "-"}</td>
                    <td className="px-2 py-3 text-center">{row.lowestTotalText ?? "-"}</td>
                    <td className="px-3 py-3 text-center">{row.runRate ?? "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
