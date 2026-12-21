import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../services/api";
import { initSocket } from "../../services/socket";
import { isMissing, loadSeriesOrEvent } from "./seriesOrEvent";

// ---------------------------------------------------------------------------
// useTournamentHub
// ---------------------------------------------------------------------------
//
// Loads everything the public tournament hub needs. The route is
// `/series/:seriesId`, and the id or slug can name a tournament, an Event or an
// older Series. This hook resolves the entity first:
//
//   1. an ObjectId is looked up directly at `GET /tournaments/:id`;
//   2. anything else is treated as a slug and resolved through
//      `GET /tournaments/:slug/content`, which echoes the real id;
//   3. when there is no such tournament, `GET /series/:id` answers for an Event
//      or a Series (seriesOrEvent.js), shown in the same page and tabs;
//   4. some old links carry a match id: status "match", and the page redirects.
//
// Statuses: loading, ready, match, notFound (no such record) and error (the
// server could not be reached, so the page offers a retry).

const OBJECT_ID = /^[a-f0-9]{24}$/i;
export const isObjectId = (value) => OBJECT_ID.test(String(value || ""));

/** Shape returned while loading, when nothing matches, or on a hard failure. */
const baseState = {
  status: "loading",
  error: null,
  id: null,
  tournament: null,
  content: null,
  visibility: {},
  counts: { matches: 0, photos: 0, videos: 0, articles: 0 },
  matches: [],
  standings: [],
  bracket: null,
  stats: { empty: true },
  squads: [],
  teams: [],
  sponsors: [],
};

export default function useTournamentHub(seriesId) {
  const [state, setState] = useState(baseState);
  const requestId = useRef(0);
  // The link already known to be an Event or a Series: a live refresh then goes
  // straight to it instead of asking for a tournament first on every ball.
  const seriesOrEventId = useRef(null);

  const load = useCallback(async () => {
    if (!seriesId || seriesId === "undefined" || seriesId === "null") {
      setState({ ...baseState, status: "notFound" });
      return;
    }

    const ticket = ++requestId.current;
    const stillCurrent = () => ticket === requestId.current;

    const get = (url) => api.get(url, { timeout: 10000 }).then((r) => r.data);

    // Not a tournament: an Event, a Series, or an old link that holds a match id.
    const loadOther = async () => {
      try {
        const loaded = await loadSeriesOrEvent(get, seriesId);
        seriesOrEventId.current = seriesId;
        if (stillCurrent()) setState({ ...baseState, ...loaded, status: "ready", loadedFor: seriesId });
        return;
      } catch (error) {
        if (!isMissing(error)) throw error;
      }
      let match = null;
      if (isObjectId(seriesId)) {
        match = await get(`/matches/${seriesId}`).catch((error) => {
          if (isMissing(error)) return null;
          throw error;
        });
      }
      if (stillCurrent()) setState({ ...baseState, status: match?._id ? "match" : "notFound", id: match?._id || null });
    };

    try {
      if (seriesOrEventId.current === seriesId) {
        await loadOther();
        return;
      }

      // ---- Resolve the id (id or slug) --------------------------------
      let id = isObjectId(seriesId) ? seriesId : null;
      let content = null;

      if (!id) {
        try {
          content = await get(`/tournaments/${seriesId}/content`);
          id = content?.tournamentId || null;
        } catch (error) {
          if (!isMissing(error)) throw error;
        }
      }
      if (!id) {
        await loadOther();
        return;
      }

      // ---- Load the rest in parallel ----------------------------------
      const [docResult, contentResult, standingsResult, statsResult, squadResult, sponsorResult] = await Promise.allSettled([
        get(`/tournaments/${id}`),
        content ? Promise.resolve(content) : get(`/tournaments/${id}/content`),
        get(`/tournaments/${id}/standings`),
        get(`/tournaments/${id}/stats`),
        get(`/tournaments/${id}/squad`),
        get(`/tournaments/${id}/sponsors`),
      ]);

      if (docResult.status === "rejected" && !isMissing(docResult.reason)) throw docResult.reason;
      const tournament = docResult.status === "fulfilled" ? docResult.value : null;
      if (!tournament) {
        await loadOther();
        return;
      }

      const resolvedContent = contentResult.status === "fulfilled" ? contentResult.value : null;
      const standingsPayload = standingsResult.status === "fulfilled" ? standingsResult.value : null;
      const standings = standingsPayload?.rows || [];
      const bracket = standingsPayload?.bracket || null;
      const stats = statsResult.status === "fulfilled" ? statsResult.value : { empty: true };
      const squads = squadResult.status === "fulfilled" ? squadResult.value || [] : [];
      const sponsors = sponsorResult.status === "fulfilled" && Array.isArray(sponsorResult.value)
        ? sponsorResult.value
        : [];

      // Prefer the tournament document's own populated matches: the backend
      // already stripped hidden/test teams out of them. Only when the document
      // carries no matches (older rows that never linked them) do we fall back
      // to the dedicated fixtures endpoint.
      let matches = Array.isArray(tournament.matches) ? tournament.matches.filter(Boolean) : [];
      if (matches.length === 0) {
        try {
          const fixtures = await get(`/tournaments/${id}/fixtures`);
          if (Array.isArray(fixtures)) matches = fixtures;
        } catch {
          // fixtures are optional; an empty tab is a valid state
        }
      }

      if (!stillCurrent()) return;

      setState({
        status: "ready",
        loadedFor: seriesId,
        error: null,
        id,
        tournament,
        content: resolvedContent,
        visibility: resolvedContent?.visibility || {},
        counts: {
          matches: matches.length,
          photos: resolvedContent?.counts?.photos || 0,
          videos: resolvedContent?.counts?.videos || 0,
          articles: resolvedContent?.counts?.articles || 0,
        },
        matches,
        standings,
        bracket,
        stats: stats && typeof stats === "object" ? stats : { empty: true },
        squads: Array.isArray(squads) ? squads : [],
        teams: Array.isArray(tournament.teams) ? tournament.teams : [],
        sponsors,
      });
    } catch (error) {
      if (stillCurrent()) {
        // A refresh that fails during live scoring keeps the page the visitor is reading.
        setState((previous) =>
          previous.status === "ready" && previous.loadedFor === seriesId
            ? previous
            : { ...baseState, status: "error", error: error?.message || "Failed to load tournament" },
        );
      }
    }
  }, [seriesId]);

  useEffect(() => {
    load();
  }, [load]);

  // Live scoring: a ball or a score update invalidates the stats/standings.
  useEffect(() => {
    const socket = initSocket();
    const refresh = () => load();
    socket.on("match:updated", refresh);
    socket.on("match:scoreUpdate", refresh);
    socket.on("match:ballUpdate", refresh);
    socket.on("tournament:pointsTableUpdated", refresh);
    return () => {
      socket.off("match:updated", refresh);
      socket.off("match:scoreUpdate", refresh);
      socket.off("match:ballUpdate", refresh);
      socket.off("tournament:pointsTableUpdated", refresh);
    };
  }, [load]);

  return { ...state, reload: load };
}

export { baseState };
