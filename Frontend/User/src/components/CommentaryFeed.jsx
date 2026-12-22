import React, { useEffect, useRef } from 'react';
import { Icon } from "@shared/ui/icons";

// Ball-by-Ball Commentary Feed - CricAll style
// Professional commentary display with live updates

const CommentaryFeed = ({ match, live = true }) => {
  const scrollRef = useRef(null);
  const prevCommentaryRef = useRef([]);

  // Auto-scroll to top (latest commentary) on new ball
  useEffect(() => {
    if (live && scrollRef.current && match?.innings?.length) {
      const allBalls = [];
      const currentInnings = match.innings[match.currentInnings] || match.innings[0];
      currentInnings.oversHistory?.forEach(over => {
        over.balls?.forEach((ball) => {
          allBalls.push(ball);
        });
      });
      const hasNewBalls = allBalls.length > prevCommentaryRef.current.length;
      if (hasNewBalls) {
        scrollRef.current.scrollTop = 0;
      }
      prevCommentaryRef.current = allBalls;
    }
  }, [live, match?.innings]);

  if (!match || !match.innings || match.innings.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <p>No commentary available</p>
      </div>
    );
  }

  const currentInnings = match.innings[match.currentInnings] || match.innings[0];
  const isIllegalDelivery = (ball) => !!(ball?.isWide || ball?.isNoBall);

  // Flatten all balls from all overs
  const allBalls = [];
  currentInnings.oversHistory?.forEach(over => {
    let legalBalls = 0;
    over.balls?.forEach((ball, ballIdx) => {
      const displayBall = ball.displayBallNumber || ball.legalBallNumber || legalBalls + 1;
      allBalls.push({
        ...ball,
        overNumber: over.overNumber,
        ballIndex: ballIdx,
        displayBall,
        overSummary: over.summary
      });
      if (!isIllegalDelivery(ball)) {
        legalBalls += 1;
      }
    });
  });

  // Reverse to show latest first
  const reversedBalls = [...allBalls].reverse();

  // Get ball color based on event
  const getBallIndicatorColor = (ball) => {
    if (ball.wicketCancelled) return 'bg-primary text-primary-foreground ring-2 ring-destructive';
    if (ball.isWicket) return 'bg-destructive text-destructive-foreground';
    if (ball.runs === 6) return 'bg-ball-six text-ball-six-foreground';
    if (ball.runs === 4) return 'bg-success text-success-foreground';
    if (ball.isWide || ball.isNoBall) return 'bg-primary text-primary-foreground';
    if (ball.runs === 0) return 'bg-border text-muted-foreground';
    return 'bg-link/10 text-link';
  };

  // Format ball notation
  const getBallNotation = (ball) => {
    if (ball.wicketCancelled) return 'Nb';
    if (ball.isWicket) return 'W';
    if (ball.isWide) return 'Wd';
    if (ball.isNoBall) return 'Nb';
    if (ball.runs === 0 && !ball.isWide && !ball.isNoBall) return '•';
    return String(ball.runs || 0);
  };

  const getRunText = (ball) => {
    if (ball.runText) return ball.runText;
    const runs = ball.runs || 0;
    if (ball.wicketCancelled) return 'no ball, wicket cancelled';
    if (ball.isWicket) return 'OUT!';
    if (ball.isWide) return 'wide';
    if (ball.isNoBall) return 'no ball';
    if (runs === 0) return 'no run';
    if (runs === 1) return '1 run';
    if (runs === 2) return '2 runs';
    if (runs === 3) return '3 runs';
    if (runs === 4) return 'FOUR';
    if (runs === 6) return 'SIX';
    return `${runs} runs`;
  };

  const labelize = (value) =>
    String(value || "")
      .replace(/_/g, "-")
      .replace(/-/g, " ")
      .replace(/\b\w/g, (letter) => letter.toUpperCase());

  const getBallDataPoints = (ball) => {
    const points = [];
    const lineLen = (ball.pitchLength || ball.pitchZone) || ball.pitchLine
      ? `${ball.pitchLength || ball.pitchZone || ""}${(ball.pitchLength || ball.pitchZone) && ball.pitchLine ? " • " : ""}${ball.pitchLine || ""}`
      : "";
    if (lineLen) points.push({ label: labelize(lineLen), type: "line-length" });
    if (ball.ballMovement && ball.ballMovement !== "none")
      points.push({ label: labelize(ball.ballMovement), type: "movement" });
    const shot = ball.shotTypeName || ball.shotType || ball.pitchShotType || "";
    if (shot) points.push({ label: labelize(shot), type: "shot" });
    const dir = ball.shotDirection || ball.fieldingZone || ball.nearestPosition || ball.regionName || ball.zone || "";
    if (dir) points.push({ label: labelize(dir), type: "direction" });
    return points;
  };

  // Group balls by over for over summaries
  const groupedByOver = [];
  let currentOver = null;

  allBalls.forEach(ball => {
    if (!currentOver || currentOver.overNumber !== ball.overNumber) {
      if (currentOver) {
        groupedByOver.push(currentOver);
      }
      currentOver = {
        overNumber: ball.overNumber,
        balls: [ball],
        summary: ball.overSummary
      };
    } else {
      currentOver.balls.push(ball);
    }
  });

  if (currentOver) {
    groupedByOver.push(currentOver);
  }

  // Reverse overs for display (latest first)
  const reversedOvers = [...groupedByOver].reverse();

  return (
    <div className="bg-card border border-border rounded-lg overflow-hidden">
      {/* Header */}
      <div className="border-b border-border bg-muted px-6 py-4">
        <h3 className="font-bold text-foreground text-lg"><Icon name="radio" /> Ball-by-Ball Commentary</h3>
        {live && (
          <div className="flex items-center gap-2 mt-1">
            <span className="w-2 h-2 bg-success rounded-full animate-pulse"></span>
            <span className="text-sm text-muted-foreground">Live Updates</span>
          </div>
        )}
      </div>

      {/* Commentary List */}
      <div ref={scrollRef} className="max-h-[600px] overflow-y-auto">
        {reversedOvers.map((over, overIdx) => (
          <div key={over.overNumber} className="border-b last:border-b-0">
            {/* Over Header */}
            <div className="bg-background px-4 py-3 sticky top-0 z-10">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="text-lg font-bold text-foreground dark:text-white">
                    Over {over.overNumber + 1}
                  </span>
                  {over.balls[0]?.bowler && (
                    <span className="text-sm font-bold bg-link text-link-foreground px-2 py-1 rounded">
                      {over.balls[0].bowler.name || 'Bowler'}
                    </span>
                  )}
                </div>
                <div className="text-sm font-bold text-muted-foreground">
                  {over.summary || `${over.balls.reduce((sum, ball) => sum + (ball.runs || 0) + (ball.isWide || ball.isNoBall ? 1 : 0), 0)} runs, ${over.balls.filter(ball => ball.isWicket).length} wickets`}
                </div>
              </div>
            </div>

            {/* Balls in Over */}
            <div className="divide-y">
              {[...over.balls].reverse().map((ball, ballIdx) => {
                const bowlerName = ball.bowlerName || ball.bowler?.name || over.balls[0]?.bowler?.name || 'Bowler';
                const batsmanName = ball.batsmanName || ball.batsmanOnStrike?.name || 'Batsman';
                const summaryLine = `${over.overNumber}.${ball.displayBall || ball.ballNumber || ball.ballIndex + 1} ${bowlerName} to ${batsmanName}, ${getRunText(ball)}`;
                const dataPoints = getBallDataPoints(ball);
                const tagColors = {
                  "line-length": "bg-link/10 text-link border-link/30",
                  movement: "bg-success/5 text-success border-success/30",
                  shot: "bg-warning-soft text-warning-soft-foreground border-warning/30",
                  direction: "bg-link/10 text-link border-link/30",
                };
                return (
                  <div
                    key={ballIdx}
                    className="px-4 py-3 hover:bg-background transition-colors"
                  >
                    <div className="flex items-start gap-3">
                      {/* Ball Indicator */}
                      <div className="flex-shrink-0">
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm ${getBallIndicatorColor(ball)}`}
                        >
                          {getBallNotation(ball)}
                        </div>
                      </div>

                      {/* Commentary Text */}
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-sm text-foreground dark:text-white mb-1">
                          {summaryLine}
                        </p>
                        <div className="flex gap-2 mt-1">
                          {ball.wicketCancelled && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-sm font-bold bg-destructive/20 text-destructive">Wicket cancelled</span>
                          )}
                          {ball.freeHitNext && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-sm font-bold bg-link/10 text-link">Free Hit next</span>
                          )}
                        </div>
                        {(ball.vividCommentary || ball.commentary) && (
                          <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
                            {ball.vividCommentary || ball.commentary}
                            {ball.isAi && (
                              <span className="ml-2 inline-flex items-center px-1.5 py-0.5 rounded text-sm font-bold bg-muted text-link capitalize border border-link/30">
                                AI
                              </span>
                            )}
                          </p>
                        )}
                        {dataPoints.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {dataPoints.map(dp => (
                              <span key={dp.label} className={`px-2 py-0.5 rounded text-sm font-bold border ${tagColors[dp.type] || "bg-background text-muted-foreground"} capitalize`}>
                                {dp.label}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}

        {reversedBalls.length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            <svg className="w-16 h-16 mx-auto mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
            <p>Commentary will appear here once the match starts</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default CommentaryFeed;
