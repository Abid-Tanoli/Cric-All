import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../services/api";
import LoadingWithTimeout from "../components/LoadingWithTimeout";
import { EmptyState, EntityCard, ErrorState, PageHeader } from "@shared/ui/patterns";
import { countLabel } from "../utils/countLabel";

export default function InternationalTeams() {
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchTeams();
  }, []);

  const fetchTeams = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get("/categories/teams/international");
      setTeams(res.data);
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Failed to load international teams");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-container pb-8">
      <PageHeader title="International teams" description="National cricket teams from around the world." />
      {loading ? (
        <LoadingWithTimeout label="Loading teams..." />
      ) : error ? (
        <ErrorState title="Teams did not load" description={error} onRetry={fetchTeams} />
      ) : teams.length === 0 ? (
        <EmptyState icon="globe" title="No international teams yet" description="Check back later." />
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {teams.map((team) => (
            <li key={team._id} className="flex">
              <EntityCard
                as={Link}
                to={`/players?team=${team._id}`}
                title={team.name}
                logo={team.logo}
                meta={[{ icon: "users", label: countLabel(team.players?.length, "player") }]}
                className="w-full"
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
