import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import Loader from "../components/cricapi/Loader";
import ErrorState from "../components/cricapi/ErrorState";
import ScorecardTable from "../components/cricapi/ScorecardTable";
import SquadList from "../components/cricapi/SquadList";
import LiveScoreCard from "../components/cricapi/LiveScoreCard";
import { getMatchPoints, getMatchScorecard, getMatchSquad, searchPlayers } from "../services/cricApi";
import { DetailTabs, PageHeader } from "@shared/ui/patterns";

const TABS = ["overview", "scorecard", "squads", "points", "players"];
const TAB_ITEMS = [
  { value: "overview", label: "Overview" },
  { value: "scorecard", label: "Scorecard" },
  { value: "squads", label: "Squads" },
  { value: "points", label: "Points" },
  { value: "players", label: "Players" },
];

export default function CricMatchDetails() {
  const { matchId } = useParams();
  const location = useLocation();
  const [activeTab, setActiveTab] = useState((location.hash || "#overview").replace("#", ""));
  const [scorecard, setScorecard] = useState(null);
  const [squads, setSquads] = useState(null);
  const [points, setPoints] = useState(null);
  const [players, setPlayers] = useState([]);
  const [playerSearch, setPlayerSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadMatch = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [scorecardData, squadData, pointsData] = await Promise.all([
        getMatchScorecard(matchId, 0),
        getMatchSquad(matchId).catch(() => ({ squads: [] })),
        getMatchPoints(matchId).catch(() => ({ points: [] })),
      ]);
      setScorecard(scorecardData);
      setSquads(squadData);
      setPoints(pointsData);
    } catch (err) {
      setError(err.message || "Failed to load match details");
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    loadMatch();
  }, [loadMatch]);

  useEffect(() => {
    const hashTab = (location.hash || "#overview").replace("#", "");
    if (TABS.includes(hashTab)) setActiveTab(hashTab);
  }, [location.hash]);

  useEffect(() => {
    if (!playerSearch.trim()) {
      setPlayers([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        setPlayers(await searchPlayers(playerSearch, 0));
      } catch {
        setPlayers([]);
      }
    }, 450);
    return () => clearTimeout(timer);
  }, [playerSearch]);

  const match = scorecard?.match;
  const scoreRows = match?.score || [];
  const pointsRows = useMemo(() => Array.isArray(points?.points) ? points.points : [], [points]);

  return (
    <div className="page-container pb-8">
      <PageHeader
        title={match?.name || "Match details"}
        description={match ? [match.matchType || "Match", match.venue].filter(Boolean).join(" · ") : undefined}
      />

      <DetailTabs label="Match sections" tabs={TAB_ITEMS} value={activeTab} onValueChange={setActiveTab}>
      <div className="pt-4">
        {loading ? (
          <Loader label="Loading match details..." />
        ) : error ? (
          <ErrorState message={error} onRetry={loadMatch} />
        ) : (
          <>
            {activeTab === "overview" && (
              <div className="space-y-5">
                {match && <LiveScoreCard match={match} />}
                <div className="grid gap-4 md:grid-cols-3">
                  <InfoTile label="Status" value={match?.status || "Unknown"} />
                  <InfoTile label="Date" value={match?.date ? new Date(match.date).toLocaleString() : "TBC"} />
                  <InfoTile label="Venue" value={match?.venue || "Venue TBA"} />
                </div>
                <div className="rounded-xl bg-card p-5 ring-1 ring-border">
                  <h2 className="mb-3 text-sm font-bold text-muted-foreground">Scores</h2>
                  <div className="space-y-2">
                    {scoreRows.length ? scoreRows.map((score, index) => (
                      <div key={`${score.team}-${index}`} className="flex justify-between rounded-xl bg-background px-4 py-3">
                        <span className="font-bold text-foreground">{score.team || `Innings ${index + 1}`}</span>
                        <span className="font-bold text-foreground">{score.runs}/{score.wickets} ({score.overs})</span>
                      </div>
                    )) : <p className="text-sm font-bold text-muted-foreground">No score available yet.</p>}
                  </div>
                </div>
              </div>
            )}

            {activeTab === "scorecard" && <ScorecardTable scorecard={scorecard?.scorecard || []} />}
            {activeTab === "squads" && <SquadList squads={squads?.squads || []} />}

            {activeTab === "points" && (
              <div className="rounded-xl bg-card p-5 ring-1 ring-border">
                <h2 className="mb-4 text-sm font-bold text-muted-foreground">Fantasy / Match Points</h2>
                {pointsRows.length ? (
                  <div className="overflow-x-auto">
                    <pre className="rounded-xl bg-background p-4 text-sm text-foreground">{JSON.stringify(pointsRows, null, 2)}</pre>
                  </div>
                ) : (
                  <p className="text-sm font-bold text-muted-foreground">Points are not available for this match.</p>
                )}
              </div>
            )}

            {activeTab === "players" && (
              <div className="rounded-xl bg-card p-5 ring-1 ring-border">
                <label className="mb-2 block text-sm font-bold text-muted-foreground">Player Search</label>
                <input
                  value={playerSearch}
                  onChange={(event) => setPlayerSearch(event.target.value)}
                  placeholder="Search player name..."
                  className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm font-bold outline-none focus:border-link"
                />
                <div className="mt-4 divide-y divide-border">
                  {players.map((player) => (
                    <div key={player.id || player.name} className="flex justify-between py-3">
                      <span className="font-bold text-foreground">{player.name}</span>
                      <span className="text-sm font-bold text-muted-foreground">{player.country || "CricAll"}</span>
                    </div>
                  ))}
                  {playerSearch && players.length === 0 && <p className="py-4 text-sm font-bold text-muted-foreground">No players found.</p>}
                </div>
              </div>
            )}
          </>
        )}
      </div>
      </DetailTabs>
    </div>
  );
}

function InfoTile({ label, value }) {
  return (
    <div className="rounded-xl bg-card p-5 ring-1 ring-border">
      <p className="text-sm font-bold capitalize text-muted-foreground">{label}</p>
      <p className="mt-2 text-sm font-bold text-link">{value}</p>
    </div>
  );
}
