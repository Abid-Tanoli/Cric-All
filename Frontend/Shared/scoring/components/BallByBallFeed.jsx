import React, { useRef, useEffect, useState } from "react";
import { orderedBallsForDisplay } from "../../../Shared/components/RecentBallsStrip.jsx";
import { ballChipText, ballResultPhrase } from "../utils/plainCommentary";

// Ball notation badge
function BallBadge({ ball, small = false }) {
    const isWicket = ball.isWicket || ball.wicketCancelled;
    const isLegBye = ball.isLegBye;
    const isBye = ball.isBye;
    const notation = ballChipText(ball);

    const isFour = ball.runs === 4 && !ball.isWide && !ball.isNoBall && !ball.isWicket && !isLegBye && !isBye;
    const isSix = ball.runs === 6 && !ball.isWide && !ball.isNoBall && !ball.isWicket && !isLegBye && !isBye;
    const isWide = ball.isWide;
    const isNoBall = ball.isNoBall;

    const base = small ? "w-7 h-7 text-sm" : "w-9 h-9 text-sm";
    const color = ball.wicketCancelled
        ? "bg-primary text-primary-foreground ring-2 ring-destructive"
        : isWicket
            ? "bg-destructive text-destructive-foreground"
            : isSix ? "bg-ball-six text-ball-six-foreground"
                : isFour ? "bg-link text-link-foreground shadow-cric-accent/40"
                    : (isWide || isNoBall || isLegBye || isBye) ? "bg-primary text-primary-foreground"
                        : "bg-white/10 text-muted-foreground shadow-white/5";

    return (
        <div className={`${base} ${color} rounded-lg flex items-center justify-center font-bold shrink-0`}>
            {notation}
        </div>
    );
}

// Format over.ball string (e.g. ball 9 → "1.3")
function fmtOver(totalBalls) {
    const over = Math.floor((totalBalls - 1) / 6);
    const ball = ((totalBalls - 1) % 6) + 1;
    return `${over}.${ball}`;
}

// Header for one ball
function BallHeader({ ball, overNum, ballNum, onEdit }) {
    const typeLabel = ballResultPhrase(ball);

    return (
        <div className="flex items-center gap-3 group">
            <BallBadge ball={ball} />
            <div className="flex-1 min-w-0">
                <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="text-foreground font-bold text-sm leading-tight">
                        {overNum}.{ballNum} {ball.bowlerName || 'Bowler'} to {ball.batsmanName || 'Batsman'}, {typeLabel}
                    </span>
                </div>
            </div>
            {onEdit && (
                <button
                    onClick={() => onEdit(ball)}
                    className="opacity-0 group-hover:opacity-100 text-sm font-bold text-muted-foreground hover:text-link border border-white/5 hover:border-link/50 px-3 py-1 rounded-full capitalize transition-colors shrink-0"
                >
                    Edit
                </button>
            )}
        </div>
    );
}

