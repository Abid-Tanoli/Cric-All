import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../services/api";
import LoadingWithTimeout from "../components/LoadingWithTimeout";
import { EmptyState, EntityCard, ErrorState, PageHeader } from "@shared/ui/patterns";
import { countLabel } from "../utils/countLabel";

export default function LeagueTeams() {
  const [leagues, setLeagues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchLeagues();
  }, []);

  const fetchLeagues = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get("/categories/leagues");
      setLeagues(res.data);
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Failed to load leagues");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-container pb-8">
      <PageHeader title="International leagues" description="Professional franchise leagues worldwide." />
      {loading ? (
        <LoadingWithTimeout label="Loading leagues..." />
      ) : error ? (
        <ErrorState title="Leagues did not load" description={error} onRetry={fetchLeagues} />
      ) : leagues.length === 0 ? (
        <EmptyState icon="trophy" title="No leagues yet" />
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {leagues.map((league) => (
            <li key={league._id} className="flex">
              <EntityCard
                as={Link}
                to={`/teams/leagues/${league._id}`}
                title={league.name}
                logo={league.logo}
                meta={[
                  { icon: "shield", label: countLabel(league.teams?.length, "team") },
                  { icon: "ball", label: league.format || "T20" },
                ]}
                className="w-full"
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
