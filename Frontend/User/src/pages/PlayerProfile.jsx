import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { api } from "../services/api";
import FormTracker from "../components/FormTracker";
import SafeImage from "../../../Shared/components/SafeImage.jsx";
import { featureFlags } from "../config/features";
import { useCommunityConfig } from "../community/CommunityConfigContext";
import PostsTab from "../community/PostsTab";
import ShareMenu from "../community/ShareMenu";
import BattingPositionBadge from "@shared/components/BattingPositionBadge";
import { battingPositionLabel } from "@shared/battingPositions";
import { Badge, Button, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@shared/ui/shadcn";
import {
  DetailLayout,
  DetailTabs,
  EmptyState,
  EntityHeader,
  SectionHeader,
  StatGrid,
  StatTile,
} from "@shared/ui/patterns";
import { Icon, hasIcon } from "@shared/ui/icons";
import AdSlot from "../components/ads/AdSlot";

const formatBalls = (balls) => `${Math.floor((balls || 0) / 6)}.${(balls || 0) % 6}`;

/** A titled block: a section heading, then a bordered box. */
function Panel({ title, action, children, flush = false }) {
  return (
    <section className="space-y-3">
      <SectionHeader title={title} action={action} />
      <div className={flush ? "overflow-hidden rounded-xl border border-border bg-card" : "rounded-xl border border-border bg-card p-4"}>
        {children}
      </div>
    </section>
  );
}

/** Label-value rows (career figures, player info). */
function Facts({ rows }) {
  return (
    <dl className="divide-y divide-border">
      {rows.map(([label, value, to]) => (
        <div key={label} className="flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="text-right font-semibold tabular-nums text-foreground">
            {to ? (
              <Link to={to} className="text-link hover:underline">
                {value}
              </Link>
            ) : (
              value
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** W / L as a word-sized badge; the letter carries the meaning. */
function ResultBadge({ result }) {
  if (result === "W") return <Badge variant="success">W</Badge>;
  if (result === "L") return <Badge variant="destructive">L</Badge>;
  return <span className="text-muted-foreground">{result || "-"}</span>;
}

export default function PlayerProfile() {
  const { playerId } = useParams();
  const [player, setPlayer] = useState(null);
  const [recentMatches, setRecentMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("overview");
  const { enabled: communityEnabled } = useCommunityConfig();

  useEffect(() => {
    loadPlayer();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playerId]);

  const loadPlayer = async () => {
    try {
      const res = await api.get(`/players/${playerId}`);
      setPlayer(res.data);
      try {
        const matchRes = await api.get(`/players/${playerId}/matches`);
        setRecentMatches(Array.isArray(matchRes.data) ? matchRes.data : matchRes.data?.matches || []);
      } catch {
        // The match log is extra: the profile still shows without it.
      }
    } catch (e) {
      console.error("Failed to fetch player:", e);
    }
    setLoading(false);
  };

  if (loading) {
    return (
      <div className="page-container py-16 text-center text-muted-foreground" role="status">
        Loading profile...
      </div>
    );
  }

  if (!player) {
    return (
      <div className="page-container py-10">
        <EmptyState
          icon="user"
          title="Player not found"
          description="The link may be old, or the player was removed."
          action={
            <Button asChild variant="outline">
              <Link to="/players">Browse players</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const stats = player.stats || {};
  const playingRole = player.playingRole || player.role || "Player";
  const battingStyle = player.battingStyle || player.battingHand || "Right-hand bat";
  const bowlingStyle = player.bowlingStyle || player.bowlingArm || "Right-arm medium";
  const age = player.age
    ? `${player.age} years`
    : player.dateOfBirth
      ? `${new Date().getFullYear() - new Date(player.dateOfBirth).getFullYear()} years`
      : "N/A";
  const dob = player.dateOfBirth ? new Date(player.dateOfBirth).toLocaleDateString("en-GB") : "N/A";
  const nationality = player.nationality || player.country || "N/A";

  const battingAverage =
    stats.innings > 0 && stats.innings - (stats.notOuts || 0) > 0
      ? (stats.runs / (stats.innings - (stats.notOuts || 0))).toFixed(2)
      : "0.00";
  const bowlingAverage = stats.wickets > 0 ? ((stats.runsConceded || 0) / stats.wickets).toFixed(2) : "0.00";

  const mine = (list) =>
    Array.isArray(list) ? list.find((b) => b.player?._id === playerId || b.player === playerId) : list;
  const resultFor = (m) =>
    m.resultForPlayer ||
    (m.result?.winner === player.team?._id || m.result?.winner === player.team ? "W" : m.status === "completed" ? "L" : "-");

  const tabs = [
    { value: "overview", label: "Overview" },
    { value: "batting", label: "Batting" },
    { value: "bowling", label: "Bowling" },
    { value: "fielding", label: "Fielding" },
    { value: "matches", label: "Match log" },
    { value: "info", label: "Info" },
    ...(communityEnabled ? [{ value: "posts", label: "Posts" }] : []),
  ];

  const socialLinks =
    player.privacy?.socialLinks !== "hidden"
      ? [
          ["facebook", "Facebook"],
          ["instagram", "Instagram"],
          ["twitter", "X"],
          ["youtube", "YouTube"],
          ["whatsapp", "WhatsApp"],
        ].filter(([key]) => player.socialLinks?.[key])
      : [];

  const detailsRail = (
    <Panel title="Player details">
      <Facts
        rows={[
          ["Batting", battingStyle],
          ["Bowling", bowlingStyle],
          ["Age", age],
          ["Date of birth", dob],
          ["Nationality", nationality],
          ["Team", player.team?.name || "Free agent", player.team?._id ? `/teams/${player.team._id}` : null],
        ]}
      />
    </Panel>
  );

  return (
    <div className="page-container space-y-5 pb-10 pt-4">
      <EntityHeader
        name={player.name}
        logo={player.imageUrl}
        kicker={playingRole}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <BattingPositionBadge value={player.battingPosition} />
            {player.team ? (
              <Link to={`/teams/${player.team._id}`} className="font-semibold text-link hover:underline">
                {player.team.name || player.team.shortName}
              </Link>
            ) : null}
          </span>
        }
        actions={
          <>
            {featureFlags().comparison && (
              <Button asChild variant="outline">
                <Link to={`/compare?p1=${playerId}`}>
                  <Icon name="swap" />
                  Compare
                </Link>
              </Button>
            )}
            <ShareMenu kind="player" id={playerId} title={`${player.name} on CricAll`} variant="outline" />
          </>
        }
      />

      <StatGrid label="Career">
        <StatTile label="Runs" value={stats.runs || 0} />
        <StatTile label="Wickets" value={stats.wickets || 0} />
        <StatTile label="Strike rate" value={stats.strikeRate || "0.00"} />
        <StatTile label="Economy" value={stats.economy || "0.00"} />
      </StatGrid>

      {Array.isArray(stats.teamsPlayedFor) && stats.teamsPlayedFor.length > 1 && (
        <p className="text-sm text-muted-foreground">
          Most recent match team: <span className="font-semibold text-foreground">{stats.team}</span>. Also played for{" "}
          {stats.teamsPlayedFor
            .slice(1)
            .map((t) => t.name)
            .filter(Boolean)
            .join(", ")}
          .
        </p>
      )}

      {/* Z2 (§7): after the stat tiles; Z4 in the rail from 1280px. */}
      <AdSlot />

      <DetailTabs label="Player sections" tabs={tabs} value={activeTab} onValueChange={setActiveTab}>
        {activeTab === "overview" && (
          <DetailLayout rail={detailsRail} railAd={<AdSlot zone="rail" />} railLabel="Player details">
            {player.bio && (
              <Panel title="About">
                <p className="max-w-prose text-foreground">{player.bio}</p>
              </Panel>
            )}

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <Panel title="Batting career">
                <Facts
                  rows={[
                    ["Matches", stats.matches || 0],
                    ["Innings", stats.innings || 0],
                    ["Not outs", stats.notOuts || 0],
                    ["Runs", stats.runs || 0],
                    ["Average", battingAverage],
                    ["Strike rate", stats.strikeRate || "0.00"],
                    ["High score", stats.highScore || "0"],
                    ["100s / 50s", `${stats.hundreds || 0} / ${stats.fifties || 0}`],
                    ["4s / 6s", `${stats.fours || 0} / ${stats.sixes || 0}`],
                  ]}
                />
              </Panel>
              <Panel title="Bowling career">
                <Facts
                  rows={[
                    ["Innings", stats.bowlingInnings || stats.innings || 0],
                    ["Overs", formatBalls(stats.balls)],
                    ["Runs conceded", stats.runsConceded || 0],
                    ["Wickets", stats.wickets || 0],
                    ["Average", bowlingAverage],
                    ["Economy", stats.economy || "0.00"],
                    ["Best bowling", stats.bestBowling || "0/0"],
                    ["4-wicket hauls", stats.fourWickets || 0],
                    ["5-wicket hauls", stats.fiveWickets || 0],
                  ]}
                />
              </Panel>
            </div>

            <FormTracker recentMatches={recentMatches} playerId={playerId} />

            {recentMatches.length > 0 && (
              <Panel
                title="Recent performances"
                action={<span className="text-sm text-muted-foreground">Last {recentMatches.length} matches</span>}
                flush
              >
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Match</TableHead>
                      <TableHead className="text-center">Runs</TableHead>
                      <TableHead className="text-center">BF</TableHead>
                      <TableHead className="text-center">SR</TableHead>
                      <TableHead className="text-center">Wkts</TableHead>
                      <TableHead className="text-center">Econ</TableHead>
                      <TableHead className="text-center">Ct</TableHead>
                      <TableHead className="text-center">Result</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentMatches.slice(0, 10).map((m) => {
                      const myBat = mine(m.batting);
                      const myBowl = mine(m.bowling);
                      const myField = m.fielding || null;
                      return (
                        <TableRow key={m._id}>
                          <TableCell>
                            <Link to={`/match/${m._id}`} className="block max-w-44 truncate font-semibold text-link hover:underline">
                              {m.teams?.map((t) => t.shortName || t.name).join(" vs ") || m.title}
                            </Link>
                          </TableCell>
                          <TableCell className="text-center font-semibold tabular-nums">{myBat?.runs ?? "-"}</TableCell>
                          <TableCell className="text-center tabular-nums text-muted-foreground">{myBat?.ballsFaced ?? "-"}</TableCell>
                          <TableCell className="text-center tabular-nums text-muted-foreground">
                            {myBat?.ballsFaced ? ((myBat.runs / myBat.ballsFaced) * 100).toFixed(1) : "-"}
                          </TableCell>
                          <TableCell className="text-center font-semibold tabular-nums">{myBowl?.wickets ?? "-"}</TableCell>
                          <TableCell className="text-center tabular-nums text-muted-foreground">
                            {myBowl?.balls ? ((myBowl.runs || 0) / (myBowl.balls / 6)).toFixed(1) : "-"}
                          </TableCell>
                          <TableCell className="text-center tabular-nums text-muted-foreground">{myField?.catches ?? "-"}</TableCell>
                          <TableCell className="text-center">
                            <ResultBadge result={resultFor(m)} />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </Panel>
            )}

            {socialLinks.length > 0 && (
              <Panel title="Connect">
                <ul className="flex flex-wrap gap-2" aria-label="Social links">
                  {socialLinks.map(([key, label]) => (
                    <li key={key}>
                      <Button asChild variant="outline" size="sm">
                        <a href={player.socialLinks[key]} target="_blank" rel="noopener noreferrer">
                          {hasIcon(key) ? <Icon name={key} /> : null}
                          {label}
                        </a>
                      </Button>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}

            {player.gallery && player.gallery.some((g) => g.url) && (
              <Panel title="Gallery">
                <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  {player.gallery.map((g, i) =>
                    g.url ? (
                      <li key={i}>
                        <a href={g.url} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-lg border border-border">
                          <SafeImage src={g.url} alt={g.caption || "Player photo"} className="h-32 w-full object-cover" />
                          {g.caption && <span className="block truncate px-2 py-1 text-sm text-muted-foreground">{g.caption}</span>}
                        </a>
                      </li>
                    ) : null,
                  )}
                </ul>
              </Panel>
            )}

            {player.videos && player.videos.some((v) => v.url) && (
              <Panel title="Videos" flush>
                <ul className="divide-y divide-border">
                  {player.videos.map((v, i) =>
                    v.url ? (
                      <li key={i}>
                        <a href={v.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 px-4 py-3 hover:bg-accent">
                          <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-foreground">
                            <Icon name="play" />
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate font-semibold text-foreground">{v.title || "Watch video"}</span>
                            <span className="block truncate text-sm text-muted-foreground">{v.url}</span>
                          </span>
                        </a>
                      </li>
                    ) : null,
                  )}
                </ul>
              </Panel>
            )}
          </DetailLayout>
        )}

        {activeTab === "batting" && (
          <Panel title="Detailed batting stats" flush>
            <Table>
              <TableHeader>
                <TableRow>
                  {["Format", "Mat", "Inns", "NO", "Runs", "HS", "Ave", "SR", "100s", "50s", "4s", "6s"].map((h, i) => (
                    <TableHead key={h} className={i ? "text-center" : undefined}>
                      {h}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell className="font-semibold">Overall</TableCell>
                  {[
                    stats.matches || 0,
                    stats.innings || 0,
                    stats.notOuts || 0,
                    stats.runs || 0,
                    stats.highScore || "0",
                    battingAverage,
                    stats.strikeRate || "0.00",
                    stats.hundreds || 0,
                    stats.fifties || 0,
                    stats.fours || 0,
                    stats.sixes || 0,
                  ].map((value, i) => (
                    <TableCell key={i} className={`text-center tabular-nums ${i === 3 ? "font-semibold" : "text-muted-foreground"}`}>
                      {value}
                    </TableCell>
                  ))}
                </TableRow>
              </TableBody>
            </Table>
          </Panel>
        )}

        {activeTab === "bowling" && (
          <Panel title="Detailed bowling stats" flush>
            <Table>
              <TableHeader>
                <TableRow>
                  {["Format", "Mat", "Inns", "Overs", "Runs", "Wkts", "BBI", "Ave", "Econ", "SR", "4w", "5w"].map((h, i) => (
                    <TableHead key={h} className={i ? "text-center" : undefined}>
                      {h}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell className="font-semibold">Overall</TableCell>
                  {[
                    stats.matches || 0,
                    stats.bowlingInnings || stats.innings || 0,
                    formatBalls(stats.balls),
                    stats.runsConceded || 0,
                    stats.wickets || 0,
                    stats.bestBowling || "0/0",
                    bowlingAverage,
                    stats.economy || "0.00",
                    stats.balls && stats.wickets ? (stats.balls / stats.wickets || 0).toFixed(1) : "-",
                    stats.fourWickets || 0,
                    stats.fiveWickets || 0,
                  ].map((value, i) => (
                    <TableCell key={i} className={`text-center tabular-nums ${i === 4 ? "font-semibold" : "text-muted-foreground"}`}>
                      {value}
                    </TableCell>
                  ))}
                </TableRow>
              </TableBody>
            </Table>
          </Panel>
        )}

        {activeTab === "fielding" && (
          <div className="space-y-4">
            <SectionHeader title="Fielding and keeping" />
            {stats.catches || stats.stumpings || stats.runOuts ? (
              <StatGrid label="Fielding">
                <StatTile label="Catches" value={stats.catches || 0} />
                <StatTile label="Stumpings" value={stats.stumpings || 0} />
                <StatTile label="Run outs" value={stats.runOuts || 0} />
                <StatTile label="Total" value={(stats.catches || 0) + (stats.stumpings || 0) + (stats.runOuts || 0)} hint={`In ${stats.matches || 0} matches`} />
              </StatGrid>
            ) : (
              <EmptyState icon="chart" title="Stats will be available after matches are played." />
            )}
          </div>
        )}

        {activeTab === "matches" && (
          <Panel title="Match log" flush>
            {recentMatches.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    {["Date", "Opposition", "Tournament", "Runs", "BF", "4s", "6s", "SR", "Overs", "Wkts", "Econ", "Ct", "Result"].map((h, i) => (
                      <TableHead key={h} className={i > 2 ? "text-center" : undefined}>
                        {h}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentMatches.map((m) => {
                    const myBat = mine(m.batting);
                    const myBowl = mine(m.bowling);
                    const myField = m.fielding || null;
                    const opposition =
                      m.opposition ||
                      (m.teams || []).find((t) => (t._id || t) !== (m.teamId || m.playerTeam?._id || player.team?._id));
                    return (
                      <TableRow key={m._id}>
                        <TableCell className="whitespace-nowrap tabular-nums text-muted-foreground">
                          {m.startAt ? new Date(m.startAt).toLocaleDateString("en-GB") : "-"}
                        </TableCell>
                        <TableCell>
                          <Link to={`/match/${m._id}`} className="font-semibold text-link hover:underline">
                            {opposition?.shortName || opposition?.name || "TBD"}
                          </Link>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {m.tournament?.shortName || m.tournament?.name || m.matchType || "-"}
                        </TableCell>
                        <TableCell className="text-center font-semibold tabular-nums">{myBat?.runs ?? "-"}</TableCell>
                        <TableCell className="text-center tabular-nums text-muted-foreground">{myBat?.ballsFaced ?? "-"}</TableCell>
                        <TableCell className="text-center tabular-nums text-muted-foreground">{myBat?.fours ?? "-"}</TableCell>
                        <TableCell className="text-center tabular-nums text-muted-foreground">{myBat?.sixes ?? "-"}</TableCell>
                        <TableCell className="text-center tabular-nums text-muted-foreground">
                          {myBat?.ballsFaced ? ((myBat.runs / myBat.ballsFaced) * 100).toFixed(1) : "-"}
                        </TableCell>
                        <TableCell className="text-center tabular-nums text-muted-foreground">{myBowl?.balls ? formatBalls(myBowl.balls) : "-"}</TableCell>
                        <TableCell className="text-center font-semibold tabular-nums">{myBowl?.wickets ?? "-"}</TableCell>
                        <TableCell className="text-center tabular-nums text-muted-foreground">
                          {myBowl?.balls ? ((myBowl.runs || 0) / (myBowl.balls / 6)).toFixed(1) : "-"}
                        </TableCell>
                        <TableCell className="text-center tabular-nums text-muted-foreground">{myField?.catches ?? "-"}</TableCell>
                        <TableCell className="text-center">
                          <ResultBadge result={resultFor(m)} />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            ) : (
              <p className="px-4 py-8 text-center text-muted-foreground">Match history will appear here after matches are played</p>
            )}
          </Panel>
        )}

        {activeTab === "info" && (
          <Panel title="Player info">
            <div className="grid grid-cols-1 gap-x-8 gap-y-2.5 sm:grid-cols-2">
              <Facts
                rows={[
                  ["Full name", player.fullName || player.name],
                  ["Date of birth", dob],
                  ["Age", age],
                  ["Nationality", nationality],
                  ["Playing role", playingRole],
                  ...(battingPositionLabel(player.battingPosition) ? [["Batting position", battingPositionLabel(player.battingPosition)]] : []),
                  ["Batting style", battingStyle],
                  ["Bowling style", bowlingStyle],
                ]}
              />
              <Facts
                rows={[
                  ["Current team", player.team?.name || "Free agent", player.team?._id ? `/teams/${player.team._id}` : null],
                  ["Jersey number", player.jerseyNumber || "N/A"],
                  ["Height", player.height ? `${player.height} cm` : "N/A"],
                  ["Nickname", player.nickname || "N/A"],
                  ["Status", player.status || "Active"],
                ]}
              />
            </div>
          </Panel>
        )}

        {activeTab === "posts" && (
          <div className="rounded-xl border border-border bg-card p-4">
            <PostsTab kind="player" subjectId={playerId} subjectName={player.name} />
          </div>
        )}
      </DetailTabs>
    </div>
  );
}
