import CommentaryChip from "./CommentaryChip";

// The end-of-over band shared by the Match Centre preview and the commentary
// tab: over runs, team score, the over's chips, both batters at the crease and
// both bowlers (this over's and the other end's). Every figure comes straight
// from the shared builder, so neither panel can drift.
export default function OverSummaryCard({ entry }) {
  if (!entry) return null;

  return (
    <section className="my-2 rounded-xl border border-border bg-background p-3 shadow-sm sm:my-3 sm:p-4">
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <h4 className="text-sm font-black capitalize text-link sm:text-sm">
            {entry.title}
          </h4>
          <span className="text-sm font-black text-foreground sm:text-sm">{entry.runsText}</span>
        </div>
        <span className="rounded-md bg-card px-2 py-0.5 text-sm font-black tabular-nums text-foreground ring-1 ring-border sm:text-sm">
          {entry.scoreText}
        </span>
      </header>

      {entry.chaseText && (
        <p className="mt-1 text-sm font-bold text-link sm:text-sm">
          {entry.chaseText}
        </p>
      )}

      <div className="mt-2 flex flex-wrap gap-1.5">
        {entry.balls.map((delivery, index) => (
          <CommentaryChip
            key={`${entry.overNumber}-${index}`}
            chip={delivery.chip}
            tone={delivery.tone}
          />
        ))}
      </div>

      {(entry.batters.length > 0 || entry.bowlers.length > 0) && (
        <div className="mt-3 grid gap-3 border-t border-border pt-2.5 sm:grid-cols-2">
          {entry.batters.length > 0 && (
            <div>
              <p className="text-sm font-black capitalize text-muted-foreground">
                At the crease
              </p>
              <ul className="mt-1 space-y-1">
                {entry.batters.map((batter) => (
                  <li
                    key={batter.id}
                    className="flex items-baseline justify-between gap-2 text-sm sm:text-sm"
                  >
                    <span className="min-w-0 truncate font-semibold text-foreground">
                      {batter.name || "Batter"}
                      {batter.onStrike && <span className="ml-0.5 text-link">*</span>}
                    </span>
                    <span className="shrink-0 font-bold tabular-nums text-muted-foreground">
                      {batter.runs} ({batter.balls})
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {entry.bowlers.length > 0 && (
            <div>
              <p className="text-sm font-black capitalize text-muted-foreground">
                Bowling
              </p>
              <ul className="mt-1 space-y-1">
                {entry.bowlers.map((bowler) => (
                  <li
                    key={bowler.id || bowler.name}
                    className="flex items-baseline justify-between gap-2 text-sm sm:text-sm"
                  >
                    <span
                      className={`min-w-0 truncate ${
                        bowler.isCurrent
                          ? "font-bold text-foreground"
                          : "font-semibold text-muted-foreground"
                      }`}
                    >
                      {bowler.name || "Bowler"}
                    </span>
                    <span className="shrink-0 font-bold tabular-nums text-muted-foreground">
                      {bowler.line}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
