import { idOf, playerName } from "../utils/matchHelpers";
import BattingPositionBadge from "@shared/components/BattingPositionBadge";

export default function SquadSection({ title, players: squadPlayers, allPlayers, muted = false }) {
  return (
    <div className="border-t border-border bg-background/50 px-3 sm:px-4 py-2 sm:py-3">
      <h4 className="text-sm sm:text-sm font-black capitalize text-muted-foreground">{title}</h4>
      <div className="mt-1.5 sm:mt-2 grid gap-1.5 sm:gap-2 grid-cols-1 sm:grid-cols-2">
        {squadPlayers.map((player) => (
          <div key={idOf(player)} className={`flex items-center justify-between rounded-lg px-2 sm:px-3 py-1.5 sm:py-2 text-sm sm:text-sm ${muted ? "bg-card text-foreground" : "bg-background text-foreground"}`}>
            <span className="font-bold truncate min-w-0">{playerName(player, allPlayers)}</span>
            <span className="ml-2 flex shrink-0 items-center gap-1 text-sm sm:text-sm font-bold capitalize text-muted-foreground">
              <span>{player?.playingRole || player?.role || "Player"}</span>
              <BattingPositionBadge value={player?.battingPosition} />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
