// Sections of the public club page (/club/:slug): squad, photos, videos and the
// club's community posts, plus the row of section shortcuts. Phone first: big
// tap targets, two-column player cards, and nothing shown for an empty section
// except the squad and matches, which say so.

import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import SafeImage from "../../../../Shared/components/SafeImage.jsx";
import { teamRoleLabel } from "../../../../Shared/orgTypes.js";
import PostCard from "../../community/PostCard";
import { useCommunityConfig } from "../../community/CommunityConfigContext";
import { isReservedName } from "../../community/communityConfig";
import { getTeamPosts } from "../../services/communityApi";
import { useCloseOnBack } from "@shared/navigation/backNavigation";

export function Section({ id, title, action, children }) {
  return (
    <section
      id={id}
      aria-label={title}
      className="scroll-mt-24 rounded-2xl border border-slate-100 bg-cric-card p-4 shadow-sm sm:p-5"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-xs font-black uppercase tracking-widest text-cric-muted">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Horizontal shortcuts to the sections the page actually shows. */
export function SectionChips({ sections }) {
  if (sections.length < 2) return null;
  const jump = (id) => {
    document.getElementById(id)?.scrollIntoView?.({ behavior: "smooth", block: "start" });
  };
  return (
    <nav aria-label="Sections" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <div className="flex gap-2 pb-1">
        {sections.map((section) => (
          <button
            key={section.id}
            type="button"
            onClick={() => jump(section.id)}
            className="min-h-11 shrink-0 rounded-full border border-cric-border bg-cric-card px-4 text-sm font-bold text-cric-text hover:border-cric-accent"
          >
            {section.label}
          </button>
        ))}
      </div>
    </nav>
  );
}

// ---------------------------------------------------------------------------
// Squad
// ---------------------------------------------------------------------------

function PlayerTile({ player }) {
  return (
    <Link
      to={`/players/${player._id}`}
      className="flex min-h-16 items-center gap-3 rounded-xl border border-cric-border bg-cric-bg p-2.5 hover:border-cric-accent"
    >
      <div aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-cric-accent text-lg font-black text-white">
        {player.imageUrl ? (
          <SafeImage src={player.imageUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          (player.name || "?").charAt(0).toUpperCase()
        )}
      </div>
      <div className="min-w-0">
        <p className="truncate text-sm font-bold text-cric-text">
          {player.name}
          {player.jerseyNumber != null ? (
            <span className="ml-1.5 text-xs font-black text-cric-accent">#{player.jerseyNumber}</span>
          ) : null}
        </p>
        <p className="truncate text-xs text-cric-muted">{player.playingRole || player.role || "Player"}</p>
      </div>
    </Link>
  );
}

// Eight players fit a phone screen; the rest are one tap away.
const SQUAD_PREVIEW = 8;

export function SquadSection({ id, teams }) {
  const [teamId, setTeamId] = useState(teams[0]?._id || null);
  const [showAll, setShowAll] = useState(false);
  const team = teams.find((item) => item._id === teamId) || teams[0];
  const players = (team?.players || []).filter((player) => player?._id && !isReservedName(player.name));
  const shown = showAll ? players : players.slice(0, SQUAD_PREVIEW);

  if (!team) {
    return (
      <Section id={id} title="Squad">
        <p className="text-sm font-semibold text-cric-muted">This club has not published a team yet.</p>
      </Section>
    );
  }

  return (
    <Section id={id} title="Squad">
      {teams.length > 1 ? (
        <div role="tablist" aria-label="Teams" className="-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {teams.map((item) => (
            <button
              key={item._id}
              type="button"
              role="tab"
              aria-selected={item._id === team._id}
              onClick={() => {
                setTeamId(item._id);
                setShowAll(false);
              }}
              className={`min-h-11 shrink-0 rounded-full border px-4 text-sm font-bold ${
                item._id === team._id
                  ? "border-cric-accent bg-cric-accent text-white"
                  : "border-cric-border bg-cric-bg text-cric-text"
              }`}
            >
              {item.name}
            </button>
          ))}
        </div>
      ) : null}

      <Link to={`/teams/${team._id}`} className="mb-4 flex items-center gap-3 rounded-xl hover:opacity-90">
        <div aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-cric-accent font-black text-white">
          {team.logo ? (
            <SafeImage src={team.logo} alt="" className="h-full w-full object-cover" />
          ) : (
            (team.shortName || team.name || "?").charAt(0).toUpperCase()
          )}
        </div>
        <div className="min-w-0">
          <p className="truncate font-bold text-cric-text">{team.name}</p>
          <p className="text-xs text-cric-muted">
            {teamRoleLabel(team.teamRole)}
            {team.branchName ? ` • ${team.branchName}` : ""}
            {` • ${players.length} player${players.length === 1 ? "" : "s"}`}
          </p>
        </div>
      </Link>

      {players.length === 0 ? (
        <p className="text-sm font-semibold text-cric-muted">No players added to this team yet.</p>
      ) : (
        <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2 lg:grid-cols-3">
          {shown.map((player) => (
            <PlayerTile key={player._id} player={player} />
          ))}
        </div>
      )}

      {players.length > SQUAD_PREVIEW && !showAll ? (
        <button
          type="button"
          onClick={() => setShowAll(true)}
          className="mt-3 min-h-12 w-full rounded-xl border border-cric-border bg-cric-bg text-sm font-bold text-cric-text"
        >
          Show all {players.length} players
        </button>
      ) : null}
    </Section>
  );
}

