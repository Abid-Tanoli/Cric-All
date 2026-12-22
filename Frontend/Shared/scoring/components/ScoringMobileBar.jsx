import React, { useState, useEffect } from "react";
import { HelpButton } from "../../ui/patterns/HelpButton";

const VIEWS = [
  { id: "score", label: "Score" },
  { id: "live", label: "Live" },
  { id: "menu", label: "Menu" },
];

export default React.memo(function ScoringMobileBar({ view = "score", onViewChange }) {
  const [isDark, setIsDark] = useState(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem('theme') === 'dark' ||
      (!localStorage.getItem('theme') && window.matchMedia('(prefers-color-scheme: dark)').matches);
  });

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [isDark]);

  return (
    // Sideways phone: one row (title, theme, views) so the short screen keeps room for the pad.
    <div className="sticky top-0 z-50 mb-3 border-b border-border bg-card phone-landscape:mb-2 phone-landscape:flex phone-landscape:items-center">
      <div className="flex items-center justify-between gap-2 px-2 pt-2 phone-landscape:shrink-0 phone-landscape:pt-0">
        <p className="px-1 text-sm font-bold capitalize text-muted-foreground">
          Scoring
        </p>
        <div className="flex items-center gap-2">
          <HelpButton topic="scoring" />
          <button
            type="button"
            onClick={() => setIsDark(!isDark)}
            className="score-touch-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-background text-muted-foreground hover:text-link"
            title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
          >
            {isDark ? (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
            ) : (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
              </svg>
            )}
          </button>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-1 border-t border-border p-1.5 phone-landscape:flex-1 phone-landscape:border-t-0">
        {VIEWS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onViewChange?.(item.id)}
            aria-pressed={view === item.id}
            className={`score-touch-btn rounded-lg py-2.5 text-sm font-bold capitalize transition-all ${
              view === item.id
                ? "bg-link text-link-foreground"
                : "text-muted-foreground hover:bg-background hover:text-foreground"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
});
