import { ballChipText, ballChipTone } from "@shared/scoring/utils/plainCommentary";

export default function BallBadge({ ball, small = false }) {
  const tone = ballChipTone(ball);
  const notation = ballChipText(ball);
  const base = small ? "w-5 h-5 sm:w-6 sm:h-6 text-sm sm:text-sm rounded" : "w-8 h-8 sm:w-9 sm:h-9 text-sm sm:text-sm rounded-lg";
  const color = ball.wicketCancelled
    ? "bg-primary text-primary-foreground ring-2 ring-destructive"
    : tone === "wicket"
      ? "bg-destructive text-destructive-foreground"
      : tone === "boundary"
        ? (ball.runs === 6 && !ball.isWide && !ball.isNoBall ? "bg-ball-six text-ball-six-foreground" : "bg-cric-accent text-cric-on-accent")
        : tone === "extra" ? "bg-primary text-primary-foreground" : "bg-cric-border text-cric-muted";
  return (
    <div className={`${base} ${color} flex items-center justify-center font-black shrink-0 shadow-sm`}>
      {notation}
    </div>
  );
}
