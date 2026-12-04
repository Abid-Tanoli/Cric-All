import React, { useEffect, useState } from "react";
import { api } from "../services/api";
import Scoreboard from "./Scoreboard";
import Commentary from "./Commentary";

export default function MatchView({ matchId }) {
  const [match, setMatch] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!matchId) return;

    const fetchMatch = async () => {
      setLoading(true);
      try {
        const res = await api.get(`/matches/${matchId}`);
        setMatch(res.data);
      } catch (err) {
        setError("Failed to load match");
      } finally {
        setLoading(false);
      }
    };

    fetchMatch();
  }, [matchId]);

  if (loading) return <p className="text-muted-foreground">Loading match details...</p>;
  if (error) return <p className="text-destructive">{error}</p>;
  if (!match) return <p className="text-muted-foreground">Match not found</p>;

  return (
    <div className="space-y-6">
      <div className="bg-white p-4 rounded-xl shadow border border-border">
        <h2 className="text-2xl font-bold mb-2">{match.name}</h2>
        <p className="text-muted-foreground">Date: {match.date || "TBA"}</p>
        <p className="text-muted-foreground">Venue: {match.venue || "TBA"}</p>
        <p className="text-muted-foreground">Status: {match.status || "TBA"}</p>
      </div>

      <Scoreboard matchId={matchId} />
      <Commentary matchId={matchId} />
    </div>
  );
}
