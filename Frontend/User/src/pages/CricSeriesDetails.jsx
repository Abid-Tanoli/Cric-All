import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import MatchCard from "../components/cricapi/MatchCard";
import LiveScoreCard from "../components/cricapi/LiveScoreCard";
import Loader from "../components/cricapi/Loader";
import ErrorState from "../components/cricapi/ErrorState";
import { getSeriesInfo } from "../services/cricApi";
import { EmptyState, PageHeader } from "@shared/ui/patterns";

const formatDate = (value) => value ? new Date(value).toLocaleDateString() : "TBC";

export default function CricSeriesDetails() {
  const { seriesId } = useParams();
  const [series, setSeries] = useState(null);
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadSeries = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getSeriesInfo(seriesId, 0);
      setSeries(data.info);
      setMatches(data.matches);
    } catch (err) {
      setError(err.message || "Failed to load series information");
    } finally {
      setLoading(false);
    }
  }, [seriesId]);

  useEffect(() => {
    loadSeries();
  }, [loadSeries]);

  const liveMatches = matches.filter((match) => match.matchStarted && !match.matchEnded);
  const completedMatches = matches.filter((match) => match.matchEnded || match.status === "completed");
  const upcomingMatches = matches.filter((match) => !match.matchStarted && !match.matchEnded);

  return (
    <div className="page-container pb-8">
      <PageHeader
        title={series?.name || "Series details"}
        description={
          series
            ? [`${formatDate(series.startDate)} - ${formatDate(series.endDate)}`, `ODI ${series.odi}`, `T20 ${series.t20}`, `Test ${series.test}`].join(" · ")
            : undefined
        }
      />

      <div className="space-y-8">
        {loading ? (
          <Loader label="Loading series matches..." />
        ) : error ? (
          <ErrorState message={error} onRetry={loadSeries} />
        ) : matches.length === 0 ? (
          <EmptyState icon="calendar" title="No matches found" description="The live data provider has no fixtures for this series yet." />
        ) : (
          <>
            {liveMatches.length > 0 && (
              <section>
                <h2 className="mb-4 flex items-center gap-2 font-display text-title-section font-semibold text-foreground">
                  <span className="h-6 w-2 rounded-full bg-destructive" />
                  Live Matches
                </h2>
                <div className="grid gap-4 md:grid-cols-2">
                  {liveMatches.map((match) => <LiveScoreCard key={match.id} match={match} />)}
                </div>
              </section>
            )}

            <section>
              <h2 className="mb-4 font-display text-title-section font-semibold text-foreground">All Series Matches</h2>
              <div className="grid gap-4 md:grid-cols-2">
                {matches.map((match) => <MatchCard key={match.id} match={match} />)}
              </div>
            </section>

            {completedMatches.length > 0 && (
              <section>
                <h2 className="mb-4 font-display text-title-section font-semibold text-foreground">Results</h2>
                <div className="grid gap-4 md:grid-cols-2">
                  {completedMatches.map((match) => <MatchCard key={`result-${match.id}`} match={match} />)}
                </div>
              </section>
            )}

            {upcomingMatches.length > 0 && (
              <section>
                <h2 className="mb-4 font-display text-title-section font-semibold text-foreground">Upcoming Fixtures</h2>
                <div className="grid gap-4 md:grid-cols-2">
                  {upcomingMatches.map((match) => <MatchCard key={`upcoming-${match.id}`} match={match} />)}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