// Over block - CricAll style
function OverBlock({ over, balls, onEdit, showReadMore, onReadMore, allPlayers, basicCommentary = false }) {
    const overRuns = over.runsScored ?? balls.reduce((s, b) => s + (b.runs || 0) + (b.isWide ? 1 : 0) + (b.isNoBall ? 1 : 0), 0);
    const overWickets = over.wickets ?? balls.filter(b => b.isWicket).length;
    const bowlerName = over.bowlerName || balls[0]?.bowlerName || "Bowler";

    const sortedBalls = orderedBallsForDisplay(balls);

    return (
        <div className="border-l-2 border-white/5 pl-4">
            {/* Over Header Summary */}
            <div className="bg-black/30 rounded-xl p-4 mb-3 border border-white/5">
                <div className="flex justify-between items-start flex-wrap gap-2">
                    <div>
                        <span className="text-link font-bold text-base">Over {over.overNumber + 1}</span>
                        <span className="text-muted-foreground text-sm ml-3">
                            {overRuns} run{overRuns !== 1 ? "s" : ""}
                            {overWickets > 0 && <span className="text-destructive"> | {overWickets} wkt{overWickets !== 1 ? "s" : ""}</span>}
                        </span>
                    </div>
                    <div className="text-right text-sm text-muted-foreground font-bold capitalize">
                        {bowlerName}
                    </div>
                </div>
                {over.summary && (
                    <p className="text-muted-foreground text-sm mt-2 leading-relaxed border-t border-white/5 pt-2">
                        {over.summary}
                    </p>
                )}
                {/* Mini wagon-wheel for this over */}
                <div className="flex gap-1.5 mt-2 flex-wrap">
                    {orderedBallsForDisplay(balls).map((b, i) => (
                        <BallBadge key={i} ball={b} small />
                    ))}
                </div>
            </div>

            {/* Ball-by-ball (newest to oldest) */}
            <div className="space-y-3">
                {sortedBalls.map((ball, idx) => (
                    <div key={idx} className={`p-3 rounded-xl transition-colors ${ball.isWicket ? "bg-destructive/20 border border-destructive/10" : "hover:bg-white/2"}`}>
                        <BallHeader
                            ball={ball}
                            overNum={over.overNumber}
                            ballNum={ball.displayBallNumber || ball.ballNumber}
                            onEdit={onEdit}
                        />
                        {ball.wicketCancelled && (
                            <div className="ml-12 mt-2 flex gap-2">
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-sm font-bold bg-destructive/10 text-destructive">Wicket cancelled</span>
                            </div>
                        )}
                        {ball.freeHitNext && (
                            <div className="ml-12 mt-1 flex gap-2">
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-sm font-bold bg-link/10 text-link">Free Hit next</span>
                            </div>
                        )}
                        {/* AI off: the plain line above is the whole commentary,
                            built by the shared helper. AI on: stored vivid text. */}
                        {!basicCommentary && (ball.vividCommentary || ball.commentary) && (
                            <div className="ml-12 mt-2">
                                <p className="text-sm text-muted-foreground leading-relaxed">
                                    {ball.vividCommentary || ball.commentary}
                                </p>
                            </div>
                        )}
                    </div>
                ))}
            </div>

            {showReadMore && (
                <button
                    onClick={onReadMore}
                    className="mt-3 text-sm font-bold text-link capitalize hover:underline"
                >
                    Read full commentary →
                </button>
            )}
        </div>
    );
}

// Edit Ball Modal
// How a batter can be out, as scoring saves it. Older balls may hold the
// spaced names ("run out"), which mean the same thing.
const WICKET_CHOICES = [
    { value: "bowled", label: "Bowled" },
    { value: "caught", label: "Caught" },
    { value: "lbw", label: "LBW" },
    { value: "runOut", label: "Run out" },
    { value: "stumped", label: "Stumped" },
    { value: "hitWicket", label: "Hit wicket" },
];
const WICKET_ALIASES = { "run out": "runOut", run_out: "runOut", "hit wicket": "hitWicket", hit_wicket: "hitWicket" };
const wicketChoice = (type) => WICKET_ALIASES[String(type || "").toLowerCase()] || type || "";
const playerId = (player) => String(player?._id || player || "");
// The non-striker can be run out, but only the batter on strike can be caught,
// bowled and so on (the server refuses that in an edit too).
const isNonStrikerOut = (ball) => !!ball.isWicket && !!playerId(ball.dismissedPlayer)
    && playerId(ball.dismissedPlayer) !== playerId(ball.batsmanOnStrike);
// A rarer way out (retired out, obstructing the field) stays a choice, so an
// edit to the runs does not lose it.
const wicketOptions = (current, nonStrikerOut) => {
    const choices = nonStrikerOut
        ? WICKET_CHOICES.filter((c) => c.value === "runOut" || c.value === current)
        : WICKET_CHOICES;
    return current && !choices.some((c) => c.value === current)
        ? [...choices, { value: current, label: current }]
        : choices;
};

