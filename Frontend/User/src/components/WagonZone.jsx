import { useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';

const ZONES = [
  { id: 'third-man', label: 'Third Man', angle: 60, color: '#2a78d6' },
  { id: 'point', label: 'Point', angle: 45, color: '#2a78d6' },
  { id: 'cover', label: 'Cover', angle: 30, color: '#2a78d6' },
  { id: 'long-off', label: 'Long Off', angle: 15, color: '#2a78d6' },
  { id: 'straight', label: 'Straight', angle: 0, color: '#eda100' },
  { id: 'long-on', label: 'Long On', angle: -15, color: '#eb6834' },
  { id: 'mid-wicket', label: 'Mid Wkt', angle: -25, color: '#eb6834' },
  { id: 'square-leg', label: 'Sq Leg', angle: -35, color: '#eb6834' },
  { id: 'fine-leg', label: 'Fine Leg', angle: -50, color: '#eb6834' },
];

export default function WagonZone({ matchId, innings = 0 }) {
  // The last answer and the innings it is for; while that differs from the
  // innings asked for, the zones are loading. A late answer for an innings the
  // viewer has left is dropped.
  const [loaded, setLoaded] = useState({ key: null, data: null });
  const [filter, setFilter] = useState('all');
  const key = matchId ? `${matchId}/${innings + 1}` : null;
  const loading = key !== null && loaded.key !== key;
  const data = loaded.data;

  useEffect(() => {
    if (!matchId) return undefined;
    const requestKey = `${matchId}/${innings + 1}`;
    let cancelled = false;
    api.get(`/matches/${matchId}/wagon-wheel/${innings + 1}`)
      .then(res => {
        if (!cancelled) setLoaded({ key: requestKey, data: res.data });
      })
      .catch(() => {
        if (!cancelled) setLoaded({ key: requestKey, data: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [matchId, innings]);

  const zoneStats = useMemo(() => {
    if (!data || !Array.isArray(data)) return ZONES.map(z => ({ ...z, runs: 0, balls: 0, boundaries: 0 }));
    
    const stats = {};
    ZONES.forEach(z => { stats[z.id] = { runs: 0, balls: 0, boundaries: 0 }; });

    data.forEach(shot => {
      const dir = shot.direction ?? 0;
      const runs = shot.runs ?? 0;
      const zone = ZONES.reduce((closest, z) => {
        const dist = Math.abs(dir - z.angle);
        return dist < (closest?.dist ?? Infinity) ? { zone: z, dist } : closest;
      }, null)?.zone;

      if (zone) {
        const s = stats[zone.id];
        if (filter === 'boundaries' && runs < 4) return;
        s.runs += runs;
        s.balls += 1;
        if (runs >= 4) s.boundaries += 1;
      }
    });

    return ZONES.map(z => ({ ...z, ...stats[z.id] }));
  }, [data, filter]);

  if (loading) return <div className="text-center text-muted-foreground text-sm py-8">Loading zone data...</div>;

  const maxRuns = Math.max(...zoneStats.map(z => z.runs), 1);

  return (
    <div className="bg-card rounded-lg p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-foreground">Shot Zones</h3>
        <select
          aria-label="Shot zones filter"
          value={filter}
          onChange={e => setFilter(e.target.value)}
          className="bg-muted text-muted-foreground text-sm rounded px-2 py-1 border border-border"
        >
          <option value="all">All Runs</option>
          <option value="boundaries">Boundaries Only</option>
        </select>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {zoneStats.map(zone => {
          const pct = maxRuns > 0 ? (zone.runs / maxRuns) * 100 : 0;
          const intensity = pct / 100;
          return (
            <div
              key={zone.id}
              className="rounded-lg p-2.5 text-center transition-all hover:scale-105 cursor-default"
              style={{
                backgroundColor: `rgba(${parseInt(zone.color.slice(1,3), 16)}, ${parseInt(zone.color.slice(3,5), 16)}, ${parseInt(zone.color.slice(5,7), 16)}, ${0.15 + intensity * 0.6})`,
                borderLeft: `3px solid ${zone.color}`,
              }}
            >
              <div className="text-sm text-muted-foreground capitalize">{zone.label}</div>
              <div className="text-lg font-bold text-foreground">{zone.runs}</div>
              <div className="flex justify-center gap-2 text-sm text-muted-foreground">
                <span>{zone.balls} balls</span>
                <span>{zone.boundaries} 4s</span>
              </div>
              {zone.balls > 0 && (
                <div className="text-sm text-muted-foreground mt-0.5">
                  SR: {((zone.runs / zone.balls) * 100).toFixed(1)}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
