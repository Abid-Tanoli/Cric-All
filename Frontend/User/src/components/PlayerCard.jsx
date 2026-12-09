import React from "react";
import { Link } from "react-router-dom";
import { battingPositionLabel } from "@shared/battingPositions.js";
import { EntityCard } from "@shared/ui/patterns";

// playingRole is the field the app saves; `role` is free text older records carry.
export const playerRoleOf = (player) => player?.playingRole || player?.role || "";

/**
 * One player in the Players grid: the whole card opens the profile. Photo or
 * initials, role and batting position, team, and two career numbers on the
 * card colour (no coloured tiles, no shadow).
 */
const PlayerCard = ({ player }) => {
  const role = playerRoleOf(player) || "Player";
  const position = battingPositionLabel(player.battingPosition);
  const team = player.team?.name || (typeof player.team === "string" ? player.team : "") || "No team yet";
  return (
    <EntityCard
      as={Link}
      to={`/players/${player._id}`}
      className="w-full"
      title={player.name}
      subtitle={[role, position].filter(Boolean).join(" · ")}
      logo={player.imageUrl}
      meta={[{ label: team, icon: "shield" }]}
    >
      <dl className="grid grid-cols-2 gap-3 border-t border-border pt-3">
        <div>
          <dt className="text-sm text-muted-foreground">Career runs</dt>
          <dd className="font-display text-title-card font-bold tabular-nums">{player.stats?.runs || 0}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Wickets</dt>
          <dd className="font-display text-title-card font-bold tabular-nums">{player.stats?.wickets || 0}</dd>
        </div>
      </dl>
    </EntityCard>
  );
};

export default PlayerCard;
