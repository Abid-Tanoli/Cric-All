import React from "react";

export default function SquadList({ squads = [] }) {
  if (!squads.length) {
    return <p className="rounded-2xl bg-card p-8 text-center text-sm font-bold text-muted-foreground ring-1 ring-border">Squads are not available for this match.</p>;
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {squads.map((squad) => (
        <div key={squad.teamName} className="overflow-hidden rounded-2xl bg-card shadow-sm ring-1 ring-border">
          <div className="bg-link px-4 py-3 text-link-foreground">
            <h3 className="text-sm font-black capitalize">{squad.teamName}</h3>
            <p className="text-sm font-bold capitalize text-link">{squad.players.length} players</p>
          </div>
          <div className="divide-y divide-border">
            {squad.players.map((player, index) => (
              <div key={player.id || player.name || index} className="flex items-center justify-between px-4 py-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-background text-sm font-black text-muted-foreground">{index + 1}</span>
                  <span className="text-sm font-black text-foreground">{player.name}</span>
                </div>
                {player.role && <span className="text-sm font-bold capitalize text-muted-foreground">{player.role}</span>}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
