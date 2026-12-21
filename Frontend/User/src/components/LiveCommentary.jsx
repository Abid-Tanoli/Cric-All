import { useEffect, useRef, useState } from "react";
import { initSocket } from "../services/socket";
import { Icon } from "@shared/ui/icons";

const BADGE = {
  6: { icon: "six", label: "Six!", class: "bg-ball-six text-ball-six-foreground" },
  4: { icon: "bat", label: "Four!", class: "bg-ball-four text-ball-four-foreground" },
  0: { icon: "square", label: "Dot", class: "bg-ball-dot text-ball-dot-foreground" },
  W: { icon: "out", label: "Out!", class: "bg-ball-wicket text-ball-wicket-foreground" },
  F: { icon: "glove", label: "Fielded!", class: "bg-success text-success-foreground" },
};

function getBadge(runs, isWicket) {
  if (isWicket) return BADGE.W;
  return BADGE[runs] || { icon: "", label: `${runs}`, class: "bg-muted text-foreground" };
}

export default function LiveCommentary({ matchId, match }) {
  const [feed, setFeed] = useState([]);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (!match || !match.innings) return;
    const allBalls = [];
    match.innings.forEach(innings => {
      (innings.oversHistory || []).forEach(over => {
        (over.balls || []).forEach(ball => {
          allBalls.push({
            id: `${over.overNumber}.${ball.ballNumber || ball.displayBallNumber || 1}`,
            over: `${over.overNumber}.${ball.displayBallNumber || ball.ballNumber || 1}`,
            bowlerName: ball.bowlerName || ball.bowler?.name || "",
            batsmanName: ball.batsmanName || ball.batsmanOnStrike?.name || "",
            runs: ball.runs || 0,
            isWicket: ball.isWicket,
            isWide: ball.isWide,
            isNoBall: ball.isNoBall,
            commentary: ball.vividCommentary || ball.commentary || "",
            fielderName: ball.fielderName || "",
            fieldedByPosition: ball.fieldedByPosition || "",
            timestamp: ball.timestamp || ball.createdAt || new Date().toISOString(),
          });
        });
      });
    });
    allBalls.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    setFeed(allBalls);
  }, [match]);

  useEffect(() => {
    const socket = initSocket();
    if (!socket) return;

    const handleCommentary = (data) => {
      setFeed(prev => {
        const exists = prev.some(c => c.id === data.ballId);
        if (exists) return prev;
        return [{
          id: data.ballId,
          over: data.over || "",
          bowlerName: data.bowler || "",
          batsmanName: data.batsman || "",
          runs: data.runs || 0,
          isWicket: data.isWicket,
          isWide: false,
          isNoBall: false,
          commentary: data.commentary || "",
          fielderName: data.fieldedByName || "",
          fieldedByPosition: data.fieldedByPosition || "",
          timestamp: new Date().toISOString(),
        }, ...prev].slice(0, 50);
      });
    };

    socket.on("commentary", handleCommentary);

    return () => {
      socket.off("commentary", handleCommentary);
    };
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [feed.length]);

  return (
    <div className="bg-card rounded-xl border border-border overflow-hidden">
      <div className="border-b border-border bg-muted px-6 py-4 flex items-center gap-3">
        <span className="text-2xl"><Icon name="mic" /></span>
        <div>
          <h3 className="text-foreground font-bold text-sm">Live commentary</h3>
          <p className="text-sm text-muted-foreground capitalize font-bold">
            {feed.length} balls recorded
          </p>
        </div>
      </div>

      <div ref={scrollRef} className="p-4 space-y-3 max-h-[600px] overflow-y-auto">
        {feed.length === 0 ? (
          <div className="text-center py-12">
            <div className="text-4xl mb-3"><Icon name="mic" /></div>
            <p className="text-muted-foreground font-bold text-sm">Waiting for first ball...</p>
          </div>
        ) : (
          feed.slice(0, 30).map((item, idx) => {
            const badge = getBadge(item.runs, item.isWicket);
            return (
              <div
                key={item.id || idx}
                className={`p-4 rounded-xl border transition-all ${
                  item.isWicket
                    ? "bg-destructive/10 border-destructive/40"
                    : item.runs === 6
                      ? "bg-ball-six/15 border-ball-six"
                      : item.runs === 4
                        ? "bg-link/10 border-link/30"
                        : "bg-background border-border"
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-bold text-muted-foreground capitalize">
                    {item.over}
                  </span>
                  <span className={`inline-block px-3 py-1 rounded-full text-sm font-bold ${badge.class}`}>
                    <Icon name={badge.icon} /> {badge.label}
                  </span>
                </div>

                <p className="text-sm font-bold text-foreground mb-1">
                  {item.bowlerName} to {item.batsmanName}
                </p>

                {item.commentary ? (
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {item.commentary}
                  </p>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {item.isWicket ? "WICKET!" : `${item.runs} run${item.runs !== 1 ? "s" : ""}`}
                  </p>
                )}

                {item.fielderName && (
                  <p className="text-sm text-muted-foreground mt-1">
                    <Icon name="glove" /> {item.fielderName}{item.fieldedByPosition ? ` at ${item.fieldedByPosition}` : ""} gives chase
                  </p>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