export function EditBallModal({ ball, overNum, ballNum, displayBallNum, onSave, onClose }) {
    const initialRuns = ball.isWide
        ? Math.max(0, (ball.extraRuns || 1) - 1)
        : ball.isBye || ball.isLegBye
            ? (ball.extraRuns || ball.runs || 0)
            : (ball.runs || 0);
    const [runs, setRuns] = useState(initialRuns);
    const [extra, setExtra] = useState(ball.isWide ? "WIDE" : ball.isNoBall ? "NO BALL" : ball.isBye ? "BYE" : ball.isLegBye ? "LEG BYE" : "");
    // A wicket stays a wicket here: Undo adds or takes one away (the server
    // refuses it in an edit), so only how a batter was out can change.
    const savedWicket = ball.isWicket ? wicketChoice(ball.wicketType) : "";
    const [wicket, setWicket] = useState(savedWicket);
    const nonStrikerOut = isNonStrikerOut(ball);
    const [commentary, setCommentary] = useState(ball.commentary ?? "");
    const [vividCommentary, setVividCommentary] = useState(ball.vividCommentary ?? "");
    const [saving, setSaving] = useState(false);

    const handleSave = async () => {
        setSaving(true);
        await onSave({
            overNumber: overNum,
            ballNumber: ballNum,
            runs,
            isWide: extra === "WIDE",
            isNoBall: extra === "NO BALL",
            isBye: extra === "BYE",
            isLegBye: extra === "LEG BYE",
            isWicket: !!ball.isWicket,
            wicketType: ball.isWicket ? wicket : "",
            wicketCancelled: false,
            freeHitNext: false,
            commentary,
            vividCommentary
        });
        setSaving(false);
        onClose();
    };

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
            <div className="bg-card text-card-foreground rounded-[2.5rem] border border-border p-8 w-full max-w-lg my-auto">
                <div className="flex justify-between items-center mb-6">
                    <h3 className="text-2xl font-bold font-raj capitalize text-foreground">
                        Edit Ball {overNum}.{displayBallNum || ballNum}
                    </h3>
                    <button onClick={onClose} className="w-10 h-10 rounded-full bg-muted flex items-center justify-center hover:bg-destructive hover:text-destructive-foreground transition-colors">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M18 6L6 18M6 6l12 12" /></svg>
                    </button>
                </div>

                <div className="space-y-6">
                    {/* Runs & Extras */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="text-sm font-bold text-muted-foreground mb-2 block">Runs</label>
                            <select aria-label="Runs" value={runs} onChange={e => setRuns(Number(e.target.value))} className="w-full bg-background border border-input rounded-xl p-3 text-foreground font-bold outline-none">
                                {[0, 1, 2, 3, 4, 5, 6].map(r => <option key={r} value={r} className="bg-card">{r}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="text-sm font-bold text-muted-foreground mb-2 block">Extra</label>
                            <select aria-label="Extra" value={extra} onChange={e => setExtra(e.target.value)} className="w-full bg-background border border-input rounded-xl p-3 text-foreground font-bold outline-none capitalize">
                                {["", "WIDE", "NO BALL", "BYE", "LEG BYE"].map(e => <option key={e} value={e} className="bg-card">{{ WIDE: "Wide", "NO BALL": "No ball", BYE: "Bye", "LEG BYE": "Leg bye" }[e] || "None"}</option>)}
                            </select>
                        </div>
                    </div>

                    {/* Wicket: how the batter was out; Undo adds or takes away a wicket */}
                    <div>
                        {ball.isWicket ? (
                            <>
                                <label className="text-sm font-bold text-muted-foreground mb-2 block">Wicket</label>
                                <select aria-label="Wicket" value={wicket} onChange={e => setWicket(e.target.value)} className="w-full bg-background border border-input rounded-xl p-3 text-foreground font-bold outline-none">
                                    {wicketOptions(savedWicket, nonStrikerOut).map(w => <option key={w.value} value={w.value} className="bg-card">{w.label}</option>)}
                                </select>
                            </>
                        ) : (
                            <p className="text-sm font-bold text-muted-foreground mb-2">Wicket</p>
                        )}
                        <p className="mt-2 text-sm text-muted-foreground">
                            {nonStrikerOut && "The non-striker was out, so this cannot be caught, bowled, LBW, stumped or hit wicket. "}
                            {ball.isWicket
                                ? nonStrikerOut
                                    ? "To change who was out or take the wicket away, undo back to this ball and score it again."
                                    : "To take this wicket away, undo back to this ball and score it again."
                                : "No wicket. To add a wicket, undo back to this ball and score it again."}
                        </p>
                    </div>

                    {/* Commentary Fields */}
                    <div>
                        <label className="text-sm font-bold text-muted-foreground mb-2 block">Broadcast Line (Main)</label>
                        <textarea
                            value={commentary}
                            onChange={e => setCommentary(e.target.value)}
                            rows={2}
                            placeholder="Bowler to Batsman, Result..."
                            className="w-full bg-background border border-input rounded-xl p-4 text-foreground text-sm outline-none focus:border-ring transition-colors resize-none"
                        />
                    </div>

                    <div>
                        <label className="text-sm font-bold text-muted-foreground mb-2 block">Technical Analysis (Next line)</label>
                        <textarea
                            value={vividCommentary}
                            onChange={e => setVividCommentary(e.target.value)}
                            rows={3}
                            placeholder="Detailed technical description here..."
                            className="w-full bg-background border border-input rounded-xl p-4 text-foreground text-sm outline-none focus:border-ring transition-colors resize-none"
                        />
                    </div>

                    <button
                        onClick={handleSave}
                        disabled={saving}
                        className="w-full py-5 rounded-xl bg-primary text-primary-foreground font-bold font-raj text-xl capitalize transition-colors disabled:opacity-50"
                    >
                        {saving ? "Saving..." : "Update Ball & Commentary"}
                    </button>
                </div>
            </div>
        </div>
    );
}

// ─── MAIN COMPONENT ───────────────────────────────────────────────────────────

const BallByBallFeed = React.memo(function BallByBallFeed({ history = [], overs = [], onEdit, onSwitchTab, compact = false, basicCommentary = false }) {
    const scrollRef = useRef(null);
    const [editingBall, setEditingBall] = useState(null);

    useEffect(() => {
        if (scrollRef.current && !compact) {
            scrollRef.current.scrollTop = 0;
        }
    }, [history]);

    if (!history || history.length === 0) {
        return (
            <div className="text-center py-12 text-muted-foreground text-sm">
                Waiting for the first ball...
            </div>
        );
    }

    // Group history into overs
    const groupedOvers = {};
    history.forEach(ball => {
        const overNum = ball.overNumber ?? Math.floor((ball.ballNumber - 1) / 6);
        if (!groupedOvers[overNum]) groupedOvers[overNum] = { overNumber: overNum, balls: [] };
        groupedOvers[overNum].balls.push(ball);
    });

    // Match over summaries from overs prop
    overs.forEach(ov => {
        if (groupedOvers[ov.overNumber]) {
            groupedOvers[ov.overNumber].summary = ov.summary;
            groupedOvers[ov.overNumber].runsScored = ov.runsScored;
            groupedOvers[ov.overNumber].wickets = ov.wickets;
            groupedOvers[ov.overNumber].bowlerName = ov.bowlerName;
        }
    });

    // Sort overs newest first
    let sortedOvers = Object.values(groupedOvers).sort((a, b) => b.overNumber - a.overNumber);

    // If compact (like on the live page), only show the last 4 overs as requested
    if (compact) {
        sortedOvers = sortedOvers.slice(0, 4);
    }

    const handleEdit = (ball) => {
        setEditingBall(ball);
    };

    return (
        <div ref={scrollRef} className="space-y-8">
            {sortedOvers.map((over, idx) => (
                <OverBlock
                    key={over.overNumber}
                    over={over}
                    balls={over.balls}
                    onEdit={onEdit ? handleEdit : null}
                    showReadMore={!compact && idx === 2}
                    onReadMore={() => onSwitchTab && onSwitchTab("commentary")}
                    basicCommentary={basicCommentary}
                />
            ))}

            {editingBall && onEdit && (
                <EditBallModal
                    ball={editingBall}
                    overNum={editingBall.overNumber ?? Math.floor((editingBall.ballNumber - 1) / 6)}
                    ballNum={editingBall.rawBallNumber || editingBall.ballNumber}
                    displayBallNum={editingBall.displayBallNumber || editingBall.ballNumber}
                    onSave={async (data) => {
                        await onEdit({ ...editingBall, ...data });
                    }}
                    onClose={() => setEditingBall(null)}
                />
            )}
        </div>
    );
});

export default BallByBallFeed;
