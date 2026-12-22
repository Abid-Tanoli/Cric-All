import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../services/api';

const asArray = (value) => Array.isArray(value) ? value : [];

/** A series' info, points table, squads and highlight links (each falls back when its request fails); null on an unexpected error. */
async function loadSeriesDetail(seriesId) {
  try {
    const [infoRes, pointsRes, squadRes, highlightsRes] = await Promise.all([
      api.get(`/international/series/${seriesId}`).catch(() => ({ data: { data: null } })),
      api.get(`/international/series/${seriesId}/points`).catch(() => ({ data: { data: [] } })),
      api.get(`/international/series/${seriesId}/squad`).catch(() => ({ data: { data: [] } })),
      api.get(`/international/highlights?seriesId=${encodeURIComponent(seriesId)}`).catch(() => ({ data: { data: [] } })),
    ]);
    return {
      seriesInfo: infoRes.data.data,
      providerStatus: infoRes.data.providerStatus || null,
      points: asArray(pointsRes.data.data),
      squad: asArray(squadRes.data.data),
      highlights: asArray(highlightsRes.data.data),
    };
  } catch (error) {
    console.error('Series detail error:', error);
    return null;
  }
}
const getSeriesInfo = (series = {}) => series.info || series.series || series;
const getSeriesMatches = (series = {}) => asArray(series.matchList || series.matches || series.matchInfo);
const getMatchId = (match = {}) => match.id || match._id || match.matchId;

const statsLinks = ['Most Runs', 'Most Wickets', 'High Scores', 'Best Bowling', 'High Team Totals', 'Most Catches'];

const formatDate = (value, options = {}) => {
  if (!value) return '';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString(undefined, { month: 'long', day: '2-digit', year: 'numeric', ...options });
};

const isResult = (match = {}) => {
  const marker = String(match.ms || match.status || '').toLowerCase();
  return match.matchEnded || marker === 'result' || marker === 'completed' || marker.includes('won');
};

const isUpcoming = (match = {}) => !isResult(match);

const scoreLine = (score = {}) => {
  if (score.chaseText) return score.chaseText;
  const runs = score.r ?? score.runs ?? 0;
  const wickets = score.w ?? score.wickets;
  if (wickets === undefined || wickets === null || Number(wickets) >= 10) return String(runs);
  return `${runs}/${wickets}`;
};

const teamCode = (score = {}, match = {}, index = 0) =>
  score.team || score.shortName || match.teamInfo?.[index]?.shortname || match.teams?.[index] || 'TBD';

const matchDescription = (match = {}, seriesName = '') => {
  if (match.description) return match.description;
  const number = match.name?.split(',')?.[1]?.trim() || match.name || 'ODI';
  const date = formatDate(match.dateTimeGMT || match.date);
  return [number, match.venue, date, seriesName.replace(' ODI Series', '')].filter(Boolean).join(', ');
};

const seriesSummary = (matches = [], info = {}) => {
  const total = matches.length || Number(info.matches || info.totalMatches || 0);
  const results = matches.filter(isResult).length;
  const fixtures = matches.filter(isUpcoming).length;
  const format = info.matchType || info.format || '';
  const parts = [];
  if (total) parts.push(`${total} match${total === 1 ? '' : 'es'}`);
  if (format) parts.push(format);
  if (results) parts.push(`${results} result${results === 1 ? '' : 's'}`);
  if (fixtures) parts.push(`${fixtures} fixture${fixtures === 1 ? '' : 's'}`);
  if (info.dates) parts.push(info.dates);
  return parts.length ? parts.join(' - ') : 'Series details from CricAll live data provider';
};

const providerMessage = (status) => {
  const rawMessage = status?.lastError || status?.rapid?.lastError || status?.free?.lastError || '';
  const message = String(rawMessage);
  if (!message) return '';
  if (/quota|too many requests/i.test(message)) {
    return 'Live data limit reached for the current provider plan. Upgrade the plan or wait for quota reset to restore real-time series data.';
  }
  if (/not subscribed/i.test(message)) {
    return 'Live data provider is configured, but this account is not subscribed to the required cricket API.';
  }
  if (/payment required/i.test(message)) {
    return 'Live data provider requires an active paid plan for this endpoint.';
  }
  if (/endpoint .*does not exist|not found/i.test(message)) {
    return 'The current live provider does not expose this series endpoint.';
  }
  return message;
};

