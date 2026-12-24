import { Card, cn } from "@shared/ui/shadcn";
import { matchBandRows, matchRowStatus } from "../utils/matchRow";

/**
 * Both sides' scores in the match score band (docs/product/03-UI-UX.md §6.8).
 * The side batting now is the biggest; after the match the winner is the
 * strong one and the other side is quiet. Before a ball is bowled there is
 * nothing to show, so there is no card.
 *
 * @param {object} props.match  the match
 * @param {object} props.chase  chaseOf(match, innings) while a chase is on
 */
export default function MatchBandScore({ match, chase }) {
  const live = matchRowStatus(match).status === "live";
  const rows = matchBandRows(match);
  if (!live && !rows.some((row) => row.score)) return null;

  return (
    <Card className="match-score-card w-full gap-0 border-transparent px-4 py-3 sm:px-4 sm:py-3 lg:w-96">
      <ul aria-label="Score" className="flex flex-col gap-2">
        {rows.map((row) => {
          const quiet = row.won === false;
          return (
            <li key={row.key} className="flex items-end justify-between gap-3">
              <span className={cn("min-w-0 break-words text-base font-semibold", quiet && "text-muted-foreground")}>{row.name}</span>
              <span className="shrink-0 text-right">
                {row.score ? (
                  <>
                    <span className={cn("font-display font-bold tabular-nums", row.batting ? "text-score-hero" : "text-score", quiet && "text-muted-foreground")}>
                      {row.score}
                    </span>
                    {row.overs ? <span className="ml-1 text-sm tabular-nums text-muted-foreground">({row.overs})</span> : null}
                  </>
                ) : live ? (
                  <span className="text-sm text-muted-foreground">Yet to bat</span>
                ) : null}
              </span>
            </li>
          );
        })}
      </ul>
      {live && chase ? (
        <p className="mt-2 text-sm font-semibold tabular-nums text-muted-foreground">
          Target {chase.target}{chase.rrr ? ` · RRR ${chase.rrr}` : ""}
        </p>
      ) : null}
    </Card>
  );
}
