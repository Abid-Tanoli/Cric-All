// Helpers for the public club page: the club's photos and videos are the
// photos and videos of its public teams (the API already blanks a team's media
// when the team keeps it private).

import { toAbsoluteMediaUrl } from "../../community/communityConfig";

/** An http(s) URL or an own `/uploads/...` path, made absolute; "" for anything else. */
export function safeMediaUrl(url) {
  const value = String(url || "").trim();
  if (!value) return "";
  if (value.startsWith("/uploads/")) return toAbsoluteMediaUrl(value);
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : "";
  } catch {
    return "";
  }
}

const YOUTUBE_HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "www.youtu.be"]);
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

/** The 11-character id of a YouTube watch, short, shorts or embed link; null otherwise. */
export function youtubeId(url) {
  let parsed;
  try {
    parsed = new URL(String(url || "").trim());
  } catch {
    return null;
  }
  if (!YOUTUBE_HOSTS.has(parsed.hostname.toLowerCase())) return null;
  let id = null;
  if (parsed.hostname.toLowerCase().endsWith("youtu.be")) {
    id = parsed.pathname.split("/")[1];
  } else if (parsed.pathname === "/watch") {
    id = parsed.searchParams.get("v");
  } else {
    const [, kind, value] = parsed.pathname.split("/");
    if (["shorts", "embed", "live"].includes(kind)) id = value;
  }
  return id && YOUTUBE_ID.test(id) ? id : null;
}

/** Every photo of the club's teams, newest first, with the team it belongs to. */
export function clubPhotos(teams = []) {
  const photos = [];
  for (const team of teams) {
    if (team?.privacy?.media === "hidden") continue;
    for (const item of team?.media || []) {
      const src = safeMediaUrl(item?.url);
      if (src) photos.push({ src, caption: item.caption || "", teamName: team.name, addedAt: item.addedAt || null });
    }
  }
  return photos.sort((a, b) => new Date(b.addedAt || 0) - new Date(a.addedAt || 0));
}

/** Every video of the club's teams, newest first; YouTube links carry their id for an embed. */
export function clubVideos(teams = []) {
  const videos = [];
  for (const team of teams) {
    if (team?.privacy?.media === "hidden") continue;
    for (const item of team?.videos || []) {
      const href = safeMediaUrl(item?.url);
      if (!href) continue;
      videos.push({
        href,
        youtube: youtubeId(href),
        title: item.title || "",
        teamName: team.name,
        addedAt: item.addedAt || null,
      });
    }
  }
  return videos.sort((a, b) => new Date(b.addedAt || 0) - new Date(a.addedAt || 0));
}
