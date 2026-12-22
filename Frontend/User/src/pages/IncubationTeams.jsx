import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../services/api";
import LoadingWithTimeout from "../components/LoadingWithTimeout";
import { EmptyState, EntityAvatar, EntityCard, ErrorState, PageHeader } from "@shared/ui/patterns";
import { countLabel } from "../utils/countLabel";

export default function IncubationTeams() {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchGroups();
  }, []);

  const fetchGroups = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get("/categories/incubation");
      setGroups(res.data);
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Failed to load incubation teams");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-container pb-8">
      <PageHeader title="Incubation teams" description="Internal training and development teams." />
      {loading ? (
        <LoadingWithTimeout label="Loading teams..." />
      ) : error ? (
        <ErrorState title="Incubation teams did not load" description={error} onRetry={fetchGroups} />
      ) : groups.length === 0 ? (
        <EmptyState icon="rocket" title="No incubation groups yet" description="Training teams show here once they are added." />
      ) : (
        <div className="space-y-8">
          {groups.map((group) => (
            <section key={group._id} aria-label={group.name} className="space-y-4">
              <div className="flex items-center gap-3">
                <EntityAvatar src={group.logo} name={group.name} size="md" />
                <div className="min-w-0">
                  <h2 className="font-display text-title-section font-semibold text-foreground">{group.name}</h2>
                  {group.parentOrganization ? (
                    <p className="text-sm text-muted-foreground">{group.parentOrganization}</p>
                  ) : null}
                </div>
              </div>
              {group.description ? <p className="max-w-prose text-muted-foreground">{group.description}</p> : null}
              {group.teams?.length ? (
                <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {group.teams.map((team) => (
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
              ) : (
                <EmptyState icon="shield" title="No teams in this group yet" />
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