function FlagBox({ code }) {
  const isPak = String(code).toUpperCase().includes('PAK');
  return (
    <span className={`inline-flex h-5 w-7 items-center justify-center rounded-sm text-sm font-bold text-foreground ${isPak ? 'bg-success' : 'bg-link'}`}>
      {String(code).slice(0, 3).toUpperCase()}
    </span>
  );
}

function Panel({ title, action, children }) {
  return (
    <section className="rounded-lg border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <h2 className="text-sm font-bold text-foreground">{title}</h2>
        {action && <span className="text-sm font-bold text-link">{action}</span>}
      </div>
      {children}
    </section>
  );
}

function ResultCard({ match, seriesName }) {
  return (
    <Link to={`/international/match/${getMatchId(match)}`} className="block border-b border-border px-4 py-4 last:border-0 hover:bg-background">
      <p className="text-sm font-bold text-muted-foreground">Result</p>
      <p className="mt-1 line-clamp-2 text-sm font-semibold text-muted-foreground">{matchDescription(match, seriesName)}</p>
      <div className="mt-4 space-y-3">
        {asArray(match.score).map((score, index) => {
          const code = teamCode(score, match, index);
          return (
            <div key={`${code}-${index}`} className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2">
                <FlagBox code={code} />
                <span className="text-sm font-bold text-foreground">{String(code).toUpperCase()}</span>
              </div>
              <span className="text-right text-base font-bold text-foreground">{scoreLine(score)}</span>
            </div>
          );
        })}
      </div>
      <p className="mt-4 text-sm font-bold text-foreground">{match.status}</p>
    </Link>
  );
}

function FixtureCard({ match, seriesName }) {
  const teams = asArray(match.teamInfo).length ? match.teamInfo : asArray(match.teams).map(team => ({ shortname: team, name: team }));
  return (
    <Link to={`/international/match/${getMatchId(match)}`} className="block border-b border-border px-4 py-4 last:border-0 hover:bg-background">
      <p className="text-sm font-bold text-foreground">{match.startLabel || formatDate(match.dateTimeGMT || match.date, { hour: undefined })}</p>
      <p className="mt-1 line-clamp-2 text-sm font-semibold text-muted-foreground">{matchDescription(match, seriesName)}</p>
      <div className="mt-4 space-y-3">
        {teams.map((team, index) => {
          const code = team.shortname || team.name || team;
          return (
            <div key={`${code}-${index}`} className="flex items-center gap-2">
              <FlagBox code={code} />
              <span className="text-sm font-bold text-foreground">{String(code).slice(0, 3).toUpperCase()}</span>
            </div>
          );
        })}
      </div>
      <p className="mt-4 text-sm font-bold text-foreground">Match yet to begin</p>
    </Link>
  );
}

function EmptyPanelMessage({ children }) {
  return <div className="px-4 py-8 text-sm font-bold text-muted-foreground">{children}</div>;
}

function StatsPanel({ seriesName }) {
  return (
    <Panel title="Stats & Records" action="See All">
      <div className="px-4 py-4">
        <p className="text-sm font-bold capitalize leading-5 text-foreground">{seriesName || 'Series records'}</p>
        <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
          {statsLinks.map(item => (
            <button key={item} className="text-left text-sm font-bold text-foreground hover:text-link">
              <span className="mr-2 text-link">&gt;</span>{item}
            </button>
          ))}
        </div>
      </div>
    </Panel>
  );
}

