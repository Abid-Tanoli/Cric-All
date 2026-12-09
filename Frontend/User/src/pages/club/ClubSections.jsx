// Sections of the public club page (/club/:slug): squad, photos, videos and the
// club's community posts. Each one is the panel of a club page tab. Phone
// first: big tap targets, two-column player cards, and nothing shown for an
// empty media section (its tab is left out too).

import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { teamRoleLabel } from "../../../../Shared/orgTypes.js";
import PostCard from "../../community/PostCard";
import { isReservedName } from "../../community/communityConfig";
import { useCloseOnBack } from "@shared/navigation/backNavigation";
import { Button, cn } from "@shared/ui/shadcn";
import { EmptyState, EntityAvatar, SectionHeader } from "@shared/ui/patterns";
import { Icon } from "@shared/ui/icons";

/** A titled block of the club page. `aria-label` names the region for screen readers (and tests). */
export function Section({ id, title, count, action, children }) {
  return (
    <section id={id} aria-label={count != null ? `${title} (${count})` : title} className="scroll-mt-24 space-y-3">
      <SectionHeader title={title} count={count} action={action} />
      {children}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Squad
// ---------------------------------------------------------------------------

function PlayerTile({ player }) {
  return (
    <Link
      to={`/players/${player._id}`}
      className="flex min-h-16 items-center gap-3 rounded-xl border border-border bg-card p-3 outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
    >
      <EntityAvatar src={player.imageUrl} name={player.name || "Player"} size="md" />
      <span className="min-w-0">
        <span className="block truncate font-semibold text-foreground">
          {player.name}
          {player.jerseyNumber != null ? (
            <span className="ml-1.5 text-sm font-semibold tabular-nums text-muted-foreground">#{player.jerseyNumber}</span>
          ) : null}
        </span>
        <span className="block truncate text-sm text-muted-foreground">{player.playingRole || player.role || "Player"}</span>
      </span>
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
        <EmptyState icon="users" title="This club has not published a team yet." />
      </Section>
    );
  }

  return (
    <Section id={id} title="Squad">
      {teams.length > 1 ? (
        <div role="tablist" aria-label="Teams" className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {teams.map((item) => {
            const on = item._id === team._id;
            return (
              <Button
                key={item._id}
                role="tab"
                aria-selected={on}
                variant="outline"
                onClick={() => {
                  setTeamId(item._id);
                  setShowAll(false);
                }}
                className={cn("shrink-0", on && "border-link text-link hover:text-link")}
              >
                {item.name}
              </Button>
            );
          })}
        </div>
      ) : null}

      <Link
        to={`/teams/${team._id}`}
        className="flex items-center gap-3 rounded-xl border border-border bg-card p-3 outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
      >
        <EntityAvatar src={team.logo} name={team.shortName || team.name || "Team"} size="md" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold text-foreground">{team.name}</span>
          <span className="block text-sm text-muted-foreground">
            {teamRoleLabel(team.teamRole)}
            {team.branchName ? ` • ${team.branchName}` : ""}
            {` • ${players.length} player${players.length === 1 ? "" : "s"}`}
          </span>
        </span>
        <Icon name="chevron" className="text-muted-foreground" />
      </Link>

      {players.length === 0 ? (
        <p className="text-muted-foreground">No players added to this team yet.</p>
      ) : (
        <ul className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2 lg:grid-cols-3">
          {shown.map((player) => (
            <li key={player._id}>
              <PlayerTile player={player} />
            </li>
          ))}
        </ul>
      )}

      {players.length > SQUAD_PREVIEW && !showAll ? (
        <Button variant="outline" size="lg" className="w-full" onClick={() => setShowAll(true)}>
          Show all {players.length} players
        </Button>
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
  // A photo viewer is always dark, like every phone gallery, in both themes.
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Photo"
      className="fixed inset-0 z-[70] flex flex-col bg-black/95 text-white"
      onClick={onClose}
    >
      <div className="flex items-center justify-between gap-2 p-2" onClick={(event) => event.stopPropagation()}>
        <span className="px-2 text-sm font-semibold tabular-nums">
          {index + 1} / {photos.length}
        </span>
        <Button variant="ghost" size="lg" onClick={onClose} className="text-white hover:bg-white/10 hover:text-white">
          <Icon name="close" />
          Close
        </Button>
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
        {photo.caption ? <p className="text-center">{photo.caption}</p> : null}
        {photos.length > 1 ? (
          <div className="grid grid-cols-2 gap-2">
            <Button variant="ghost" size="lg" onClick={() => onMove(-1)} className="bg-white/10 text-white hover:bg-white/20 hover:text-white">
              <Icon name="chevronLeft" />
              Previous
            </Button>
            <Button variant="ghost" size="lg" onClick={() => onMove(1)} className="bg-white/10 text-white hover:bg-white/20 hover:text-white">
              Next
              <Icon name="chevron" />
            </Button>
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
    <Section id={id} title="Photos" count={photos.length}>
      <ul className="grid grid-cols-3 gap-1.5 sm:gap-2 lg:grid-cols-4">
        {shown.map((photo, index) => (
          <li key={`${photo.src}-${index}`}>
            <button
              type="button"
              onClick={() => setOpen(index)}
              aria-label={photo.caption ? `Open photo: ${photo.caption}` : `Open photo ${index + 1}`}
              className="block aspect-square w-full overflow-hidden rounded-lg border border-border bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <img src={photo.src} alt="" loading="lazy" className="h-full w-full object-cover" />
            </button>
          </li>
        ))}
      </ul>
      {photos.length > PHOTO_PREVIEW && !showAll ? (
        <Button variant="outline" size="lg" className="w-full" onClick={() => setShowAll(true)}>
          Show all {photos.length} photos
        </Button>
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
    <div className="overflow-hidden rounded-xl border border-border bg-card">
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
            className="absolute inset-0 flex h-full w-full items-center justify-center outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <img
              src={`https://i.ytimg.com/vi/${video.youtube}/hqdefault.jpg`}
              alt=""
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <span aria-hidden="true" className="relative flex size-14 items-center justify-center rounded-full bg-background/90 text-2xl text-foreground">
              <Icon name="play" />
            </span>
          </button>
        )}
      </div>
      <p className="truncate px-3 py-2 font-semibold text-foreground">{label}</p>
    </div>
  );
}

export function VideosSection({ id, videos }) {
  if (!videos.length) return null;
  return (
    <Section id={id} title="Videos" count={videos.length}>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {videos.map((video, index) => (
          <li key={`${video.href}-${index}`}>
            {video.youtube ? (
              <YouTubeCard video={video} />
            ) : (
              <a
                href={video.href}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-16 items-center gap-3 rounded-xl border border-border bg-card px-3 py-2 outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-muted text-foreground">
                  <Icon name="play" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-foreground">{video.title || "Watch video"}</span>
                  <span className="block truncate text-sm text-muted-foreground">{video.teamName}</span>
                </span>
              </a>
            )}
          </li>
        ))}
      </ul>
    </Section>
  );
}

// ---------------------------------------------------------------------------
// Posts (the community posts of the club's teams)
// ---------------------------------------------------------------------------

export function PostsSection({ id, posts, teams }) {
  if (!posts.length) return null;
  const onlyTeam = teams.length === 1 ? teams[0] : null;
  return (
    <Section
      id={id}
      title="Posts"
      action={
        onlyTeam ? (
          <Link to={`/teams/${onlyTeam._id}?tab=posts`} className="font-semibold text-link hover:underline">
            All posts
          </Link>
        ) : null
      }
    >
      <ul className="space-y-3">
        {posts.map((post) => (
          <li key={post._id}>
            <PostCard post={post} compact />
          </li>
        ))}
      </ul>
    </Section>
  );
}
