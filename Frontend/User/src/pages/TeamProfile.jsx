import React, { useEffect, useState } from 'react';
import { useParams, Link, useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import ShareMenu from '../community/ShareMenu';
import { useCommunityConfig } from '../community/CommunityConfigContext';
import PostsTab from '../community/PostsTab';
import BattingPositionBadge from '@shared/components/BattingPositionBadge';
import { locationLine } from '../../../Shared/utils/locationDisplay.js';
import { orgTypeIcon, orgTypeLabel, teamRoleLabel } from '../../../Shared/orgTypes.js';
import SquadManager from '../components/SquadManager';
import { getMyOrgAccess, removeOrgTeamPlayers } from '../services/organizationApi';
import { PERMISSIONS, can } from '../lib/orgUi';
import { useStoredUser } from './auth/auth';
import {
  EMPTY_PERFORMERS,
  PerformerCard,
  TeamMatchRow,
  formatDecimal,
} from '../components/TeamOverviewCards';
import { Button } from '@shared/ui/shadcn';
import {
  DetailLayout,
  DetailTabs,
  EmptyState,
  EntityAvatar,
  EntityCard,
  EntityHeader,
  ErrorState,
  SectionHeader,
  StatGrid,
  StatTile,
} from '@shared/ui/patterns';
import { Icon, hasIcon } from '@shared/ui/icons';

const idOf = (v) => v?._id || v?.id || v;

// Tabs a link can open directly (`/teams/:id?tab=squad`, used by the club page).
const TAB_KEYS = ['about', 'squad', 'stats', 'matches', 'branches', 'posts'];

/** A titled block of a detail page: a section heading, then a bordered box. */
function Panel({ id, title, count, action, children, flush = false }) {
  return (
    <section aria-labelledby={id} className="space-y-3">
      <SectionHeader id={id} title={title} count={count} action={action} as="h2" />
      <div className={flush ? 'overflow-hidden rounded-xl border border-border bg-card' : 'rounded-xl border border-border bg-card p-4'}>
        {children}
      </div>
    </section>
  );
}

/** Fixtures in one bordered list, a divider between rows. */
function MatchList({ matches, teamId, empty, live = false, result = false }) {
  if (!matches.length) return <p className="px-4 py-4 text-muted-foreground">{empty}</p>;
  return (
    <ul className="divide-y divide-border">
      {matches.map((match) => (
        <li key={match._id}>
          <TeamMatchRow match={match} teamId={teamId} live={live} result={result} />
        </li>
      ))}
    </ul>
  );
}

/** W / L / D as letters on a small chip: the letter carries the meaning, the colour only helps. */
function FormGuide({ form }) {
  if (!form) return null;
  const tone = { W: 'bg-success text-success-foreground', L: 'bg-destructive text-destructive-foreground' };
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card px-4 py-3">
      <span className="text-sm font-semibold text-muted-foreground">Form guide</span>
      <ol className="flex gap-1.5" aria-label="Recent results, newest last">
        {form.split('').map((ch, i) => (
          <li
            key={i}
            className={`flex size-8 items-center justify-center rounded-full text-sm font-bold ${tone[ch] || 'bg-muted text-muted-foreground'}`}
          >
            {ch}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** A label above a value, for the About details. */
function Detail({ label, children }) {
  if (children == null || children === '' || children === false) return null;
  return (
    <div className="min-w-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="break-words font-semibold text-foreground">{children}</dd>
    </div>
  );
}

export default function TeamProfile() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const [profile, setProfile] = useState(null);
  const [orgChain, setOrgChain] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [activeTab, setActiveTab] = useState(() => {
    const requested = searchParams.get('tab');
    return TAB_KEYS.includes(requested) ? requested : 'about';
  });
  // The squad actions are shown only when the organization's own access
  // endpoint says this account may manage players. The server re-checks every
  // write, so this is a display decision, not the authorization.
  const [orgAccess, setOrgAccess] = useState(null);
  const [removingId, setRemovingId] = useState(null);
  const [squadError, setSquadError] = useState('');
  // Bumped after a removal so the "Add existing" picker re-reads its list — the
  // player just removed is attachable again, and one added twice must not be.
  const [squadRefresh, setSquadRefresh] = useState(0);
  const storedUser = useStoredUser();
  const { enabled: communityEnabled } = useCommunityConfig();

  useEffect(() => {
    fetchTeam();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Optional share polish: the tab title and description use the team name once
  // it has loaded, so a shared link reads "Crescent XI" rather than the generic
  // directory title the router set on the way in.
  useEffect(() => {
    const loadedTeam = profile?.team;
    if (!loadedTeam?.name) return;
    document.title = `${loadedTeam.name} | CricAll`;
    const description = document.querySelector('meta[name="description"]');
    if (description) {
      description.setAttribute(
        'content',
        `Fixtures, results, squad and top performers for ${loadedTeam.name}, a cricket team on CricAll.`,
      );
    }
  }, [profile]);

  const fetchTeam = async () => {
    try {
      setLoadError(false);
      const res = await api.get(`/teams/${id}`);
      const data = res.data.data || res.data;
      setProfile(data);
      const team = data.team || data;
      const orgId = idOf(team.organizationRef);
      if (orgId) {
        try {
          const chainRes = await api.get(`/organizations/${orgId}/chain`);
          // The endpoint answers a bare array.
          const chain = chainRes.data?.data || chainRes.data?.chain || chainRes.data;
          setOrgChain(Array.isArray(chain) ? chain : []);
        } catch {
          // The org chain is decorative: the team page still renders without it.
        }
        if (storedUser) {
          try {
            setOrgAccess(await getMyOrgAccess(orgId));
          } catch {
            // Not a member, signed out, or a plain visitor: no squad actions.
            setOrgAccess(null);
          }
        }
      } else {
        setOrgAccess(null);
      }
    } catch (e) {
      console.error(e);
      if (e?.response?.status !== 404) setLoadError(true);
    }
    setLoading(false);
  };

  const tabs = [
    { value: 'about', label: 'About' },
    { value: 'squad', label: 'Squad' },
    { value: 'matches', label: 'Matches' },
    { value: 'stats', label: 'Stats' },
    { value: 'branches', label: 'Branches' },
    ...(communityEnabled ? [{ value: 'posts', label: 'Posts' }] : []),
  ];

  if (loading) {
    return (
      <div className="page-container py-16 text-center text-muted-foreground" role="status">
        Loading team...
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="page-container py-10">
        {loadError ? (
          <ErrorState
            title="This team did not load"
            description="Check your connection and try again."
            onRetry={() => {
              setLoading(true);
              fetchTeam();
            }}
          />
        ) : (
          <EmptyState icon="users" title="Team not found" description="The link may be old, or the team was removed." />
        )}
      </div>
    );
  }

  // PR 7: the page now reads the overview blocks the backend returns alongside
  // the squad. Defaulted so an older cached response still renders.
  const { team, ranking, branches } = profile;
  const recentMatches = profile.recentMatches || [];
  const upcomingMatches = profile.upcomingMatches || [];
  const liveMatches = profile.liveMatches || [];
  const topPerformers = profile.topPerformers || EMPTY_PERFORMERS;
  const players = team.players || [];
  const teamOrgId = idOf(team.organizationRef);
  const canManageSquad = Boolean(teamOrgId) && can(orgAccess?.permissions || [], PERMISSIONS.MANAGE_PLAYERS);

  const handleRemoveFromSquad = async (player) => {
    if (!teamOrgId) return;
    setRemovingId(player._id);
    setSquadError('');
    try {
      await removeOrgTeamPlayers(teamOrgId, id, [player._id]);
      setSquadRefresh((value) => value + 1);
      await fetchTeam();
    } catch (error) {
      setSquadError(error.message || 'Could not remove that player from the squad');
    } finally {
      setRemovingId(null);
    }
  };

  const place =
    team.privacy?.location !== 'hidden'
      ? [
          locationLine(team.locationLabels, [team.address?.city, team.address?.country].filter(Boolean).join(', ')),
          team.homeGround,
        ]
      : [];
  const description = [...place, team.establishedYear ? `Est. ${team.establishedYear}` : '']
    .filter(Boolean)
    .join(' · ');

  // The club chain ("Gulberg Stars → Under-19") above the name; each public club links to its page.
  const kicker = orgChain.length ? (
    <span className="flex flex-wrap items-center gap-1.5">
      {orgChain.map((org, idx) => (
        <React.Fragment key={org._id}>
          {idx > 0 ? <Icon name="chevron" className="text-muted-foreground" /> : null}
          {org.slug && org.isPublic !== false ? (
            <Link to={`/club/${org.slug}`} className="text-link underline-offset-2 hover:underline">
              {org.name}
            </Link>
          ) : (
            <span>{org.name}</span>
          )}
        </React.Fragment>
      ))}
    </span>
  ) : null;

  const meta = [
    teamRoleLabel(team.teamRole),
    team.organizationRef ? { label: orgTypeLabel(team.organizationRef), icon: orgTypeIcon(team.organizationRef) } : null,
    team.organizationRef?.verificationStatus === 'verified' ? { label: 'Verified', icon: 'check' } : null,
  ].filter(Boolean);

  const hasPerformers = topPerformers.topRunScorer || topPerformers.topWicketTaker || topPerformers.bestStrikeRate;
  const performersRail = (
    <>
      <Panel id="team-performers" title="Top performers">
        {!hasPerformers ? (
          <p className="text-muted-foreground">No individual performances recorded yet.</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 xl:grid-cols-1">
            <PerformerCard
              label="Top run scorer"
              performer={topPerformers.topRunScorer}
              detail={(player) => `${player.runs} runs in ${player.matches} matches`}
            />
            <PerformerCard
              label="Top wicket taker"
              performer={topPerformers.topWicketTaker}
              detail={(player) => `${player.wickets} wickets in ${player.matches} matches`}
            />
            <PerformerCard
              label="Best strike rate"
              performer={topPerformers.bestStrikeRate}
              detail={(player) => `${formatDecimal(player.strikeRate)} SR over ${player.matches} matches`}
            />
          </div>
        )}
      </Panel>

      <Panel id="team-best-players" title="Best players" flush>
        {topPerformers.bestPlayers.length === 0 ? (
          <p className="px-4 py-4 text-muted-foreground">No ranked players yet.</p>
        ) : (
          <ol className="divide-y divide-border">
            {topPerformers.bestPlayers.map((performer, index) => (
              <li key={performer._id || index} className="flex items-center gap-3 px-4 py-3">
                <span className="w-5 shrink-0 text-center text-sm font-semibold tabular-nums text-muted-foreground">
                  {index + 1}
                </span>
                <EntityAvatar src={performer.imageUrl} name={performer.name || 'Player'} size="sm" />
                <div className="min-w-0 flex-1">
                  <Link to={`/players/${performer._id}`} className="block truncate font-semibold text-link hover:underline">
                    {performer.name || 'Player'}
                  </Link>
                  <p className="text-sm tabular-nums text-muted-foreground">
                    {performer.runs} runs • {performer.wickets} wkts • {performer.matches} mat
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </Panel>
    </>
  );

  const contactRows = [
    (team.contactPhone || team.phone) && { icon: 'phone', label: 'Phone', value: team.contactPhone || team.phone },
    (team.contactEmail || team.email) && { icon: 'mail', label: 'Email', value: team.contactEmail || team.email },
    team.website && {
      icon: 'globe',
      label: 'Website',
      value: (
        <a href={team.website} target="_blank" rel="noopener noreferrer" className="text-link hover:underline">
          {team.website}
        </a>
      ),
    },
  ].filter(Boolean);

  const personName = (ref) => (typeof ref === 'object' ? ref.name || ref.email : ref);

  return (
    <div className="page-container space-y-5 pb-10 pt-4">
      <EntityHeader
        name={team.name}
        logo={team.logo}
        colour={team.primaryColor}
        kicker={kicker}
        meta={meta}
        description={description || undefined}
        actions={<ShareMenu kind="team" id={id} title={`${team.name} on CricAll`} variant="outline" />}
      />

      <StatGrid label="Team record">
        <StatTile label="Players" value={players.length} />
        <StatTile label="Played" value={ranking?.matchesPlayed || 0} />
        <StatTile label="Won" value={ranking?.matchesWon || 0} />
        <StatTile label="NRR" value={ranking?.netRunRate?.toFixed(2) || '0.00'} />
      </StatGrid>

      <FormGuide form={ranking?.form} />

      <DetailTabs label="Team sections" tabs={tabs} value={activeTab} onValueChange={setActiveTab}>
        {activeTab === 'about' && (
          <DetailLayout rail={performersRail} railLabel="Top performers">
            {liveMatches.length > 0 && (
              <section aria-labelledby="team-live-heading" className="space-y-3">
                <SectionHeader id="team-live-heading" title="Live now" />
                <div className="overflow-hidden rounded-xl border border-live/40 bg-card">
                  <MatchList matches={liveMatches} teamId={id} live empty="" />
                </div>
              </section>
            )}

            <Panel id="team-upcoming" title="Upcoming matches" flush>
              <MatchList matches={upcomingMatches} teamId={id} empty="No upcoming matches yet." />
            </Panel>

            <Panel id="team-recent" title="Recent results" flush>
              <MatchList matches={recentMatches} teamId={id} result empty="No completed matches yet." />
            </Panel>

            {team.description && (
              <Panel id="team-about" title="About">
                <p className="max-w-prose text-foreground">{team.description}</p>
              </Panel>
            )}

            <Panel id="team-details" title="Team details">
              <dl className="grid gap-4 sm:grid-cols-2">
                <Detail label="Category">{team.category}</Detail>
                <Detail label="Organization">{team.organization}</Detail>
                <Detail label="Branch">{team.branchName}</Detail>
                <Detail label="Programme">{team.incubationGroup ? 'Incubation' : null}</Detail>
                {team.privacy?.contactInfo !== 'hidden' &&
                  contactRows.map((row) => (
                    <Detail key={row.label} label={row.label}>
                      <span className="inline-flex items-center gap-2">
                        <Icon name={row.icon} className="text-muted-foreground" />
                        {row.value}
                      </span>
                    </Detail>
                  ))}
                <Detail label="Team colour">
                  {team.primaryColor ? (
                    <span className="inline-flex items-center gap-2">
                      <span aria-hidden="true" className="size-5 rounded-full border border-border" style={{ backgroundColor: team.primaryColor }} />
                      <span className="font-mono">{team.primaryColor}</span>
                    </span>
                  ) : null}
                </Detail>
                <Detail label="Admin">{team.adminRef ? personName(team.adminRef) : null}</Detail>
                <Detail label="Scorer">{team.scorerRef ? personName(team.scorerRef) : null}</Detail>
                <Detail label="Commentator">{team.commentatorRef ? personName(team.commentatorRef) : null}</Detail>
              </dl>
              {team.privacy?.contactInfo !== 'hidden' && contactRows.length === 0 ? (
                <p className="mt-4 text-sm text-muted-foreground">No contact information available</p>
              ) : null}
              {team.privacy?.socialLinks !== 'hidden' ? <div className="mt-4">{socialButtons(team)}</div> : null}
            </Panel>

            {team.fullAddress && team.privacy?.location !== 'hidden' && (
              <Panel id="team-ground" title="Home ground">
                <p className="font-semibold text-foreground">{team.fullAddress}</p>
                {team.latitude && team.longitude && (
                  <div className="mt-3 h-48 overflow-hidden rounded-lg border border-border">
                    <iframe
                      title={`Map of ${team.fullAddress}`}
                      width="100%"
                      height="100%"
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                      src={`https://www.google.com/maps?q=${team.latitude},${team.longitude}&z=15&output=embed`}
                    />
                  </div>
                )}
              </Panel>
            )}

            {team.privacy?.media !== 'hidden' && team.media && team.media.some((m) => m.url) && (
              <Panel id="team-gallery" title="Gallery">
                <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  {team.media.map((m, i) =>
                    m.url ? (
                      <li key={i}>
                        <a href={m.url} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-lg border border-border">
                          <img src={m.url} alt={m.caption || 'Team photo'} loading="lazy" className="h-32 w-full object-cover" />
                          {m.caption && <span className="block truncate px-2 py-1 text-sm text-muted-foreground">{m.caption}</span>}
                        </a>
                      </li>
                    ) : null,
                  )}
                </ul>
              </Panel>
            )}

            {team.privacy?.media !== 'hidden' && team.videos && team.videos.some((v) => v.url) && (
              <Panel id="team-videos" title="Videos" flush>
                <ul className="divide-y divide-border">
                  {team.videos.map((v, i) =>
                    v.url ? (
                      <li key={i}>
                        <a href={v.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 px-4 py-3 hover:bg-accent">
                          <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-foreground">
                            <Icon name="play" />
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate font-semibold text-foreground">{v.title || 'Watch video'}</span>
                            <span className="block truncate text-sm text-muted-foreground">{v.url}</span>
                          </span>
                        </a>
                      </li>
                    ) : null,
                  )}
                </ul>
              </Panel>
            )}
          </DetailLayout>
        )}

        {activeTab === 'squad' && (
          <div className="space-y-4">
            <SectionHeader
              title="Squad"
              count={players.length}
              action={
                canManageSquad && players.length > 0 ? (
                  <SquadManager orgId={teamOrgId} teamId={id} onChanged={fetchTeam} refreshSignal={squadRefresh} />
                ) : null
              }
            />

            {squadError ? (
              <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm font-semibold text-destructive">
                {squadError}
              </p>
            ) : null}

            {players.length === 0 ? (
              canManageSquad ? (
                <EmptyState
                  icon="users"
                  title="Add your first players"
                  description="Type a name, pick somebody who is already on CricAll, or paste a list. No account is needed."
                  action={<SquadManager orgId={teamOrgId} teamId={id} onChanged={fetchTeam} refreshSignal={squadRefresh} />}
                />
              ) : (
                <EmptyState icon="users" title="No players in this team yet." />
              )
            ) : (
              <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {players.map((player) => (
                  <li key={player._id} className="flex">
                    <EntityCard
                      className="relative w-full"
                      name={player.name}
                      logo={player.imageUrl}
                      title={
                        <Link to={`/players/${player._id}`} className="outline-none after:absolute after:inset-0 hover:underline">
                          {player.name}
                        </Link>
                      }
                      subtitle={player.playingRole || player.role || 'Player'}
                      badge={
                        player.jerseyNumber != null ? (
                          <span title="Jersey number" className="text-sm font-semibold tabular-nums text-muted-foreground">
                            #{player.jerseyNumber}
                          </span>
                        ) : null
                      }
                      footer={
                        canManageSquad ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleRemoveFromSquad(player)}
                            disabled={removingId === player._id}
                            aria-label={`Remove ${player.name} from the squad`}
                            className="relative z-10 w-full text-destructive hover:text-destructive"
                          >
                            {removingId === player._id ? 'Removing…' : 'Remove from squad'}
                          </Button>
                        ) : null
                      }

                    >
                      <BattingPositionBadge value={player.battingPosition} />
                      <dl className="mt-2 grid grid-cols-3 gap-2 text-sm">
                        <div>
                          <dt className="text-muted-foreground">Runs</dt>
                          <dd className="font-semibold tabular-nums text-foreground">{player.stats?.runs || 0}</dd>
                        </div>
                        <div>
                          <dt className="text-muted-foreground">Wkts</dt>
                          <dd className="font-semibold tabular-nums text-foreground">{player.stats?.wickets || 0}</dd>
                        </div>
                        <div>
                          <dt className="text-muted-foreground">Mat</dt>
                          <dd className="font-semibold tabular-nums text-foreground">{player.stats?.matches || 0}</dd>
                        </div>
                      </dl>
                    </EntityCard>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {activeTab === 'matches' && (
          <div className="space-y-6">
            <Panel id="team-matches-upcoming" title="Upcoming matches" flush>
              <MatchList matches={upcomingMatches} teamId={id} empty="No upcoming matches yet." />
            </Panel>
            <Panel id="team-matches-recent" title="Recent results" count={recentMatches.length || null} flush>
              <MatchList matches={recentMatches} teamId={id} result empty="No completed matches yet." />
            </Panel>
          </div>
        )}

        {activeTab === 'stats' && (
          <div className="space-y-4">
            <SectionHeader title="Team statistics" />
            {ranking ? (
              <>
                <StatGrid label="Results" className="lg:grid-cols-3">
                  <StatTile label="Played" value={ranking.matchesPlayed || 0} />
                  <StatTile label="Won" value={ranking.matchesWon || 0} />
                  <StatTile label="Lost" value={ranking.matchesLost || 0} />
                  <StatTile label="Points" value={ranking.points || 0} />
                  <StatTile label="Overall rank" value={ranking.overallRank ? `#${ranking.overallRank}` : '–'} />
                  <StatTile label="Category rank" value={ranking.categoryRank ? `#${ranking.categoryRank}` : '–'} />
                </StatGrid>
                <FormGuide form={ranking.form} />
              </>
            ) : (
              <EmptyState icon="chart" title="No statistics available yet." description="They appear after this team's first scored match." />
            )}
          </div>
        )}

        {activeTab === 'branches' && (
          <div className="space-y-4">
            <SectionHeader title={`${team.organization || 'Organization'} branches`} count={branches?.length || null} />
            {branches && branches.length > 0 ? (
              <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {branches.map((branch) => (
                  <li key={branch._id} className="flex">
                    <EntityCard
                      as={Link}
                      to={`/teams/${branch._id}`}
                      className="relative w-full"
                      title={branch.name}
                      subtitle={[branch.branchName, branch.city].filter(Boolean).join(', ') || undefined}
                      meta={[{ label: `${branch.players?.length || 0} players`, icon: 'users' }]}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon="branch" title="No other branches for this organization." />
            )}
          </div>
        )}

        {activeTab === 'posts' && (
          <div className="rounded-xl border border-border bg-card p-4">
            <PostsTab kind="team" subjectId={id} subjectName={team.name} />
          </div>
        )}
      </DetailTabs>
    </div>
  );
}

const socialButtons = (team) => {
  const sl = (key, legacy) => team.socialLinks?.[key] || team[legacy];
  const links = [
    ['facebook', 'Facebook', 'facebook', sl('facebook', 'facebookUrl')],
    ['instagram', 'Instagram', 'instagram', sl('instagram', 'instagramUrl')],
    ['twitter', 'X', 'twitter', sl('twitter', 'twitterUrl')],
    ['youtube', 'YouTube', 'youtube', sl('youtube', 'youtubeUrl')],
    ['whatsapp', 'WhatsApp', 'whatsapp', sl('whatsapp', '')],
  ].filter(([, , , url]) => url);
  if (links.length === 0) {
    return <p className="text-sm text-muted-foreground">No social links available</p>;
  }
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Social links">
      {links.map(([key, label, icon, url]) => (
        <li key={key}>
          <Button asChild variant="outline" size="sm">
            <a href={url} target="_blank" rel="noopener noreferrer">
              {hasIcon(icon) ? <Icon name={icon} /> : null}
              {label}
            </a>
          </Button>
        </li>
      ))}
    </ul>
  );
};