function LeaderPanel({ title, rows }) {
  return (
    <Panel title={title} action="View full list">
      <div className="divide-y divide-border">
        {rows.length ? rows.map((row, index) => (
          <div key={`${row.name}-${index}`} className="flex items-center gap-3 px-4 py-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-background text-sm font-bold text-muted-foreground">
              {row.name.split(' ').map(part => part[0]).join('').slice(0, 2)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-foreground">{row.name} <span className="text-sm font-semibold text-muted-foreground">{row.team}</span></p>
              <p className="mt-1 text-sm font-semibold text-muted-foreground">{row.detail}</p>
            </div>
            <span className="text-2xl font-bold text-foreground">{row.value || row.rating}</span>
          </div>
        )) : <EmptyPanelMessage>No leaderboard data available from the live provider yet.</EmptyPanelMessage>}
      </div>
    </Panel>
  );
}

function FanRatingsPanel() {
  return (
    <Panel title="Tournament Fan Ratings">
      <div className="divide-y divide-border">
        <EmptyPanelMessage>Fan ratings will appear after users rate this series.</EmptyPanelMessage>
      </div>
    </Panel>
  );
}

function HeroVideo({ highlights }) {
  const first = highlights[0];
  if (!first) {
    return (
      <Panel title="Videos">
        <EmptyPanelMessage>No videos available from the live provider yet.</EmptyPanelMessage>
      </Panel>
    );
  }
  const href = first.watchUrl || first.embedUrl || '#';
  return (
    <a href={href} target="_blank" rel="noreferrer" className="group block overflow-hidden rounded-xl border border-border bg-card text-card-foreground">
      <div className="relative min-h-[260px] bg-muted p-6">
        {first.thumbnail ? <img src={first.thumbnail} alt={first.title} className="absolute inset-0 h-full w-full object-cover" /> : null}
        <div className="absolute bottom-5 left-5 flex h-16 w-16 items-center justify-center rounded-full bg-link text-sm font-bold text-link-foreground">Play</div>
      </div>
      <div className="p-5">
        <h2 className="text-2xl font-bold leading-tight">{first.title || 'Series video'}</h2>
        <p className="mt-2 text-sm font-semibold text-muted-foreground">{first.description || first.channelName || 'CricAll video'}</p>
      </div>
    </a>
  );
}

function StoryList({ highlights }) {
  const searchLinks = highlights.filter(item => item.watchUrl || item.isSearchLink);
  return (
    <div className="space-y-4">
      {searchLinks.length ? searchLinks.map(item => (
        <a key={item.watchUrl} href={item.watchUrl} target="_blank" rel="noreferrer" className="flex gap-4 rounded-lg border border-border bg-card p-4 hover:bg-background">
          <div className="flex h-24 w-36 flex-shrink-0 items-center justify-center rounded bg-link px-3 text-center text-sm font-bold text-link-foreground">Highlights</div>
          <div>
            <h3 className="line-clamp-2 text-base font-bold text-foreground">{item.title}</h3>
            <p className="mt-2 text-sm font-semibold text-muted-foreground">{formatDate(item.matchDate || item.publishedAt)} - Open video</p>
          </div>
        </a>
      )) : (
        <Panel title="News and video links">
          <EmptyPanelMessage>No related stories or video links available from the live provider yet.</EmptyPanelMessage>
        </Panel>
      )}
    </div>
  );
}

export default function InternationalSeriesDetail() {
  const { seriesId } = useParams();
  const [seriesInfo, setSeriesInfo] = useState(null);
  const [points, setPoints] = useState([]);
  const [squad, setSquad] = useState([]);
  const [highlights, setHighlights] = useState([]);
  const [providerStatus, setProviderStatus] = useState(null);
  // The series the last answer is for; while that is not this series, it is loading.
  const [loadedFor, setLoadedFor] = useState(null);
  const loading = loadedFor !== seriesId;
  const [activeSection, setActiveSection] = useState('Home');

  const info = useMemo(() => getSeriesInfo(seriesInfo || {}), [seriesInfo]);
  const matches = useMemo(() => getSeriesMatches(seriesInfo || {}), [seriesInfo]);
  const results = useMemo(() => matches.filter(isResult), [matches]);
  const fixtures = useMemo(() => matches.filter(isUpcoming), [matches]);
  const navItems = ['Home', 'Fixtures and Results', 'Videos', 'Stats', 'Squads', 'Teams', 'Photos', 'Fan Ratings'];
  const liveProviderMessage = providerMessage(providerStatus);

  useEffect(() => {
    let cancelled = false;
    loadSeriesDetail(seriesId).then((result) => {
      if (cancelled) return;
      if (result) {
        setSeriesInfo(result.seriesInfo);
        setProviderStatus(result.providerStatus);
        setPoints(result.points);
        setSquad(result.squad);
        setHighlights(result.highlights);
      }
      setLoadedFor(seriesId);
    });
    return () => {
      cancelled = true;
    };
  }, [seriesId]);

  const renderFixturesAndResults = () => (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <Panel title="Fixtures" action="View All Fixtures">
        <div className="divide-y divide-border">
          {fixtures.length ? fixtures.map(match => <FixtureCard key={getMatchId(match)} match={match} seriesName={info.name} />) : (
            <div className="px-4 py-8 text-sm font-bold text-muted-foreground">No upcoming fixtures.</div>
          )}
        </div>
      </Panel>
      <Panel title="Results" action="View All Results">
        <div className="divide-y divide-border">
          {results.length ? results.map(match => <ResultCard key={getMatchId(match)} match={match} seriesName={info.name} />) : (
            <div className="px-4 py-8 text-sm font-bold text-muted-foreground">No results yet.</div>
          )}
        </div>
      </Panel>
    </div>
  );

  const renderVideos = () => (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.2fr_0.8fr]">
      <HeroVideo highlights={highlights} />
      <StoryList highlights={highlights} />
    </div>
  );

  const renderStats = () => (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
      <StatsPanel seriesName={info.name} />
      <LeaderPanel title="Top Wicket Takers" rows={[]} />
      <LeaderPanel title="Top Run Scorers" rows={[]} />
    </div>
  );

  const renderSquads = () => (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
      {squad.length ? squad.map(team => (
        <Panel key={team.teamName || team.name} title={team.teamName || team.name || 'Squad'}>
          <div className="grid grid-cols-1 gap-2 px-4 py-4 sm:grid-cols-2">
            {asArray(team.players || team.squad).map(player => (
              <div key={player.name || player} className="rounded bg-background px-3 py-2 text-sm font-bold text-foreground">
                {player.name || player}
                {player.role && <span className="ml-2 text-sm font-semibold text-muted-foreground">{player.role}</span>}
              </div>
            ))}
          </div>
        </Panel>
      )) : (
        <Panel title="Squads">
          <EmptyPanelMessage>No squad data available from the live provider yet.</EmptyPanelMessage>
        </Panel>
      )}
    </div>
  );

  const renderTeams = () => (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
      {squad.length ? squad.map(team => (
        <Panel key={team.teamName || team.name} title={team.teamName || team.name || 'Team'}>
          <div className="px-4 py-5">
            <div className="flex items-center gap-3">
              <FlagBox code={team.teamName || team.name} />
              <div>
                <h2 className="text-xl font-bold text-foreground">{team.teamName || team.name}</h2>
                <p className="text-sm font-semibold text-muted-foreground">{asArray(team.players || team.squad).length} players in squad</p>
              </div>
            </div>
          </div>
        </Panel>
      )) : (
        <Panel title="Teams">
          <EmptyPanelMessage>No team data available from the live provider yet.</EmptyPanelMessage>
        </Panel>
      )}
    </div>
  );

  const renderPhotos = () => (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
      <Panel title="Photos">
        <EmptyPanelMessage>No photos available from the live provider yet.</EmptyPanelMessage>
      </Panel>
    </div>
  );

  const renderFanRatings = () => (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_0.9fr]">
      <FanRatingsPanel />
      <Panel title="Rate the series">
        <div className="px-4 py-8">
          <p className="text-sm font-semibold text-muted-foreground">Fan rating controls can be connected to user accounts later.</p>
        </div>
      </Panel>
    </div>
  );

  const renderActiveSection = () => {
    if (activeSection === 'Fixtures and Results') return renderFixturesAndResults();
    if (activeSection === 'Videos') return renderVideos();
    if (activeSection === 'Stats') return renderStats();
    if (activeSection === 'Squads') return renderSquads();
    if (activeSection === 'Teams') return renderTeams();
    if (activeSection === 'Photos') return renderPhotos();
    if (activeSection === 'Fan Ratings') return renderFanRatings();
    return null;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="flex min-h-[70vh] items-center justify-center">
          <div className="text-center">
            <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-link border-t-transparent" />
            <p className="mt-4 text-sm font-bold text-muted-foreground">Loading series...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!seriesInfo) {
    const title = liveProviderMessage ? 'Live data unavailable' : 'Series not found';
    const body = liveProviderMessage || 'CricAll could not find this series from the current live data source.';
    return (
      <div className="min-h-screen bg-background">
        <div className="flex min-h-[70vh] items-center justify-center">
          <div className="mx-auto max-w-lg px-4 text-center">
            <p className="text-lg font-bold text-foreground">{title}</p>
            <p className="mt-2 text-sm font-semibold leading-6 text-muted-foreground">{body}</p>
            <Link to="/international" className="mt-4 inline-block rounded-md bg-link px-4 py-2 text-sm font-bold text-link-foreground">Back to International</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">

      <div className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-7xl gap-6 overflow-x-auto px-4 py-3">
          {navItems.map(item => (
            <button
              key={item}
              onClick={() => setActiveSection(item)}
              className={`whitespace-nowrap text-sm font-bold ${activeSection === item ? 'text-link' : 'text-muted-foreground hover:text-foreground'}`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      <main className="mx-auto max-w-7xl px-4 py-6">
        <div className="mb-5 text-sm font-semibold text-muted-foreground">
          <Link to="/international" className="hover:text-link">International</Link>
          <span className="px-2">&gt;</span>
          <span>{info.name || 'Series detail'}</span>
        </div>

        <div className="mb-6 rounded-lg border border-border bg-card px-4 py-3">
          <p className="text-sm font-bold text-muted-foreground">Series Status</p>
          <h1 className="mt-1 text-lg font-bold text-foreground">{info.name?.replace(' ODI Series', '') || 'Series detail'}</h1>
          <p className="mt-1 text-sm font-semibold text-muted-foreground">{seriesSummary(matches, info)}</p>
        </div>

        {(liveProviderMessage || !matches.length) && (
          <div className="mb-6 rounded-lg border border-warning/40 bg-warning-soft px-4 py-3">
            <p className="text-sm font-bold text-warning">Live Data Notice</p>
            <p className="mt-1 text-sm font-bold leading-6 text-warning">
              {liveProviderMessage || 'Series metadata loaded, but the current live provider did not return fixtures or results for this series.'}
            </p>
          </div>
        )}

        {activeSection !== 'Home' ? renderActiveSection() : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[290px_1fr_320px]">
          <aside className="space-y-5">
            <Panel title="Fixtures">
              <div className="divide-y divide-border">
                {fixtures.length ? fixtures.map(match => <FixtureCard key={getMatchId(match)} match={match} seriesName={info.name} />) : (
                  <EmptyPanelMessage>No fixtures available from the live provider yet.</EmptyPanelMessage>
                )}
              </div>
              <div className="px-4 py-3 text-center text-sm font-bold text-link">View All Fixtures</div>
            </Panel>

            <Panel title="Results">
              <div className="divide-y divide-border">
                {results.length ? results.map(match => <ResultCard key={getMatchId(match)} match={match} seriesName={info.name} />) : (
                  <EmptyPanelMessage>No results available from the live provider yet.</EmptyPanelMessage>
                )}
              </div>
              <div className="px-4 py-3 text-center text-sm font-bold text-link">View All Results</div>
            </Panel>

            <StatsPanel seriesName={info.name} />
          </aside>

          <section className="space-y-4">
            <HeroVideo highlights={highlights} />
            <StoryList highlights={highlights} />
          </section>

          <aside className="space-y-5">
            <FanRatingsPanel />
            <LeaderPanel title="Top Wicket Takers" rows={[]} />
            <LeaderPanel title="Top Run Scorers" rows={[]} />

            <Panel title="Series Squads">
              <div className="space-y-4 px-4 py-4">
                {squad.length ? squad.map(team => (
                  <div key={team.teamName || team.name}>
                    <p className="mb-2 text-sm font-bold capitalize text-muted-foreground">{team.teamName || team.name}</p>
                    <div className="flex flex-wrap gap-2">
                      {asArray(team.players || team.squad).slice(0, 8).map(player => (
                        <span key={player.name || player} className="rounded bg-background px-2 py-1 text-sm font-bold text-foreground">{player.name || player}</span>
                      ))}
                    </div>
                  </div>
                )) : <EmptyPanelMessage>No squad data available from the live provider yet.</EmptyPanelMessage>}
              </div>
            </Panel>

            {points.length > 0 && (
              <Panel title="Series Table">
                <div className="divide-y divide-border">
                  {points.map(row => (
                    <div key={row.teamName || row.team} className="flex justify-between px-4 py-3 text-sm">
                      <span className="font-bold">{row.teamName || row.team}</span>
                      <span className="font-bold text-muted-foreground">{row.wins || row.won || 0}-{row.losses || row.lost || 0}</span>
                    </div>
                  ))}
                </div>
              </Panel>
            )}
          </aside>
        </div>
        )}
      </main>
    </div>
  );
}
