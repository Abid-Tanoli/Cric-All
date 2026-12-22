import React, { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { api } from "../services/api";
import { EmptyState, PageHeader } from "@shared/ui/patterns";

const statCategories = [
  {
    key: "batting",
    label: "Batting",
    stats: [
      { key: "matches", label: "Matches" },
      { key: "innings", label: "Innings" },
      { key: "notOuts", label: "Not Outs" },
      { key: "runs", label: "Runs", highlight: true },
      { key: "highScore", label: "High Score" },
      { key: "average", label: "Average", compute: (s) => { const no = s.notOuts || 0; const inns = s.innings || 0; return inns > no ? ((s.runs || 0) / (inns - no)).toFixed(2) : s.runs > 0 ? (s.runs || 0).toFixed(2) : "0.00"; } },
      { key: "strikeRate", label: "Strike Rate" },
      { key: "hundreds", label: "100s" },
      { key: "fifties", label: "50s" },
      { key: "fours", label: "4s" },
      { key: "sixes", label: "6s" },
    ],
  },
  {
    key: "bowling",
    label: "Bowling",
    stats: [
      { key: "bowlingInnings", label: "Innings", fallback: "innings" },
      { key: "balls", label: "Balls" },
      { key: "runsConceded", label: "Runs" },
      { key: "wickets", label: "Wickets", highlight: true },
      { key: "bestBowling", label: "BBI" },
      { key: "economy", label: "Economy" },
      { key: "bowlAvg", label: "Average", compute: (s) => s.wickets > 0 ? ((s.runsConceded || 0) / s.wickets).toFixed(2) : "0.00" },
      { key: "fourWickets", label: "4w" },
      { key: "fiveWickets", label: "5w" },
    ],
  },
  {
    key: "fielding",
    label: "Fielding",
    stats: [
      { key: "catches", label: "Catches" },
      { key: "stumpings", label: "Stumpings" },
      { key: "runOuts", label: "Run Outs" },
    ],
  },
];

const PlayerComparison = () => {
  const [player1, setPlayer1] = useState(null);
  const [player2, setPlayer2] = useState(null);
  const [search1, setSearch1] = useState("");
  const [search2, setSearch2] = useState("");
  const [results1, setResults1] = useState([]);
  const [results2, setResults2] = useState([]);
  const params = useParams();
  const [searchParams] = useSearchParams();
  const firstId = params.player1Id || searchParams.get("p1");
  const secondId = params.player2Id || searchParams.get("p2");

  // A link may name the players (/compare?p1=, or /compare/:id/:id): the
  // player page's Compare button does.
  useEffect(() => {
    let open = true;
    const load = async (id, setPlayer, setSearch) => {
      try {
        const res = await api.get(`/players/${id}`);
        if (!open || !res.data?._id) return;
        setPlayer(res.data);
        setSearch(res.data.name);
      } catch {
        // An old link: the search box stays empty.
      }
    };
    if (firstId) load(firstId, setPlayer1, setSearch1);
    if (secondId) load(secondId, setPlayer2, setSearch2);
    return () => {
      open = false;
    };
  }, [firstId, secondId]);

  const handleSearch = async (query, setResults) => {
    if (query.length < 2) { setResults([]); return; }
    try {
      const res = await api.get(`/players?search=${encodeURIComponent(query)}&limit=8`);
      setResults(res.data.players || []);
    } catch {
      setResults([]);
    }
  };

  const selectPlayer = (player, setter, setSearch, setResults) => {
    setter(player);
    setSearch(player.name);
    setResults([]);
  };

  const getStats = (p) => p?.stats || {};

  const statRow = (stat, p1Stats, p2Stats) => {
    const val1 = stat.compute ? stat.compute(p1Stats) : (p1Stats[stat.key] ?? p1Stats[stat.fallback] ?? 0);
    const val2 = stat.compute ? stat.compute(p2Stats) : (p2Stats[stat.key] ?? p2Stats[stat.fallback] ?? 0);

    const num1 = parseFloat(val1);
    const num2 = parseFloat(val2);

    let better = "none";
    if (!isNaN(num1) && !isNaN(num2)) {
      if (stat.key === "economy" || stat.key === "bowlAvg") {
        better = num1 < num2 ? "p1" : num2 < num1 ? "p2" : "none";
      } else {
        better = num1 > num2 ? "p1" : num2 > num1 ? "p2" : "none";
      }
    }

    return (
      <tr key={stat.key} className="border-b border-border/50 hover:bg-background/50">
        <td className="py-2.5 px-4 text-sm font-bold text-muted-foreground capitalize">{stat.label}</td>
        <td className={`py-2.5 px-3 text-center font-bold ${better === "p1" ? "text-success" : "text-foreground"}`}>{val1}</td>
        <td className={`py-2.5 px-3 text-center font-bold ${better === "p2" ? "text-success" : "text-foreground"}`}>{val2}</td>
      </tr>
    );
  };

  return (
    <div className="page-container pb-8">
      <PageHeader title="Compare players" description="Two players side by side: batting, bowling and fielding." />

      {/* Player Selection */}
      <div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
          {/* Player 1 */}
          <div className="bg-card rounded-xl border border-border p-6">
            <h3 className="text-sm font-bold text-muted-foreground mb-4">Player 1</h3>
            <input
              type="text"
              placeholder="Search player..."
              value={search1}
              onChange={(e) => { setSearch1(e.target.value); handleSearch(e.target.value, setResults1); }}
              className="w-full bg-background border border-border rounded-lg px-4 py-2.5 text-sm font-bold text-foreground placeholder-muted-foreground/50 focus:outline-none focus:border-link mb-2"
            />
            {results1.length > 0 && (
              <div className="bg-card border border-border rounded-lg overflow-hidden">
                {results1.map((p) => (
                  <button
                    key={p._id}
                    onClick={() => selectPlayer(p, setPlayer1, setSearch1, setResults1)}
                    className="w-full text-left px-4 py-2.5 hover:bg-background text-sm font-bold text-foreground border-b border-border/50 last:border-b-0 transition-colors"
                  >
                    {p.name}
                    {p.team?.name && <span className="text-muted-foreground font-normal ml-2">({p.team.name})</span>}
                  </button>
                ))}
              </div>
            )}
            {player1 && (
              <div className="mt-4 bg-background rounded-lg p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-link rounded-full flex items-center justify-center text-link-foreground font-bold text-sm">
                    {player1.name?.charAt(0)}
                  </div>
                  <div>
                    <p className="font-bold text-foreground">{player1.name}</p>
                    <p className="text-sm font-bold text-muted-foreground capitalize">{player1.playingRole || player1.role || "Player"}</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Player 2 */}
          <div className="bg-card rounded-xl border border-border p-6">
            <h3 className="text-sm font-bold text-muted-foreground mb-4">Player 2</h3>
            <input
              type="text"
              placeholder="Search player..."
              value={search2}
              onChange={(e) => { setSearch2(e.target.value); handleSearch(e.target.value, setResults2); }}
              className="w-full bg-background border border-border rounded-lg px-4 py-2.5 text-sm font-bold text-foreground placeholder-muted-foreground/50 focus:outline-none focus:border-link mb-2"
            />
            {results2.length > 0 && (
              <div className="bg-card border border-border rounded-lg overflow-hidden">
                {results2.map((p) => (
                  <button
                    key={p._id}
                    onClick={() => selectPlayer(p, setPlayer2, setSearch2, setResults2)}
                    className="w-full text-left px-4 py-2.5 hover:bg-background text-sm font-bold text-foreground border-b border-border/50 last:border-b-0 transition-colors"
                  >
                    {p.name}
                    {p.team?.name && <span className="text-muted-foreground font-normal ml-2">({p.team.name})</span>}
                  </button>
                ))}
              </div>
            )}
            {player2 && (
              <div className="mt-4 bg-background rounded-lg p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-link rounded-full flex items-center justify-center text-link-foreground font-bold text-sm">
                    {player2.name?.charAt(0)}
                  </div>
                  <div>
                    <p className="font-bold text-foreground">{player2.name}</p>
                    <p className="text-sm font-bold text-muted-foreground capitalize">{player2.playingRole || player2.role || "Player"}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Comparison Table */}
        {player1 && player2 && (
          <div className="space-y-8">
            {statCategories.map((category) => {
              const p1Stats = getStats(player1);
              const p2Stats = getStats(player2);
              const hasAny = category.stats.some((s) => {
                const v1 = s.compute ? s.compute(p1Stats) : (p1Stats[s.key] ?? p1Stats[s.fallback] ?? 0);
                const v2 = s.compute ? s.compute(p2Stats) : (p2Stats[s.key] ?? p2Stats[s.fallback] ?? 0);
                return (v1 !== 0 && v1 !== "0.00" && v1 !== "0") || (v2 !== 0 && v2 !== "0.00" && v2 !== "0");
              });
              if (!hasAny) return null;

              return (
                <div key={category.key} className="bg-card rounded-xl border border-border overflow-hidden">
                  <div className="border-b border-border px-4 py-3">
                    <h2 className="font-display text-title-card font-semibold text-foreground">{category.label}</h2>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-sm font-bold capitalize text-muted-foreground bg-background">
                          <th className="py-3 px-4 text-left">Stat</th>
                          <th className="py-3 px-3 text-center">{player1.name}</th>
                          <th className="py-3 px-3 text-center">{player2.name}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/50">
                        {category.stats.map((stat) => statRow(stat, p1Stats, p2Stats))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* No Selection State */}
        {(!player1 || !player2) && (
          <EmptyState
            icon="users"
            title={!player1 && !player2 ? "Pick two players above" : "Pick one more player"}
            description="Their stats show here next to each other."
          />
        )}
      </div>
    </div>
  );
};

export default PlayerComparison;