// ---------------------------------------------------------------------------
// Photos
// ---------------------------------------------------------------------------

const PHOTO_PREVIEW = 9;

function PhotoViewer({ photos, index, onClose, onMove }) {
  const photo = photos[index];
  // The phone's Back button closes the photo instead of leaving the club page.
  useCloseOnBack(true, onClose);
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight") onMove(1);
      if (event.key === "ArrowLeft") onMove(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, onMove]);

  if (!photo) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Photo"
      className="fixed inset-0 z-[70] flex flex-col bg-black/95 text-white"
      onClick={onClose}
    >
      <div className="flex items-center justify-between gap-2 p-2" onClick={(event) => event.stopPropagation()}>
        <span className="px-2 text-sm font-bold">
          {index + 1} / {photos.length}
        </span>
        <button type="button" onClick={onClose} className="min-h-12 rounded-xl px-4 text-base font-bold">
          Close
        </button>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center px-2">
        <img
          src={photo.src}
          alt={photo.caption || `${photo.teamName} photo`}
          className="max-h-full max-w-full object-contain"
          onClick={(event) => event.stopPropagation()}
        />
      </div>
      <div className="space-y-2 p-3" onClick={(event) => event.stopPropagation()}>
        {photo.caption ? <p className="text-center text-sm">{photo.caption}</p> : null}
        {photos.length > 1 ? (
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => onMove(-1)} className="min-h-12 rounded-xl bg-white/10 text-base font-bold">
              ← Previous
            </button>
            <button type="button" onClick={() => onMove(1)} className="min-h-12 rounded-xl bg-white/10 text-base font-bold">
              Next →
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function PhotosSection({ id, photos }) {
  const [open, setOpen] = useState(null);
  const [showAll, setShowAll] = useState(false);
  if (!photos.length) return null;
  const shown = showAll ? photos : photos.slice(0, PHOTO_PREVIEW);
  const move = (step) => setOpen((current) => (current + step + photos.length) % photos.length);

  return (
    <Section id={id} title={`Photos (${photos.length})`}>
      <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
        {shown.map((photo, index) => (
          <button
            key={`${photo.src}-${index}`}
            type="button"
            onClick={() => setOpen(index)}
            aria-label={photo.caption ? `Open photo: ${photo.caption}` : `Open photo ${index + 1}`}
            className="aspect-square overflow-hidden rounded-lg border border-cric-border bg-cric-bg"
          >
            <img src={photo.src} alt="" loading="lazy" className="h-full w-full object-cover" />
          </button>
        ))}
      </div>
      {photos.length > PHOTO_PREVIEW && !showAll ? (
        <button
          type="button"
          onClick={() => setShowAll(true)}
          className="mt-3 min-h-12 w-full rounded-xl border border-cric-border bg-cric-bg text-sm font-bold text-cric-text"
        >
          Show all {photos.length} photos
        </button>
      ) : null}
      {open != null ? <PhotoViewer photos={photos} index={open} onClose={() => setOpen(null)} onMove={move} /> : null}
    </Section>
  );
}

// ---------------------------------------------------------------------------
// Videos
// ---------------------------------------------------------------------------

function YouTubeCard({ video }) {
  const [playing, setPlaying] = useState(false);
  const label = video.title || `${video.teamName} video`;
  return (
    <div className="overflow-hidden rounded-xl border border-cric-border bg-cric-bg">
      <div className="relative aspect-video bg-black">
        {playing ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${video.youtube}?autoplay=1`}
            title={label}
            className="absolute inset-0 h-full w-full"
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            aria-label={`Play ${label}`}
            className="absolute inset-0 flex h-full w-full items-center justify-center"
          >
            <img
              src={`https://i.ytimg.com/vi/${video.youtube}/hqdefault.jpg`}
              alt=""
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <span className="relative flex h-14 w-14 items-center justify-center rounded-full bg-red-600 text-2xl text-white shadow-lg">
              ▶
            </span>
          </button>
        )}
      </div>
      <p className="truncate px-3 py-2 text-sm font-bold text-cric-text">{label}</p>
    </div>
  );
}

