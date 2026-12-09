import React, { useEffect, useState } from "react";
import { api } from "../services/api";
import { Icon } from "@shared/ui/icons";
import { Badge } from "@shared/ui/shadcn";

export default function BlogGallery({ category, relatedId }) {
  const [blogs, setBlogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), 8000);
    return () => window.clearTimeout(timer);
  }, [category, relatedId]);

  useEffect(() => {
    const fetchBlogs = async () => {
      setLoading(true);
      try {
        let url = `/blogs?category=${category}`;
        if (relatedId) url += `&relatedId=${relatedId}`;
        
        const res = await api.get(url, { params: { limit: 8 }, timeout: 6000 });
        // Ensure we handle arrays correctly depending on API response
        const data = Array.isArray(res.data) ? res.data : (res.data.blogs || []);
        setBlogs(data);
      } catch {
        setBlogs([]);
      } finally {
        setLoading(false);
      }
    };
    fetchBlogs();
  }, [category, relatedId]);

  if (loading) {
    return (
      <div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
          {[1, 2, 3].map((i) => (
            <div key={i} className="animate-pulse overflow-hidden rounded-xl border border-border bg-card">
              <div className="aspect-video bg-muted" />
              <div className="space-y-2 p-4">
                <div className="h-4 w-3/4 rounded bg-muted" />
                <div className="h-4 w-1/2 rounded bg-muted" />
              </div>
            </div>
          ))}
        </div>
        {slow && (
          <p role="status" className="mt-4 text-center text-muted-foreground">
            Stories are taking longer than expected. Please try again soon.
          </p>
        )}
      </div>
    );
  }

  if (blogs.length === 0) {
    return (
      <p role="status" className="text-center text-muted-foreground">
        {slow ? "Stories are taking longer than expected. Please try again soon." : "No stories yet."}
      </p>
    );
  }

  // D1: one quiet card per story (border, no shadow, no hover zoom or overlay).
  return (
    <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
      {blogs.map((blog) => (
        <li key={blog._id}>
          <article className="flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card text-card-foreground">
            <div className="relative aspect-video bg-muted">
              {blog.imageUrl ? (
                <img src={blog.imageUrl} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
              ) : (
                <div className="flex size-full items-center justify-center text-4xl text-muted-foreground">
                  <Icon name="news" />
                </div>
              )}
              {blog.isLive || blog.videoUrl ? (
                <div className="absolute left-3 top-3 flex gap-2">
                  {blog.isLive ? <Badge variant="live">Live</Badge> : null}
                  {blog.videoUrl ? (
                    <Badge variant="neutral" className="bg-card">
                      <Icon name="play" />
                      Video
                    </Badge>
                  ) : null}
                </div>
              ) : null}
            </div>
            <div className="flex flex-1 flex-col gap-2 p-4">
              <h3 className="line-clamp-2 font-display text-title-card font-semibold text-foreground">{blog.title}</h3>
              <p className="mt-auto text-sm text-muted-foreground">
                {blog.category || "General"}
                {blog.createdAt ? (
                  <>
                    {" · "}
                    {new Date(blog.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
                  </>
                ) : null}
              </p>
            </div>
          </article>
        </li>
      ))}
    </ul>
  );
}
