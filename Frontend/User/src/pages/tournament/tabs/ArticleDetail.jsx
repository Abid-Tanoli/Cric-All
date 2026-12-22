import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../../services/api";
import ShareButton from "../../../components/ShareButton";

function Panel({ children }) {
  return <div className="bg-card rounded-xl border border-border p-8 text-center">{children}</div>;
}

export default function ArticleDetail({ tournamentId, slug, basePath }) {
  // The last answer and the article it is for; while that is not this
  // article, the page is loading.
  const [loaded, setLoaded] = useState({ key: null, error: null, article: null });
  const key = `${tournamentId}/${slug}`;
  const state = loaded.key === key ? { loading: false, ...loaded } : { loading: true, error: null, article: null };

  useEffect(() => {
    let cancelled = false;
    const requestKey = `${tournamentId}/${slug}`;
    api
      .get(`/tournaments/${tournamentId}/articles/${slug}`, { timeout: 10000 })
      .then((res) => {
        if (!cancelled) setLoaded({ key: requestKey, error: null, article: res.data?.article || null });
      })
      .catch((error) => {
        if (!cancelled) setLoaded({ key: requestKey, error: error?.message || "Article not found", article: null });
      });
    return () => {
      cancelled = true;
    };
  }, [tournamentId, slug]);

  if (state.loading) return <Panel><p className="text-muted-foreground font-bold">Loading article…</p></Panel>;
  if (state.error || !state.article) {
    return (
      <Panel>
        <p className="text-destructive font-bold">Article not found</p>
        <Link to={basePath} className="mt-3 inline-block text-sm font-bold text-link hover:underline">
          Back to the tournament
        </Link>
      </Panel>
    );
  }

  const article = state.article;
  return (
    <article className="bg-card rounded-xl border border-border overflow-hidden">
      {article.coverImage && <img src={article.coverImage} alt="" className="w-full max-h-80 object-cover" />}
      <div className="p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground leading-tight">{article.title}</h1>
          <ShareButton title={article.title} />
        </div>
        <p className="mt-2 text-sm font-bold text-muted-foreground capitalize">
          {article.publishedAt ? new Date(article.publishedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : ""}
        </p>
        {/* The backend sanitizes the body; render it as text, never as HTML. */}
        <div className="mt-6 whitespace-pre-wrap text-sm leading-relaxed text-foreground">{article.body}</div>
        <Link to={basePath} className="mt-8 inline-block text-sm font-bold text-link hover:underline">
          ← Back to the tournament
        </Link>
      </div>
    </article>
  );
}
