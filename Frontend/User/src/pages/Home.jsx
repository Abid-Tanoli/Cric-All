import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { fetchMatches } from "../store/slices/matchesSlice";
import { getStoredUser } from "../pages/auth/auth";
import { api } from "../services/api";
import { initSocket } from "../services/socket";
import SimpleHome from "./home/SimpleHome";

const listOf = (data, key) => (Array.isArray(data) ? data : data?.[key] || []);

/** The events for Home, or the tournaments when there are none; [] when neither loads (the section then stays hidden). */
async function getSeries() {
  const tournaments = async () =>
    listOf((await api.get("/tournaments", { params: { limit: 20 }, timeout: 8000 })).data, "tournaments");
  try {
    const events = listOf((await api.get("/events", { params: { limit: 20 }, timeout: 8000 })).data, "events");
    return events.length ? events : await tournaments();
  } catch {
    return tournaments().catch(() => []);
  }
}

/** The home route: loads the matches and tournaments, keeps the scores live, and hands them to SimpleHome. */
export function Home() {
  const dispatch = useDispatch();
  const matches = useSelector((state) => (Array.isArray(state.matches.list) ? state.matches.list : []));
  const matchesStatus = useSelector((state) => state.matches.status);
  const [series, setSeries] = useState([]);
  const [user] = useState(getStoredUser);

  // "idle" is the first render, before the fetch below starts: count it as loading so the
  // page does not flash "No matches yet" and then jump (layout shift, Marhala 7 Lighthouse).
  const loading = matchesStatus === "loading" || matchesStatus === "idle";

  useEffect(() => {
    let cancelled = false;
    dispatch(fetchMatches({ limit: 250 }));
    getSeries().then((list) => {
      if (!cancelled) setSeries(list);
    });
    const socket = initSocket();
    let refreshTimer;
    const scheduleRefresh = () => {
      window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => dispatch(fetchMatches({ limit: 250 })), 500);
    };
    socket.on("match:updated", scheduleRefresh);
    socket.on("match:scoreUpdate", scheduleRefresh);
    socket.on("match:ballUpdate", scheduleRefresh);
    return () => {
      cancelled = true;
      window.clearTimeout(refreshTimer);
      socket.off("match:updated", scheduleRefresh);
      socket.off("match:scoreUpdate", scheduleRefresh);
      socket.off("match:ballUpdate", scheduleRefresh);
    };
  }, [dispatch]);

  const featured = series.filter((entry) => entry.isFeatured);
  return <SimpleHome matches={matches} loading={loading} tournaments={featured.length ? featured : series} user={user} />;
}
