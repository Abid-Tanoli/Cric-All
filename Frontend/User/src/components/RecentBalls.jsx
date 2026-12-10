import RecentBallsStrip from "./RecentBallsStrip";

export default function RecentBalls({ overs }) {
  return (
    <div className="border-b border-border bg-card py-2 sm:py-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm sm:text-sm font-bold text-muted-foreground">Recent Balls</h3>
      </div>
      <div className="mt-3 sm:mt-4">
        <RecentBallsStrip overs={overs || []} showLegend={false} overClassName="rounded-lg p-2 sm:p-2.5" />
      </div>
    </div>
  );
}
