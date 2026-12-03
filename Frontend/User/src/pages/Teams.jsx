import React, { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../services/api";
import LoadingWithTimeout from "../components/LoadingWithTimeout";
import LocationFilters, { locationQueryFromSearchParams } from "../components/LocationFilters";
import { orgTypeFromSearchParams } from "../components/OrgTypeFilter";
import LevelFilter from "../components/LevelFilter";
import AgeFilter from "../components/AgeFilter";
import { activeAgeGroup } from "../utils/ageGroups";
import { Button, Card, Input, Badge, cn } from "@shared/ui/shadcn";
import { normalizeOrgType, orgTypeIcon, orgTypeLabel, teamRoleLabel, verificationBadge } from "../../../Shared/orgTypes.js";
import { Icon } from "@shared/ui/icons";

const ICONS = {
  School: "school", College: "graduation", University: "landmark",
  Organization: "building", Business: "briefcase", Industry: "factory",
  Club: "bat", Corporate: "building", Academy: "star",
  International: "globe", Other: "list",
};

export default function Teams() {
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeCategory, setActiveCategory] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [searchParams] = useSearchParams();
  const activeOrgType = orgTypeFromSearchParams(searchParams) || "all";
  // T8.3: the age chips (simple UI) filter by the team's own age group.
  const ageGroup = activeAgeGroup(searchParams);
  const locationQuery = locationQueryFromSearchParams(searchParams);
  const locationKey = JSON.stringify(locationQuery);

  useEffect(() => {
    fetchTeams();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCategory, activeOrgType, ageGroup, searchTerm, locationKey]);

  // Options are derived from the teams actually loaded, so the filter always
  // reflects real organization types instead of a hardcoded enum. "all" is the
  // mixed view.
  const orgTypeOptions = useMemo(() => {
    const types = new Map();
    teams.forEach((team) => {
      const ref = team.organizationRef;
      const raw = String(ref?.orgType || ref?.type || "").toLowerCase();
      if (raw && !types.has(raw)) types.set(raw, normalizeOrgType(raw));
    });
    return Array.from(types.values(), (type) => ({
      value: type,
      label: orgTypeLabel(type),
      icon: orgTypeIcon(type),
    })).sort((a, b) => a.label.localeCompare(b.label));
  }, [teams]);

  const fetchTeams = async () => {
    try {
      setLoading(true);
      const params = {
        limit: 120,
        includePlayers: false,
      };
      if (activeCategory !== "all") params.category = activeCategory;
      if (activeOrgType !== "all") params.orgType = activeOrgType;
      if (ageGroup) params.ageGroup = ageGroup;
      if (searchTerm.trim()) params.search = searchTerm.trim();
      Object.assign(params, locationQuery);

      const teamsRes = await api.get("/teams", { params, timeout: 8000 });
      const payload = Array.isArray(teamsRes.data) ? teamsRes.data : (teamsRes.data?.teams || []);
      setTeams(payload);
      setError(null);
    } catch (e) {
      console.error(e);
      setError(e.response?.data?.message || e.message || "Failed to load teams");
      setTeams([]);
    } finally {
      setLoading(false);
    }
  };

  const filteredTeams = teams.filter(t => {
    if (activeOrgType !== "all") {
      const allowed = activeOrgType.split(",").map(normalizeOrgType);
      const raw = String(t.organizationRef?.orgType || t.organizationRef?.type || "").toLowerCase();
      if (!allowed.includes(normalizeOrgType(raw))) return false;
    }
    if (activeCategory !== "all" && t.category !== activeCategory) return false;
    if (searchTerm && !t.name.toLowerCase().includes(searchTerm.toLowerCase()) &&
        !t.organization?.toLowerCase().includes(searchTerm.toLowerCase()) &&
        !t.branchName?.toLowerCase().includes(searchTerm.toLowerCase())) return false;
    if (!["School", "College", "University", "Organization", "Business", "Industry", "Club", "Corporate", "Academy", "International", "Other"].includes(t.category)) return false;
    return true;
  });

  const groupedTeams = {};
  const visibleCategories = ["School", "College", "University", "Organization", "Business", "Industry", "Club", "Corporate", "Academy", "International", "Other"];
  visibleCategories.forEach(cat => {
    const catTeams = filteredTeams.filter(t => t.category === cat);
    if (catTeams.length > 0) {
      groupedTeams[cat] = catTeams;
    }
  });

  return (
    <div className="min-h-screen bg-cric-bg text-cric-text font-sans">

      <div className="bg-cric-accent text-cric-on-accent py-16 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-blue-600/10 rounded-full -mr-48 -mt-48 blur-3xl" />
        <div className="max-w-7xl mx-auto px-4 relative">
          <h1 className="text-5xl font-black uppercase tracking-tighter italic mb-4"><Icon name="bat" /> Teams Directory</h1>
          <p className="text-blue-200/60 font-black uppercase tracking-widest text-sm">Explore teams by category</p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Search & Filter */}
        <Card className="mb-8">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Team category">
            <Button
              size="sm"
              variant={activeCategory === "all" ? "default" : "secondary"}
              aria-pressed={activeCategory === "all"}
              onClick={() => setActiveCategory("all")}
            >
              <Icon name="list" /> All
            </Button>
            {visibleCategories.map(cat => (
              <Button
                key={cat}
                size="sm"
                variant={activeCategory === cat ? "default" : "secondary"}
                aria-pressed={activeCategory === cat}
                onClick={() => setActiveCategory(cat)}
              >
                <Icon name={ICONS[cat] || "list"} /> {cat}
              </Button>
            ))}
          </div>
          <div className="max-w-sm space-y-2">
            <LevelFilter ariaLabel="Filter by organization type" options={orgTypeOptions} />
            <AgeFilter />
          </div>
          <Input
            type="search"
            aria-label="Search teams or organizations"
            placeholder="Search teams or organizations..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          <div>
            <LocationFilters />
          </div>
        </Card>

        {loading ? (
          <LoadingWithTimeout label="Loading Teams..." />
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="text-5xl mb-4"><Icon name="warning" /></div>
            <h2 className="text-2xl font-black text-cric-text mb-2">Teams unavailable</h2>
            <p className="text-cric-muted text-sm mb-4">
              Teams could not be loaded right now. Please try again soon.
            </p>
            <Button onClick={fetchTeams}>Try Again</Button>
          </div>
        ) : Object.keys(groupedTeams).length === 0 ? (
          <div className="text-center py-20">
            <p className="text-6xl mb-4"><Icon name="bat" /></p>
            <p className="text-xl font-black text-cric-muted">No teams found</p>
            <p className="text-cric-muted text-sm mt-2">Check back later for new teams.</p>
          </div>
        ) : (
          Object.entries(groupedTeams).map(([category, catTeams]) => (
            <div key={category} className="mb-10">
              <div className="flex items-center gap-3 mb-6">
                <span className="text-3xl"><Icon name={ICONS[category] || "list"} /></span>
                <h2 className="text-3xl font-black text-cric-accent uppercase tracking-tighter italic">
                  {category}s
                </h2>
                <Badge variant="secondary">
                  {catTeams.length} team{catTeams.length > 1 ? 's' : ''}
                </Badge>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {catTeams.map(team => (
                  <Card
                    key={team._id}
                    className={cn("group gap-0 overflow-hidden p-0 transition-shadow hover:shadow-lg sm:p-0")}
                  >
                    <Link to={`/teams/${team._id}`} className="block">
                    <div
                      className="h-20 flex items-center justify-center relative"
                      style={{ background: `linear-gradient(135deg, ${team.teamColorPrimary || '#031d44'}, ${team.teamColorSecondary || '#003087'})` }}
                    >
                      {team.logo ? (
                        <img src={team.logo} alt="" width={56} height={56} loading="lazy" className="h-14 w-14 object-contain rounded-full bg-white/20 p-1" />
                      ) : (
                        <span className="text-2xl font-black text-white/80">{team.shortName || team.name.substring(0, 3).toUpperCase()}</span>
                      )}
                    </div>
                    <div className="p-4">
                      <div className="flex items-start justify-between mb-2">
                        <h3 className="font-bold text-cric-accent group-hover:text-cric-accent transition-colors">
                          {team.name}
                        </h3>
                        <span className="text-xs opacity-50"><Icon name={ICONS[category]} /></span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-cric-muted">
                        {team.organization && <span><Icon name="building" /> {team.organization}</span>}
                        <span className="rounded-full border border-cric-border bg-cric-bg px-2 py-0.5 text-[10px] font-black uppercase tracking-wider">
                          {teamRoleLabel(team.teamRole)}
                        </span>
                        {team.branchName && <span><Icon name="pin" /> {team.branchName}</span>}
                        {team.organizationRef ? (
                          <span className="rounded-full border border-cric-border bg-cric-bg px-2 py-0.5 text-[10px] font-black uppercase tracking-wider">
                            <Icon name={orgTypeIcon(team.organizationRef)} /> {orgTypeLabel(team.organizationRef)}
                          </span>
                        ) : null}
                        {team.organizationRef?.verificationStatus === "verified" ? (
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-black uppercase tracking-wider ${verificationBadge("verified").className}`}>
                            ✓ Verified
                          </span>
                        ) : null}
                      </div>
                      <div className="flex items-center justify-between mt-3 pt-3 border-t border-ui-divider">
                        <span className="text-xs text-cric-muted"><Icon name="users" /> {team.players?.length || 0} players</span>
                        {team.address?.city && (
                          <span className="text-xs text-cric-muted"><Icon name="pin" /> {team.address.city}</span>
                        )}
                      </div>
                    </div>
                    </Link>
                    {team.organizationRef?.slug && team.organizationRef.isPublic !== false ? (
                      <div className="border-t border-ui-divider px-4 py-2">
                        <Link
                          to={`/club/${team.organizationRef.slug}`}
                          className="text-[10px] font-black uppercase tracking-wider text-cric-accent hover:underline"
                        >
                          <Icon name="ground" /> {team.organizationRef.name || "Club"} page
                        </Link>
                      </div>
                    ) : null}
                  </Card>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
