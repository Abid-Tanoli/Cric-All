import React, { useCallback, useEffect, useState } from "react";
import LiveScoreCard from "./LiveScoreCard";
import Loader from "./Loader";
import ErrorState from "./ErrorState";
import { getCurrentMatches } from "../../services/cricApi";
import { useCricketProviderStatus, isProviderConfigured } from "../../hooks/useCricketProviderStatus";
import { Button } from "@shared/ui/shadcn";
import { Icon } from "@shared/ui/icons";
import { EmptyState, SectionHeader } from "@shared/ui/patterns";

export default function LiveMatchesSection() {
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  // Without a configured provider there is nothing to show, so the whole
  // section is hidden instead of advertising a broken feed.
  const providerStatus = useCricketProviderStatus();
  const providerConfigured = isProviderConfigured(providerStatus);

  const loadLiveMatches = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      if (!providerConfigured) {
        setMatches([]);
        setLoading(false);
        return;
      }

      const data = await getCurrentMatches();
      setMatches(data.filter((match) => match.matchStarted && !match.matchEnded));
    } catch (err) {
      setError(err.message || "Failed to load external live matches");
    } finally {
      setLoading(false);
    }
  }, [providerConfigured]);

  useEffect(() => {
    if (providerStatus !== null) loadLiveMatches();
  }, [loadLiveMatches, providerStatus]);

  // Nothing until the status is known: a heading that shows and then vanishes
  // made the Matches page jump (CLS) on every visit without a provider.
  if (!providerConfigured) return null;

  return (
    <section aria-labelledby="provider-live" className="space-y-4">
      <SectionHeader
        id="provider-live"
        title="Other live matches"
        description="From the live cricket data provider, refreshed every few minutes."
        action={
          <Button variant="outline" onClick={loadLiveMatches}>
            <Icon name="refresh" />
            Refresh
          </Button>
        }
      />

      {loading ? (
        <Loader label="Loading external live scores..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadLiveMatches} />
      ) : matches.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {matches.map((match) => <LiveScoreCard key={match.id} match={match} />)}
        </div>
      ) : (
        <EmptyState icon="tv" title="No other live matches right now." />
      )}
    </section>
  );
}
