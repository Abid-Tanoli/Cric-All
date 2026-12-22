import { useState, useEffect } from "react";
import { api } from "../services/api";
import { number, teamName, playerName, getTeamById, formatOvers, ordinal } from "../utils/matchHelpers";

export default function PartnershipsTab({ match, players }) {
  const [partnershipData, setPartnershipData] = useState([]);
  const [loading, setLoading] = useState(true);
  const allInnings = match?.innings || [];
  // Loads once per match, and again when a new innings starts (the older
  // per-innings route needs the count). A live update of the same innings
  // does not reload.
  const inningsCount = allInnings.length;

  useEffect(() => {
    let cancelled = false;
    const perInnings = () =>
      Promise.all(
        Array.from({ length: inningsCount }, (_, idx) =>
          api.get(`/matches/${match._id}/partnerships/${idx + 1}`).then(r => r.data)
        )
      );
    const fetchAll = async () => {
      try {
        const res = await api.get(`/matches/${match._id}/partnerships`);
        const results = Array.isArray(res.data?.innings)
          ? res.data.innings.map((inn) => inn.partnerships || [])
          : await perInnings();
        if (!cancelled) setPartnershipData(results);
      } catch {
        try {
          const results = await perInnings();
          if (!cancelled) setPartnershipData(results);
        } catch (fallbackErr) {
          console.error("Failed to load partnerships:", fallbackErr);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    fetchAll();
    return () => {
      cancelled = true;
    };
  }, [match._id, inningsCount]);

  if (loading) return <div className="text-center text-muted-foreground py-6 sm:py-8 text-sm sm:text-sm">Loading partnerships...</div>;

  const formatPartnerships = (partnerships, innIdx) => {
    if (!partnerships || partnerships.length === 0) {
      return <p className="text-sm sm:text-sm text-muted-foreground py-3 sm:py-4">No partnerships recorded for this innings.</p>;
    }
    const inn = allInnings[innIdx];
    return (
      <div className="space-y-2 sm:space-y-3">
        {partnerships.map((p, i) => {
          const isActive = p.isActive;
          return (
            <div
              key={p._id || i}
              className={`rounded-xl border p-3 sm:p-4 transition-colors ${
                isActive
                  ? 'border-success/40 bg-success/10'
                  : 'border-border bg-card'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5 sm:mb-2 gap-2">
                <span className="text-sm sm:text-sm font-bold capitalize text-muted-foreground">
                  {ordinal(number(p.wicketNumber || p.wicket || i + 1))} Wicket Partnership
                  {(isActive || p.isCurrent) && <span className="ml-1.5 sm:ml-2 text-success text-sm sm:text-sm">(Current)</span>}
                </span>
                {p.runs > 0 && (
                  <span className="text-sm sm:text-sm font-bold text-muted-foreground shrink-0">
                    {((p.runs / (inn?.runs || 1)) * 100).toFixed(1)}% of score
                  </span>
                )}
              </div>
              {inn?.runs > 0 && (
                <div className="w-full bg-background rounded-full h-1.5 mb-2 sm:mb-3">
                  <div
                    className={`h-1.5 rounded-full transition-colors ${
                      p.runs > 50 ? 'bg-success' : p.runs > 30 ? 'bg-link' : 'bg-muted-foreground'
                    }`}
                    style={{ width: `${Math.max(2, (p.runs / inn.runs) * 100)}%` }}
                  />
                </div>
              )}
              <div className="grid grid-cols-2 gap-2 sm:gap-4">
                <div>
                  <div className="flex items-baseline gap-1.5 sm:gap-2">
                    <span className="text-xl sm:text-2xl font-bold text-foreground">{p.runs || 0}</span>
                    <span className="text-sm sm:text-sm text-muted-foreground">runs</span>
                  </div>
                  <div className="flex gap-2 sm:gap-3 text-sm sm:text-sm text-muted-foreground mt-0.5 sm:mt-1">
                    <span>{p.balls || 0} balls</span>
                    <span>SR: {p.balls > 0 ? ((p.runs / p.balls) * 100).toFixed(1) : '0.0'}</span>
                  </div>
                </div>
                <div className="text-right text-sm sm:text-sm">
                  <div className="font-medium text-foreground">{p.batsmen?.[0] || playerName(p.batsman1Id || p.batsman1, players)}</div>
                  <div className="font-medium text-foreground">{p.batsmen?.[1] || playerName(p.batsman2Id || p.batsman2, players)}</div>
                  {p.fours > 0 || p.sixes > 0 ? (
                    <div className="text-sm sm:text-sm text-muted-foreground mt-0.5 sm:mt-1">
                      {p.fours > 0 && <span className="text-link">{p.fours} 4s </span>}
                      {p.sixes > 0 && <span className="text-ball-six-text">{p.sixes} 6s</span>}
                    </div>
                  ) : null}
                </div>
              </div>
              {(p.startOver != null || p.endOver != null) && (
                <div className="mt-1.5 sm:mt-2 text-sm sm:text-sm font-bold text-muted-foreground flex gap-1.5 sm:gap-2">
                  {p.startOver != null && <span>From Over {p.startOver}</span>}
                  {p.endOver != null && <span>To Over {p.endOver}</span>}
                  {p.startOver != null && p.endOver != null && (
                    <span>({(p.endOver - (p.startOver || 0)).toFixed(1)} ov span)</span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      {allInnings.map((inn, idx) => (
        <section key={idx}>
          <div className="flex items-center gap-2 sm:gap-3 mb-3 sm:mb-4">
            <h2 className="text-sm sm:text-sm font-bold text-foreground">
              {teamName(getTeamById(match, inn.team))} Innings
            </h2>
            <span className="text-sm sm:text-sm font-bold text-muted-foreground">
              {inn.runs || 0}/{inn.wickets || 0} ({formatOvers(inn.balls)} ov)
            </span>
          </div>
          {formatPartnerships(partnershipData[idx], idx)}
        </section>
      ))}
    </div>
  );
}
