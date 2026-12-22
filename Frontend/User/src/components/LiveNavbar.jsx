import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api } from '../services/api';
import { useCricketProviderStatus, isProviderConfigured } from '../hooks/useCricketProviderStatus';

const navItems = [
  { key: 'live', label: 'Live Scores', path: '/live', accent: 'bg-destructive' },
  { key: 'international', label: 'International', path: '/international', accent: 'bg-link' },
  { key: 'series', label: 'Series', path: '/series', accent: 'bg-primary' },
  { key: 'teams', label: 'Teams', path: '/teams', accent: 'bg-success' },
  { key: 'news', label: 'News', path: '/news', accent: 'bg-link' },
  { key: 'videos', label: 'Videos', path: '/videos', accent: 'bg-link' },
  { key: 'stats', label: 'Stats', path: '/rankings', accent: 'bg-muted-foreground' },
];

const LiveNavbar = () => {
  const location = useLocation();
  const providerStatus = useCricketProviderStatus();
  const items = isProviderConfigured(providerStatus)
    ? navItems
    : navItems.filter((item) => item.key !== 'international');
  const [trendingSeries, setTrendingSeries] = useState([]);
  const [runningSeries, setRunningSeries] = useState([]);
  const [showSeriesDropdown, setShowSeriesDropdown] = useState(false);

  useEffect(() => {
    const loadNavigationData = async () => {
      try {
        const eventsRes = await api.get('/events', {
          params: { limit: 20 },
          timeout: 6000,
        });
        const events = Array.isArray(eventsRes.data) ? eventsRes.data : [];

        setTrendingSeries(events.filter((event) => event.status === 'live' || event.eventType === 'league').slice(0, 5));
        setRunningSeries(events.filter((event) => event.status === 'live'));
      } catch {
        setTrendingSeries([]);
        setRunningSeries([]);
      }
    };
    loadNavigationData();
  }, []);

  const isActive = (path) => location.pathname === path;

  return (
    <div className="sticky top-0 z-50 border-b border-border bg-card">
      <div className="bg-link text-link-foreground">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3">
          <Link to="/" className="text-2xl font-bold tracking-tight text-white">CricAll</Link>
          <input
            type="text"
            placeholder="Search matches, teams, players..."
            className="hidden w-64 rounded-lg border border-white/20 bg-white/10 px-4 py-2 text-sm text-white placeholder-white/60 outline-none focus:bg-white/20 md:block"
          />
        </div>
      </div>

      <div className="border-b border-border">
        <div className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-4">
          {items.map((item) => (
            <Link
              key={item.key}
              to={item.path}
              className={`relative flex items-center gap-2 whitespace-nowrap px-4 py-3 text-sm font-bold capitalize transition-all ${
                isActive(item.path) ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${item.accent}`} />
              <span>{item.label}</span>
              {isActive(item.path) && <div className="absolute bottom-0 left-0 right-0 h-1 rounded-t bg-link" />}
            </Link>
          ))}

          {trendingSeries.length > 0 && (
            <div
              className="relative"
              onMouseEnter={() => setShowSeriesDropdown(true)}
              onMouseLeave={() => setShowSeriesDropdown(false)}
            >
              <button className="flex items-center gap-2 px-4 py-3 text-sm font-bold capitalize text-muted-foreground hover:text-foreground">
                <span className="h-2 w-2 rounded-full bg-primary" />
                <span>{trendingSeries[0]?.name || 'Trending'}</span>
                <span className="text-sm">v</span>
              </button>

              {showSeriesDropdown && (
                <div className="absolute left-0 top-full z-50 w-64 rounded-lg border border-border bg-card py-2 shadow-xl">
                  {trendingSeries.map((series) => (
                    <Link
                      key={series._id}
                      to={`/series/${series._id}`}
                      className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-background"
                    >
                      {series.logo ? (
                        <img src={series.logo} alt={series.name} className="h-8 w-8 rounded object-cover" />
                      ) : (
                        <div className="flex h-8 w-8 items-center justify-center rounded bg-border text-sm font-bold text-foreground">
                          {series.name?.charAt(0)}
                        </div>
                      )}
                      <div>
                        <p className="text-sm font-bold text-foreground">{series.name}</p>
                        <p className="text-sm capitalize text-muted-foreground">{series.eventType} - {series.status}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {runningSeries.length > 0 && (
        <div className="border-b border-border bg-background">
          <div className="mx-auto flex max-w-7xl items-center gap-4 overflow-x-auto px-4 py-2">
            <span className="whitespace-nowrap text-sm font-bold text-link">Live Series:</span>
            {runningSeries.map((series) => (
              <Link
                key={series._id}
                to={`/series/${series._id}`}
                className="whitespace-nowrap rounded-full border border-border bg-card px-3 py-1 text-sm font-bold text-foreground transition-colors hover:bg-background"
              >
                {series.shortName || series.name}
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default LiveNavbar;