export function VideosSection({ id, videos }) {
  if (!videos.length) return null;
  return (
    <Section id={id} title={`Videos (${videos.length})`}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {videos.map((video, index) =>
          video.youtube ? (
            <YouTubeCard key={`${video.href}-${index}`} video={video} />
          ) : (
            <a
              key={`${video.href}-${index}`}
              href={video.href}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-16 items-center gap-3 rounded-xl border border-cric-border bg-cric-bg px-3 py-2 hover:border-cric-accent"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-cric-accent text-white">▶</span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold text-cric-text">{video.title || "Watch video"}</span>
                <span className="block truncate text-xs text-cric-muted">{video.teamName}</span>
              </span>
            </a>
          ),
        )}
      </div>
    </Section>
  );
}

// ---------------------------------------------------------------------------
// Posts (the community posts of the club's teams)
// ---------------------------------------------------------------------------

const POSTS_SHOWN = 3;
const POST_TEAMS = 3;

/** The latest community posts of the club's first few teams; [] while the community is off. */
export function useClubPosts(teams) {
  const { enabled, status } = useCommunityConfig();
  const [posts, setPosts] = useState([]);
  const teamKey = useMemo(() => teams.slice(0, POST_TEAMS).map((team) => team._id).join(","), [teams]);

  useEffect(() => {
    if (status !== "ready" || !enabled || !teamKey) {
      setPosts([]);
      return undefined;
    }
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
        setPosts(merged);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [status, enabled, teamKey]);

  return posts;
}

export function PostsSection({ id, posts, teams }) {
  if (!posts.length) return null;
  const onlyTeam = teams.length === 1 ? teams[0] : null;
  return (
    <Section
      id={id}
      title="Posts"
      action={
        onlyTeam ? (
          <Link to={`/teams/${onlyTeam._id}?tab=posts`} className="text-sm font-bold text-cric-accent hover:underline">
            All posts
          </Link>
        ) : null
      }
    >
      <div className="space-y-3">
        {posts.map((post) => (
          <PostCard key={post._id} post={post} compact />
        ))}
      </div>
    </Section>
  );
}
