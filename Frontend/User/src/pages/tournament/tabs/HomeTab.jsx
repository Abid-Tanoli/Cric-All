import React from "react";
import { Link } from "react-router-dom";
import { groupMatches } from "../matchUtils";
import TournamentAwardsShowcase from "../../../components/TournamentAwardsShowcase";
import TournamentChampionCard from "../../../components/TournamentChampionCard";
import { teamShortName } from "../../../utils/teamDisplay";
import { StatGrid, StatTile } from "@shared/ui/patterns";
import AdSlot from "../../../components/ads/AdSlot";

function MiniMatchLink({ match }) {
  return (
    <Link to={`/match/${match._id}`} className="block p-3 rounded-lg hover:bg-background transition-colors">
      <p className="font-bold text-sm text-foreground">
        {(match.teams || []).map(teamShortName).filter(Boolean).join(" vs ") || match.title}
      </p>
      <p className="text-sm text-muted-foreground">
        {match.result?.description || (match.startAt ? new Date(match.startAt).toLocaleString() : "Date TBD")}
      </p>
    </Link>
  );
}

export default function HomeTab({ tournament, content, matches = [], stats = {}, basePath }) {
  const { live, completed, upcoming } = groupMatches(matches);
  const overview = content?.overview || {};
  const sixes = stats?.boundaryMeter?.sixes ?? stats?.totalSixes ?? 0;
  const fours = stats?.boundaryMeter?.fours ?? stats?.totalFours ?? 0;
  const totalRuns = stats?.totalRuns ?? stats?.tournamentTotals?.runs ?? 0;
  const totalWickets = stats?.totalWickets ?? stats?.tournamentTotals?.wickets ?? 0;

  return (
    <div className="space-y-8">
      <TournamentChampionCard tournament={tournament} overview={overview} matches={matches} />
      <TournamentAwardsShowcase stats={stats} showDerived={overview.status === "completed"} />
      {(overview.shortDescription || overview.city) && (
        <div className="bg-card rounded-xl p-6 border border-border">
          {overview.shortDescription && <p className="text-sm text-foreground">{overview.shortDescription}</p>}
          {overview.city && (
            <p className="text-sm font-bold text-muted-foreground capitalize mt-2">{overview.city}</p>
          )}
        </div>
      )}

      {/* Template B: at most four tiles; the split and the fours ride as hints. */}
      <StatGrid label="Tournament at a glance">
        <StatTile
          label="Matches"
          value={matches.length}
          hint={[live.length ? `${live.length} live` : "", `${completed.length} completed`, `${upcoming.length} upcoming`]
            .filter(Boolean)
            .join(" · ")}
        />
        <StatTile label="Runs" value={totalRuns} />
        <StatTile label="Wickets" value={totalWickets} />
        <StatTile label="Sixes" value={sixes} hint={`${fours} fours`} />
      </StatGrid>

      {/* Z2 (§7): after the stat tiles, on the tournament's Home tab. */}
      <AdSlot />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-card rounded-xl p-6 border border-border">
          <h3 className="text-lg font-bold text-foreground mb-4">Recent Results</h3>
          {completed.length === 0 ? (
            <p className="text-muted-foreground text-sm">No completed matches yet.</p>
          ) : (
            <div className="space-y-2">
              {completed.slice(-5).reverse().map((match) => (
                <MiniMatchLink key={match._id} match={match} />
              ))}
            </div>
          )}
        </div>
        <div className="bg-card rounded-xl p-6 border border-border">
          <h3 className="text-lg font-bold text-foreground mb-4">Upcoming Fixtures</h3>
          {upcoming.length === 0 ? (
            <p className="text-muted-foreground text-sm">No upcoming fixtures.</p>
          ) : (
            <div className="space-y-2">
              {upcoming.slice(0, 5).map((match) => (
                <MiniMatchLink key={match._id} match={match} />
              ))}
            </div>
          )}
        </div>
      </div>

      {live.length > 0 && (
        <div>
          <h3 className="text-lg font-bold text-foreground capitalize mb-4 flex items-center gap-2">
            <span className="w-2 h-6 bg-destructive rounded-full" /> Live Now
          </h3>
          <div className="space-y-2">
            {live.map((match) => (
              <MiniMatchLink key={match._id} match={match} />
            ))}
          </div>
        </div>
      )}

      {basePath !== undefined && matches.length > 0 && (
        <Link to={`${basePath}/fixtures`} className="inline-block text-sm font-bold text-link hover:underline">
          View all fixtures &amp; results →
        </Link>
      )}
    </div>
  );
}
