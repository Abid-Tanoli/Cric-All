import { useRef } from "react";
import { toPng } from "html-to-image";
import { inningsOfTeam } from "../utils/matchHelpers";

const MatchSummaryCard = ({ match }) => {
  const cardRef = useRef(null);

  if (!match) return null;

  const team1 = match.teams?.[0];
  const team2 = match.teams?.[1];
  // Innings are in batting order, which is not always the order of teams.
  const inn1 = inningsOfTeam(match, team1, 0);
  const inn2 = inningsOfTeam(match, team2, 1);
  const result = match.result;

  const handleDownload = async () => {
    if (!cardRef.current) return;
    try {
      const dataUrl = await toPng(cardRef.current, {
        quality: 1,
        pixelRatio: 2,
        backgroundColor: "var(--cric-accent)",
      });
      const link = document.createElement("a");
      link.download = `match-summary-${match._id || "card"}.png`;
      link.href = dataUrl;
      link.click();
    } catch {}
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${team1?.name || "Team1"} vs ${team2?.name || "Team2"}`,
          text: result?.description || "Match summary",
          url: window.location.href,
        });
      } catch {}
    } else {
      handleDownload();
    }
  };

  const getShortName = (team) => team?.shortName || team?.name || "?";
  const getLogo = (team) => team?.logo || "";

  return (
    <div>
      {/* Hidden card for image export */}
      <div
        ref={cardRef}
        style={{
          width: "600px",
          padding: "32px",
          // An exported image: fixed route B colours, no CSS variables (Night Ink card,
          // Tape Yellow scores, white text 15.9:1, secondary text #c3cbe0 9.8:1).
          background: "#14213d",
          borderRadius: "24px",
          color: "white",
          fontFamily: "'Atkinson Hyperlegible Next Variable', system-ui, sans-serif",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: "-40px",
            right: "-40px",
            width: "200px",
            height: "200px",
            borderRadius: "50%",
            background: "rgba(255,194,14,0.08)",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: "-60px",
            left: "-60px",
            width: "300px",
            height: "300px",
            borderRadius: "50%",
            background: "rgba(31,79,209,0.12)",
          }}
        />

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "24px" }}>
          <div style={{ fontSize: "14px", fontWeight: 700, color: "#ffc20e" }}>
            Match Summary
          </div>
          <div style={{ fontSize: "14px", fontWeight: 700, color: "#c3cbe0" }}>
            CricAll
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "28px" }}>
          <div style={{ textAlign: "center", flex: 1 }}>
            {getLogo(team1) && (
              <img src={getLogo(team1)} alt="" width={48} height={48} style={{ width: "48px", height: "48px", borderRadius: "50%", margin: "0 auto 8px", objectFit: "contain" }} />
            )}
            <div style={{ fontSize: "16px", fontWeight: 700 }}>{getShortName(team1)}</div>
            {inn1 && (
              <div style={{ fontSize: "32px", fontWeight: 800, fontFamily: "'Barlow Semi Condensed', system-ui, sans-serif", fontVariantNumeric: "tabular-nums", color: "#ffc20e", marginTop: "4px" }}>
                {inn1.runs}/{inn1.wickets}
              </div>
            )}
            {inn1 && (
              <div style={{ fontSize: "14px", color: "#c3cbe0", marginTop: "2px" }}>
                {inn1.overs}.{inn1.balls % 6} ov
              </div>
            )}
          </div>

          <div style={{ padding: "0 16px", textAlign: "center" }}>
            <div style={{ fontSize: "14px", fontWeight: 700, color: "#ffc20e" }}>VS</div>
            <div style={{ width: "40px", height: "2px", background: "#ffc20e", margin: "8px auto" }} />
            {match.matchType && (
              <div style={{ fontSize: "14px", fontWeight: 700, color: "#c3cbe0" }}>
                {match.matchType}
              </div>
            )}
          </div>

          <div style={{ textAlign: "center", flex: 1 }}>
            {getLogo(team2) && (
              <img src={getLogo(team2)} alt="" width={48} height={48} style={{ width: "48px", height: "48px", borderRadius: "50%", margin: "0 auto 8px", objectFit: "contain" }} />
            )}
            <div style={{ fontSize: "16px", fontWeight: 700 }}>{getShortName(team2)}</div>
            {inn2 && (
              <div style={{ fontSize: "32px", fontWeight: 800, fontFamily: "'Barlow Semi Condensed', system-ui, sans-serif", fontVariantNumeric: "tabular-nums", color: "#ffc20e", marginTop: "4px" }}>
                {inn2.runs}/{inn2.wickets}
              </div>
            )}
            {inn2 && (
              <div style={{ fontSize: "14px", color: "#c3cbe0", marginTop: "2px" }}>
                {inn2.overs}.{inn2.balls % 6} ov
              </div>
            )}
          </div>
        </div>

        {result && (
          <div
            style={{
              background: "rgba(255,194,14,0.12)",
              border: "1px solid rgba(255,194,14,0.45)",
              borderRadius: "12px",
              padding: "12px 16px",
              textAlign: "center",
              marginBottom: "16px",
            }}
          >
            <div style={{ fontSize: "16px", fontWeight: 700, color: "#ffc20e" }}>{result.description}</div>
          </div>
        )}

        {match.manOfMatch && (
          <div style={{ display: "flex", alignItems: "center", gap: "10px", justifyContent: "center" }}>
            <div
              style={{
                width: "32px",
                height: "32px",
                borderRadius: "50%",
                background: "#ffc20e",
                color: "#14213d",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "14px",
                fontWeight: 700,
              }}
            >
              {match.manOfMatch.name?.charAt(0) || "M"}
            </div>
            <div>
              <div style={{ fontSize: "14px", fontWeight: 700, color: "#c3cbe0" }}>
                Player of the Match
              </div>
              <div style={{ fontSize: "14px", fontWeight: 700 }}>{match.manOfMatch.name}</div>
            </div>
          </div>
        )}

        <div style={{ marginTop: "20px", paddingTop: "16px", borderTop: "1px solid rgba(255,255,255,0.1)", textAlign: "center" }}>
          <div style={{ fontSize: "14px", color: "#c3cbe0" }}>
            {match.venue} &bull; {match.startAt ? new Date(match.startAt).toLocaleDateString("en-GB") : ""}
          </div>
        </div>
      </div>

      {/* Action buttons */}
      <div className="flex gap-3 mt-4">
        <button
          onClick={handleShare}
          className="px-6 py-3 bg-cric-accent text-cric-on-accent rounded-2xl font-black capitalize text-sm hover:bg-cric-accent/90 transition-all shadow-xl shadow-cric-accent/20 flex items-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
          </svg>
          Share Match Card
        </button>
        <button
          onClick={handleDownload}
          className="px-6 py-3 bg-card text-foreground rounded-2xl font-black text-sm hover:bg-accent transition-all border border-border flex items-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
          </svg>
          Download Image
        </button>
      </div>
    </div>
  );
};

export default MatchSummaryCard;
