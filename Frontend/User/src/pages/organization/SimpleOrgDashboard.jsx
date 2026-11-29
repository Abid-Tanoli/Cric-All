import React, { useState } from "react";
import { Link } from "react-router-dom";
import { PERMISSIONS, can } from "../../lib/orgUi";
import IssueReportButton from "../../components/IssueReportButton";
import OrgHome from "./OrgHome";
import OrgOverview from "./OrgOverview";
import OrgMembers from "./OrgMembers";
import OrgInvitations from "./OrgInvitations";
import OrgSettings from "./OrgSettings";
import OrgTeams from "./OrgTeams";
import OrgMatches from "./OrgMatches";
import OrgCompetitions from "./OrgCompetitions";
import OrgEvents from "./OrgEvents";
import OrgIssueReports from "./OrgIssueReports";

// T2.4 / 03-UI-UX.md §5: the owner's 9 tabs become Home + 3 sections, phone
// first. Every old screen is still reachable (Matches, Teams, or More) and each
// keeps its own permission check.
export const SECTIONS = [
  { id: "home", label: "Home" },
  { id: "matches", label: "Matches" },
  { id: "teams", label: "Teams", permission: PERMISSIONS.MANAGE_TEAMS },
  { id: "more", label: "More" },
];

export const MORE_ITEMS = [
  { id: "people", label: "People", hint: "Members and invitations" },
  { id: "details", label: "Club details", hint: "Name, logo, contact, privacy", permission: PERMISSIONS.MANAGE_ORG },
  { id: "reports", label: "My reports", hint: "Problems you reported", permission: PERMISSIONS.SCORE_MATCH },
  { id: "events", label: "Events", hint: "Older event fixtures", permission: PERMISSIONS.CREATE_MATCH },
  { id: "summary", label: "Club summary", hint: "Counts, your access, recent activity" },
];

const allowed = (entry, permissions) => !entry.permission || can(permissions, entry.permission);

