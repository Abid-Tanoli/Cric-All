import { useEffect, useMemo, useState } from "react";
import { useCommunityConfig } from "../../community/CommunityConfigContext";
import { getTeamPosts } from "../../services/communityApi";

const POSTS_SHOWN = 3;
const POST_TEAMS = 3;
const NO_POSTS = [];

/**
 * The latest community posts of the club's first few teams; [] while the
 * community is off. Posts are kept with the teams they were loaded for, so a
 * different club (or the community switching off) shows none until its own
 * posts arrive, without clearing state inside the effect.
 */
export default function useClubPosts(teams) {
  const { enabled, status } = useCommunityConfig();
  const [loaded, setLoaded] = useState({ key: "", posts: NO_POSTS });
  const teamKey = useMemo(() => teams.slice(0, POST_TEAMS).map((team) => team._id).join(","), [teams]);
  const active = status === "ready" && Boolean(enabled) && Boolean(teamKey);

  useEffect(() => {
    if (!active) return undefined;
    let cancelled = false;
    Promise.allSettled(teamKey.split(",").map((teamId) => getTeamPosts(teamId, { limit: POSTS_SHOWN }))).then(
      (results) => {
        if (cancelled) return;
        const seen = new Set();
        const merged = results
          .flatMap((result) => (result.status === "fulfilled" && Array.isArray(result.value?.posts) ? result.value.posts : []))
          .filter((post) => post?._id && !seen.has(post._id) && seen.add(post._id))
          .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
          .slice(0, POSTS_SHOWN);
        setLoaded({ key: teamKey, posts: merged });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [active, teamKey]);

  return active && loaded.key === teamKey ? loaded.posts : NO_POSTS;
}
