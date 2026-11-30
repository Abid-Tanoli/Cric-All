import React from "react";
import { useLocation, useNavigate } from "react-router-dom";

/**
 * A "Back" row at the top of a public page. The installed app (PWA) has no
 * browser back button, so a page opened from My club or a shared link needs
 * its own way out. It steps back through the app's history when there is
 * any, and otherwise (a link opened in a fresh tab) goes to `fallback`.
 */
export default function BackBar({ fallback = "/", label = "Back", children }) {
  const navigate = useNavigate();
  const location = useLocation();
  // React Router gives the first entry of a session the key "default".
  const hasHistory = Boolean(location.key) && location.key !== "default";

  return (
    <nav aria-label="Page" className="border-b border-cric-border bg-cric-bg">
      <div className="mx-auto flex max-w-5xl items-center gap-2 px-2 py-1">
        <button
          type="button"
          onClick={() => (hasHistory ? navigate(-1) : navigate(fallback))}
          className="inline-flex min-h-12 items-center gap-2 rounded-xl px-3 text-base font-bold text-cric-text hover:bg-cric-card"
        >
          <span aria-hidden="true">←</span>
          {label}
        </button>
        {children ? <div className="ml-auto flex items-center gap-2">{children}</div> : null}
      </div>
    </nav>
  );
}
