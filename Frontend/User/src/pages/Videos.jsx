import React, { useEffect, useState } from "react";
import { api } from "../services/api";
import LoadingWithTimeout from "../components/LoadingWithTimeout";
import { Icon } from "@shared/ui/icons";
import { EmptyState, PageHeader } from "@shared/ui/patterns";

// Only a normal web link opens; anything else in the field stays a plain card.
const webLink = (url) => (/^https?:\/\//i.test(url || "") ? url : null);

function VideoCard({ video }) {
  const href = webLink(video.videoUrl);
  const Comp = href ? "a" : "div";
  return (
    <Comp
      {...(href ? { href, target: "_blank", rel: "noreferrer" } : {})}
      className="flex w-full flex-col overflow-hidden rounded-xl border border-border bg-card outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <div className="relative aspect-video w-full bg-muted">
        {video.imageUrl ? (
          <img src={video.imageUrl} alt="" loading="lazy" className="size-full object-cover" />
        ) : null}
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="flex size-14 items-center justify-center rounded-full bg-primary text-2xl text-primary-foreground">
            <Icon name="play" />
          </span>
        </span>
      </div>
      <h2 className="p-4 font-display text-title-card font-semibold text-foreground">{video.title}</h2>
    </Comp>
  );
}

export default function Videos() {
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchVideos = async () => {
      try {
        const res = await api.get("/blogs");
        const data = Array.isArray(res.data) ? res.data : (res.data.blogs || []);
        // Filter locally for blogs with videoUrl
        setVideos(data.filter(b => b.videoUrl));
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchVideos();
  }, []);

  return (
    <div className="page-container pb-8">
      <PageHeader title="Videos" description="Highlights, match recaps and player features." />
      {loading ? (
        <LoadingWithTimeout label="Loading videos..." />
      ) : videos.length ? (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {videos.map((video) => (
            <li key={video._id} className="flex">
              <VideoCard video={video} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon="video" title="No videos yet" />
      )}
    </div>
  );
}