function SubTabs({ label, items, value, onChange }) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-2 overflow-x-auto pb-1">
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={`min-h-[48px] shrink-0 rounded-xl border px-4 text-base font-semibold ${
              active
                ? "border-transparent bg-[var(--ui-primary)] text-[var(--ui-on-primary)]"
                : "border-cric-border bg-cric-card text-cric-text"
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

export default function SimpleOrgDashboard({
  org,
  access,
  events,
  eventsLoading,
  eventsError,
  onEventsChanged,
  onOrgsChanged,
  onOrgSaved,
  currentUserId,
  nav,
  onNavigate,
}) {
  const permissions = access?.permissions || [];
  const canScore = can(permissions, PERMISSIONS.SCORE_MATCH);
  const canManageFixtures = can(permissions, PERMISSIONS.CREATE_MATCH);
  const [createToken, setCreateToken] = useState(0);
  const [peopleTab, setPeopleTab] = useState("members");

  const sections = SECTIONS.filter((entry) => allowed(entry, permissions));
  const section = sections.some((entry) => entry.id === nav.section) ? nav.section : "home";
  const matchTabs = [
    ...(canScore ? [{ id: "fixtures", label: "Fixtures" }] : []),
    { id: "tournaments", label: "Tournaments" },
  ];
  const matchTab = matchTabs.some((entry) => entry.id === nav.sub) ? nav.sub : matchTabs[0].id;
  const moreItems = MORE_ITEMS.filter((entry) => allowed(entry, permissions));
  const moreItem = section === "more" && moreItems.some((entry) => entry.id === nav.sub) ? nav.sub : null;

  const go = (nextSection, sub = null, { create = false } = {}) => {
    setCreateToken((token) => (create ? token + 1 : 0));
    onNavigate({ section: nextSection, sub });
  };
  const openFromHome = (target) => {
    if (target === "teams") go("teams");
    else if (target === "tournaments") go("matches", "tournaments");
    else go("matches", canScore ? "fixtures" : "tournaments");
  };

  return (
    <div className="space-y-4">
      <nav aria-label="Club sections" className="grid gap-1 rounded-2xl border border-cric-border bg-cric-card p-1" style={{ gridTemplateColumns: `repeat(${sections.length}, minmax(0, 1fr))` }}>
        {sections.map((entry) => {
          const active = entry.id === section;
          return (
            <button
              key={entry.id}
              type="button"
              aria-current={active ? "page" : undefined}
              onClick={() => go(entry.id)}
              className={`min-h-[48px] rounded-xl px-2 text-base font-semibold ${
                active ? "bg-[var(--ui-primary)] text-[var(--ui-on-primary)]" : "text-cric-text"
              }`}
            >
              {entry.label}
            </button>
          );
        })}
      </nav>

      {section === "home" && (
        <OrgHome org={org} access={access} onStartMatch={() => go("matches", "fixtures", { create: true })} onOpen={openFromHome} />
      )}

      {section === "matches" && (
        <div className="space-y-3">
          <SubTabs label="Matches" items={matchTabs} value={matchTab} onChange={(sub) => go("matches", sub)} />
          {matchTab === "fixtures" ? (
            <OrgMatches
              key={`fixtures-${createToken}`}
              orgId={org._id}
              events={events}
              canManage={canManageFixtures}
              canScore={canScore}
              initialCreating={createToken > 0}
              onChanged={onEventsChanged}
            />
          ) : (
            <OrgCompetitions orgId={org._id} access={access} />
          )}
        </div>
      )}

      {section === "teams" && <OrgTeams orgId={org._id} org={org} access={access} onChanged={onOrgsChanged} />}

      {section === "more" && !moreItem && (
        <div className="space-y-3">
          <ul className="divide-y divide-cric-border overflow-hidden rounded-2xl border border-cric-border bg-cric-card">
            {moreItems.map((entry) => (
              <li key={entry.id}>
                <button
                  type="button"
                  onClick={() => go("more", entry.id)}
                  className="flex min-h-[64px] w-full items-center justify-between gap-3 px-4 py-3 text-left"
                >
                  <span>
                    <span className="block text-base font-bold text-cric-text">{entry.label}</span>
                    <span className="block text-sm text-cric-muted">{entry.hint}</span>
                  </span>
                  <span aria-hidden="true" className="text-xl text-cric-muted">›</span>
                </button>
              </li>
            ))}
          </ul>
          <div className="grid gap-3">
            {org.slug && org.isPublic !== false ? (
              <Link to={`/club/${org.slug}`} className="ui-button ui-button--secondary ui-button--block">
                <span className="ui-button__label">View public club page</span>
              </Link>
            ) : null}
            {canScore ? <IssueReportButton orgId={org._id} /> : null}
            <Link to="/organization/new" className="ui-button ui-button--secondary ui-button--block">
              <span className="ui-button__label">Create another club</span>
            </Link>
          </div>
        </div>
      )}

      {moreItem ? (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => go("more")}
            className="min-h-[48px] text-base font-semibold text-[var(--ui-primary)] underline underline-offset-4"
          >
            ‹ More
          </button>
          {moreItem === "people" && (
            <>
              <SubTabs
                label="People"
                items={[
                  { id: "members", label: "Members" },
                  { id: "invitations", label: "Invitations" },
                ]}
                value={peopleTab}
                onChange={setPeopleTab}
              />
              {peopleTab === "members" ? (
                <OrgMembers orgId={org._id} access={access} currentUserId={currentUserId} onChanged={onOrgsChanged} />
              ) : (
                <OrgInvitations orgId={org._id} access={access} />
              )}
            </>
          )}
          {moreItem === "details" && (
            <OrgSettings key={`${org._id}:${org.updatedAt || ""}`} org={org} access={access} onSaved={onOrgSaved} />
          )}
          {moreItem === "reports" && <OrgIssueReports orgId={org._id} />}
          {moreItem === "events" && (
            <OrgEvents orgId={org._id} events={events} loading={eventsLoading} error={eventsError} onChanged={onEventsChanged} />
          )}
          {moreItem === "summary" && (
            <OrgOverview
              org={org}
              access={access}
              onGoToTab={(tab) =>
                tab === "teams" ? go("teams") : tab === "members" ? go("more", "people") : go("more")
              }
            />
          )}
        </div>
      ) : null}
    </div>
  );
}
