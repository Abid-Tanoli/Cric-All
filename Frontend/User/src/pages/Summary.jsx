import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { api } from "../services/api";
import LoadingWithTimeout from "../components/LoadingWithTimeout";
import MatchSummaryCard from "../components/MatchSummaryCard";
import { teamOfInnings } from "../utils/matchHelpers";
import { Button } from "@shared/ui/shadcn";
import { Callout, EmptyState, PageHeader, SectionHeader } from "@shared/ui/patterns";

export default function Summary() {
  const { matchId } = useParams();
  const [match, setMatch] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadMatch = async () => {
      try {
        const res = await api.get(`/matches/${matchId}`);
        setMatch(res.data);
      } catch (err) {
        console.error("Failed to load match:", err);
      } finally {
        setLoading(false);
      }
    };
    loadMatch();
  }, [matchId]);

  if (loading) {
    return (
      <div className="page-container py-6">
        <LoadingWithTimeout label="Loading summary..." />
      </div>
    );
  }

  if (!match) {
    return (
      <div className="page-container py-6">
        <EmptyState
          icon="search"
          title="Match not found"
          description="The link may be old, or the match was removed."
          action={<Button asChild><Link to="/live">See all matches</Link></Button>}
        />
      </div>
    );
  }

  const isMatchCompleted = match.status === 'completed';

  const calculateMVP = () => {
    if (!isMatchCompleted) return null;
    const allPlayers = [];
    match.innings?.forEach((innings) => {
      const battingTeamId = innings.team?._id || innings.team;
      innings.batting?.forEach(bat => {
        const playerId = bat.player?._id || bat.player;
        let points = (bat.runs || 0) + (bat.fours || 0) * 2 + (bat.sixes || 0) * 3;
        const existing = allPlayers.find(p => p.playerId === playerId);
        if (existing) existing.points += points;
        else allPlayers.push({ playerId, playerName: bat.player?.name, points, role: 'batter' });
      });
      innings.bowling?.forEach(bowl => {
        const playerId = bowl.player?._id || bowl.player;
        let points = (bowl.wickets || 0) * 25;
        const existing = allPlayers.find(p => p.playerId === playerId);
        if (existing) existing.points += points;
        else allPlayers.push({ playerId, playerName: bowl.player?.name, points, role: 'bowler' });
      });
    });
    return allPlayers.sort((a, b) => b.points - a.points).slice(0, 5);
  };

  const mvpList = calculateMVP();

  return (
    <div className="page-container space-y-6 pb-8">
      <PageHeader
        title="Match summary"
        description={[match.venue, match.startAt ? new Date(match.startAt).toLocaleDateString() : null].filter(Boolean).join(" · ")}
        className="pb-0"
      />

      {match.result?.description ? (
        <Callout icon="trophy" title={match.result.description}>
          {match.manOfMatch?.name ? (
            <p className="text-muted-foreground">Player of the Match: {match.manOfMatch.name}</p>
          ) : null}
        </Callout>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        {match.innings?.map((inn, idx) => {
          const top = [...(inn.batting || [])].sort((a, b) => b.runs - a.runs)[0];
          return (
            <section key={idx} className="@container rounded-xl border border-border bg-card p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-display text-title-card font-semibold text-foreground">
                  {teamOfInnings(match, inn, idx)?.name}
                </h2>
                <span className="text-sm capitalize text-muted-foreground">{inn.status}</span>
              </div>
              <div className="mt-3 flex items-end justify-between gap-3">
                <p className="font-display text-score font-bold tabular-nums text-foreground">
                  {inn.runs}/{inn.wickets}
                  <span className="ml-2 font-sans text-base font-normal text-muted-foreground">
                    ({inn.overs}.{inn.balls % 6} ov)
                  </span>
                </p>
                <p className="text-sm text-muted-foreground">
                  Run rate <span className="font-bold tabular-nums text-foreground">{(inn.runs / (inn.balls / 6 || 1)).toFixed(2)}</span>
                </p>
              </div>
              {top ? (
                <p className="mt-4 flex items-baseline justify-between gap-3 border-t border-border pt-3">
                  <span className="min-w-0">
                    <span className="block text-sm text-muted-foreground">Top batter</span>
                    <span className="font-semibold text-foreground">{top.player?.name}</span>
                  </span>
                  <span className="shrink-0 font-bold tabular-nums text-foreground">
                    {top.runs} <span className="font-normal text-muted-foreground">({top.balls})</span>
                  </span>
                </p>
              ) : null}
            </section>
          );
        })}
      </div>

      {mvpList?.length ? (
        <section aria-labelledby="top-performers" className="space-y-3">
          <SectionHeader id="top-performers" title="Top performers" description="Points for runs, boundaries and wickets." />
          <ol className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
            {mvpList.map((p, idx) => (
              <li key={p.playerId || idx} className="flex items-center gap-3 px-4 py-3">
                <span className="w-6 shrink-0 tabular-nums text-muted-foreground">{idx + 1}</span>
                <span className="min-w-0 flex-1 truncate font-semibold text-foreground">{p.playerName}</span>
                <span className="shrink-0 font-bold tabular-nums text-foreground">
                  {p.points.toFixed(0)} <span className="font-normal text-muted-foreground">pts</span>
                </span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <section aria-labelledby="share-match" className="space-y-3">
        <SectionHeader id="share-match" title="Share this match" />
        <MatchSummaryCard match={match} />
      </section>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button asChild><Link to={`/match/${matchId}`}>Open the match</Link></Button>
        <Button asChild variant="outline"><Link to="/">Go to Home</Link></Button>
      </div>
    </div>
  );
}
