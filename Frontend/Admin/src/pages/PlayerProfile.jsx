import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../services/api";
import BattingPositionBadge from "@shared/components/BattingPositionBadge";
import { Icon } from "@shared/ui/icons";

const ROLE_COLORS = {
    Batsman: "bg-link/10 text-link border-link/30",
    Bowler: "bg-success/5 text-success border-success/40",
    "All-Rounder": "bg-link/10 text-link border-link/30",
    "Batting-All-Rounder": "bg-link/10 text-link border-link/30",
    "Bowling-All-Rounder": "bg-success/5 text-success border-success/40",
    "Wicket-Keeper": "bg-warning-soft text-warning-soft-foreground border-warning/40",
};

const ROLE_ICON = {
    Batsman: "bat",
    Bowler: "ball",
    "All-Rounder": "target",
    "Batting-All-Rounder": "t",
    "Bowling-All-Rounder": "all",
    "Wicket-Keeper": "glove",
};

export default function PlayerProfile() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [player, setPlayer] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchPlayer();
    }, [id]);

    const fetchPlayer = async () => {
        try {
            const res = await api.get(`/players/${id}`);
            setPlayer(res.data);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-muted p-6 lg:p-10 flex items-center justify-center">
                <div className="text-center">
                    <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-link border-t-transparent"></div>
                    <p className="mt-4 text-sm font-black text-muted-foreground capitalize">
                        Loading player...
                    </p>
                </div>
            </div>
        );
    }

    if (!player) {
        return (
            <div className="min-h-screen bg-muted p-6 lg:p-10 flex items-center justify-center">
                <p className="text-xl font-black text-muted-foreground">Player not found</p>
            </div>
        );
    }

    const bgColor = ROLE_COLORS[player.playingRole] || "bg-muted";
    const roleIcon = ROLE_ICON[player.playingRole] || "user";
    const battingStats = player.stats || {};
    const bowlingStats = player.stats || {};

    return (
        <div className="min-h-screen bg-muted p-6 lg:p-10">
            {/* Back Button */}
            <button
                onClick={() => navigate(-1)}
                className="mb-6 flex items-center gap-2 text-link hover:text-link font-bold transition-colors"
            >
                ← Back to Players
            </button>

            {/* Header */}
            <div className={`${bgColor} rounded-2xl shadow-xl p-8 mb-8 border-2`}>
                <div className="flex flex-col md:flex-row items-center gap-6">
                    {player.imageUrl ? (
                        <img
                            src={player.imageUrl}
                            alt={player.name}
                            className="w-32 h-32 rounded-full object-cover border-4 border-white shadow-lg"
                        />
                    ) : (
                        <div className="w-32 h-32 rounded-full bg-white/20 flex items-center justify-center text-5xl shadow-lg">
                            <Icon name={roleIcon} />
                        </div>
                    )}
                    <div className="text-center md:text-left">
                        <h1 className="text-4xl font-black text-foreground">{player.name}</h1>
                        <p className="mt-1 flex items-center justify-center gap-2 text-lg font-bold text-muted-foreground md:justify-start">
                            <span><Icon name={roleIcon} /> {player.playingRole}</span>
                            <BattingPositionBadge value={player.battingPosition} />
                        </p>
                        <p className="text-sm text-muted-foreground mt-1">
                            {player.battingStyle} • {player.bowlingStyle}
                        </p>
                    </div>
                </div>
            </div>

            {/* Info Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                <div className="bg-white rounded-xl shadow-lg p-4 text-center border border-border">
                    <p className="text-sm font-black text-muted-foreground">Team</p>
                    <p className="text-lg font-black text-foreground mt-1">
                        {player.team?.name || "Unassigned"}
                    </p>
                </div>
                <div className="bg-white rounded-xl shadow-lg p-4 text-center border border-border">
                    <p className="text-sm font-black text-muted-foreground">Campus</p>
                    <p className="text-lg font-black text-foreground mt-1">{player.Campus || "-"}</p>
                </div>
                <div className="bg-white rounded-xl shadow-lg p-4 text-center border border-border">
                    <p className="text-sm font-black text-muted-foreground">Matches</p>
                    <p className="text-lg font-black text-foreground mt-1">{battingStats.matches || 0}</p>
                </div>
                <div className="bg-white rounded-xl shadow-lg p-4 text-center border border-border">
                    <p className="text-sm font-black text-muted-foreground">Average</p>
                    <p className="text-lg font-black text-foreground mt-1">
                        {(battingStats.average || 0).toFixed(1)}
                    </p>
                </div>
            </div>

            {/* Batting Stats */}
            <div className="bg-white rounded-2xl shadow-xl border border-border p-6 mb-8">
                <h2 className="text-xl font-black text-foreground mb-4"><Icon name="bat" /> Batting statistics</h2>
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
                    {[
                        { label: "Runs", value: battingStats.runs || 0 },
                        { label: "Innings", value: battingStats.innings || 0 },
                        { label: "Average", value: (battingStats.average || 0).toFixed(2) },
                        { label: "Strike Rate", value: (battingStats.strikeRate || 0).toFixed(2) },
                        { label: "High Score", value: battingStats.highScore || 0 },
                        { label: "Not Outs", value: battingStats.notOuts || 0 },
                        { label: "50s / 100s", value: `${battingStats.fifties || 0} / ${battingStats.hundreds || 0}` },
                    ].map((stat) => (
                        <div key={stat.label} className="text-center p-4 bg-muted rounded-xl">
                            <p className="text-2xl font-black text-foreground">{stat.value}</p>
                            <p className="text-muted-foreground text-sm font-bold capitalize mt-1">{stat.label}</p>
                        </div>
                    ))}
                </div>
            </div>

            {/* Bowling Stats */}
            <div className="bg-white rounded-2xl shadow-xl border border-border p-6 mb-8">
                <h2 className="text-xl font-black text-foreground mb-4"><Icon name="ball" /> Bowling statistics</h2>
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
                    {[
                        { label: "Wickets", value: bowlingStats.wickets || 0 },
                        { label: "Economy", value: (bowlingStats.economy || 0).toFixed(2) },
                        { label: "Avg", value: (bowlingStats.bowlingAverage || 0).toFixed(2) },
                        { label: "Best", value: bowlingStats.bestBowling || "-" },
                        { label: "Dot Balls", value: bowlingStats.dotBalls || 0 },
                        { label: "4 Wickets", value: bowlingStats.fourWickets || 0 },
                        { label: "5 Wickets", value: bowlingStats.fiveWickets || 0 },
                    ].map((stat) => (
                        <div key={stat.label} className="text-center p-4 bg-muted rounded-xl">
                            <p className="text-2xl font-black text-foreground">{stat.value}</p>
                            <p className="text-muted-foreground text-sm font-bold capitalize mt-1">{stat.label}</p>
                        </div>
                    ))}
                </div>
            </div>

            {/* Playing Profile */}
            <div className="bg-white rounded-2xl shadow-xl border border-border p-6">
                <h2 className="text-xl font-black text-foreground mb-4"><Icon name="list" /> Playing profile</h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="flex items-center gap-4 p-4 bg-muted rounded-xl">
                        <span className="text-3xl"><Icon name="bat" /></span>
                        <div>
                            <p className="text-sm font-black text-muted-foreground">Batting Stance</p>
                            <p className="font-bold text-foreground">{player.battingStyle}</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-4 p-4 bg-muted rounded-xl">
                        <span className="text-3xl"><Icon name="ball" /></span>
                        <div>
                            <p className="text-sm font-black text-muted-foreground">Bowling Arm</p>
                            <p className="font-bold text-foreground">{player.bowlingStyle}</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-4 p-4 bg-muted rounded-xl">
                        <span className="text-3xl"><Icon name={roleIcon} /></span>
                        <div>
                            <p className="text-sm font-black text-muted-foreground">Playing Role</p>
                            <p className="font-bold text-foreground">{player.playingRole}</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
