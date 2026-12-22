import React, { Fragment, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ListAd } from "../components/ads/AdSlot";
import { LIST_AD_SPACING, planOrdinal, sectionAdPlan } from "../components/ads/placements";
import { api } from "../services/api";
import LoadingWithTimeout from "../components/LoadingWithTimeout";
import LocationFilters from "../components/LocationFilters";
import { locationQueryFromSearchParams } from "../utils/locationFilterLevels";
import { LOCATION_FILTER_LEVELS } from "../utils/locationFilterLevels";
import { ClearFilters, FilterSelect } from "../components/FilterBar";
import useFilterCount from "../hooks/useFilterCount";
import { orgTypeFromSearchParams } from "../utils/orgTypeParam";
import LevelFilter from "../components/LevelFilter";
import AgeFilter from "../components/AgeFilter";
import { activeAgeGroup } from "../utils/ageGroups";
import { Input } from "@shared/ui/shadcn";
import { normalizeOrgType, orgTypeIcon, orgTypeLabel, teamRoleLabel } from "../../../Shared/orgTypes.js";
import { Icon } from "@shared/ui/icons";
import { EmptyState, EntityCard, ErrorState, PageHeader, ResponsiveFilters, SectionHeader } from "@shared/ui/patterns";

// Section titles: plain plurals ("Industrys" used to slip through).
const PLURAL = {
  School: "Schools", College: "Colleges", University: "Universities",
  Organization: "Organizations", Business: "Businesses", Industry: "Industries",
  Club: "Clubs", Corporate: "Corporate teams", Academy: "Academies",
  International: "International teams", Other: "Other teams",
};

const URL_FILTER_KEYS = ["orgType", "ageGroup", ...LOCATION_FILTER_LEVELS];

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

  const teamGroups = Object.entries(groupedTeams);
  const adPlan = sectionAdPlan(teamGroups.map(([, catTeams]) => catTeams.length), LIST_AD_SPACING.cards);

  const filterCount = useFilterCount(URL_FILTER_KEYS, activeCategory !== "all" ? 1 : 0);

  return (
    <div className="page-container space-y-6 pb-8">
      <PageHeader title="Teams" description="Find a team by category, level, age group or place." className="pb-0" />

      {/* One row from 640px; on a phone the selects move into the Filters sheet. */}
      <ResponsiveFilters
        label="Filter teams"
        activeCount={filterCount}
        search={
          <Input
            type="search"
            aria-label="Search teams or organizations"
            placeholder="Search teams or organizations"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        }
      >
        <FilterSelect
          label="Team category"
          value={activeCategory === "all" ? "" : activeCategory}
          options={[{ value: "", label: "All categories" }, ...visibleCategories.map((cat) => ({ value: cat, label: cat }))]}
          onChange={(value) => setActiveCategory(value || "all")}
        />
        <LevelFilter ariaLabel="Filter by organization type" options={orgTypeOptions} />
        <AgeFilter />
        <LocationFilters />
        <ClearFilters keys={URL_FILTER_KEYS} active={activeCategory !== "all"} onClear={() => setActiveCategory("all")} />
      </ResponsiveFilters>

      {loading ? (
        <LoadingWithTimeout label="Loading teams..." />
      ) : error ? (
        <ErrorState title="Teams did not load" description="Please try again in a moment." onRetry={fetchTeams} />
      ) : Object.keys(groupedTeams).length === 0 ? (
        <EmptyState
          icon="users"
          title={searchTerm || filterCount ? "No teams match these filters." : "No teams yet."}
          description="Check back later for new teams."
        />
      ) : (
        teamGroups.map(([category, catTeams], section) => {
          const headingId = `teams-${category.toLowerCase()}`;
          const adBefore = (index) => planOrdinal(adPlan, section, index);
          return (
            <Fragment key={category}>
              {/* Z1 (§7): between categories, or after whole rows of cards. */}
              {adBefore(0) >= 0 ? <ListAd ordinal={adBefore(0)} /> : null}
              <section aria-labelledby={headingId} className="space-y-4">
                <SectionHeader
                  id={headingId}
                  title={PLURAL[category] || category}
                  count={`${catTeams.length} team${catTeams.length > 1 ? "s" : ""}`}
                />
                <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {catTeams.map((team, index) => (
                    <Fragment key={team._id}>
                      {index > 0 && adBefore(index) >= 0 ? (
                        <ListAd as="li" ordinal={adBefore(index)} className="col-span-full" />
                      ) : null}
                      <li className="flex">
                        <TeamCard team={team} />
                      </li>
                    </Fragment>
                  ))}
                </ul>
              </section>
            </Fragment>
          );
        })
      )}
    </div>
  );
}

/**
 * One team. The name is the card's link (stretched over the whole card) so
 * the club page link in the footer can be a second, separate link.
 */
function TeamCard({ team }) {
  const org = team.organizationRef;
  const subtitle = [org ? orgTypeLabel(org) : "", team.organization || team.branchName].filter(Boolean).join(" · ");
  const clubLink = org?.slug && org.isPublic !== false;
  return (
    <EntityCard
      className="relative w-full transition-colors focus-within:ring-2 focus-within:ring-ring hover:bg-accent"
      title={
        <Link to={`/teams/${team._id}`} className="outline-none after:absolute after:inset-0 after:content-['']">
          {team.name}
        </Link>
      }
      name={team.name}
      subtitle={subtitle || undefined}
      logo={team.logo}
      colour={team.teamColorPrimary || undefined}
      meta={[
        { label: teamRoleLabel(team.teamRole), icon: "shield" },
        { label: `${team.players?.length || 0} players`, icon: "users" },
        ...(team.address?.city ? [{ label: team.address.city, icon: "pin" }] : []),
        ...(org?.verificationStatus === "verified" ? [{ label: "Verified", icon: "check" }] : []),
      ]}
      footer={
        clubLink ? (
          <Link to={`/club/${org.slug}`} className="relative z-10 inline-flex min-h-11 items-center gap-1.5 font-semibold text-link underline-offset-4 hover:underline">
            <Icon name={orgTypeIcon(org)} />
            {org.name || "Club"} page
          </Link>
        ) : null
      }
    />
  );
}
